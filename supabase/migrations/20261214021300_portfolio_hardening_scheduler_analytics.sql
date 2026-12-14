-- Portfolio hardening: scheduled publishing (pg_cron), admin authorization,
-- first-party analytics, approved integrations, bucket limits.
-- published_at keeps its existing meaning: actual publish time.
-- scheduled_at is the requested future publication time.

create extension if not exists pg_cron;

alter table public.projects
  add column if not exists scheduled_at timestamptz;

create index if not exists projects_scheduled_due_idx
  on public.projects (scheduled_at)
  where published = false and scheduled_at is not null;

create table if not exists public.publish_log (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  project_slug text,
  scheduled_at timestamptz,
  published_at timestamptz not null default now(),
  status text not null check (status in ('success','error')),
  error_message text,
  created_at timestamptz not null default now()
);
create index if not exists publish_log_project_created_idx
  on public.publish_log (project_id, created_at desc);
alter table public.publish_log enable row level security;

-- Server-side admin check: app_metadata.role = 'admin' OR allowlisted email.
-- Uses auth.users (not user-editable metadata) as the source of truth.
create or replace function public.is_portfolio_admin()
returns boolean
language sql
stable
security definer
set search_path to 'public', 'auth', 'pg_temp'
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and u.deleted_at is null
      and (
        coalesce(u.raw_app_meta_data ->> 'role', '') = 'admin'
        or exists (
          select 1 from public.admin_allowlist a
          where lower(a.email) = lower(u.email::text)
        )
      )
  )
$$;
revoke all on function public.is_portfolio_admin() from public, anon;
grant execute on function public.is_portfolio_admin() to authenticated;

-- remove stale allowlist rows (deleted test accounts)
delete from public.admin_allowlist a
where not exists (
  select 1 from auth.users u where lower(u.email::text) = lower(a.email)
);

-- Idempotent, lock-safe scheduler. Runs via pg_cron every minute.
create or replace function public.publish_due_projects()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  due record;
  published_count integer := 0;
  run_started_at timestamptz := now();
begin
  for due in
    select p.id, p.slug, p.scheduled_at
    from public.projects p
    where p.published = false
      and p.scheduled_at is not null
      and p.scheduled_at <= now()
    order by p.scheduled_at asc
    for update of p skip locked
  loop
    begin
      update public.projects p
      set published = true,
          published_at = run_started_at,
          scheduled_at = null,
          updated_at = run_started_at
      where p.id = due.id and p.published = false;

      if found then
        insert into public.publish_log(project_id, project_slug, scheduled_at, published_at, status)
        values (due.id, due.slug, due.scheduled_at, run_started_at, 'success');
        published_count := published_count + 1;
      end if;
    exception when others then
      insert into public.publish_log(project_id, project_slug, scheduled_at, published_at, status, error_message)
      values (due.id, due.slug, due.scheduled_at, run_started_at, 'error', left(sqlerrm, 500));
    end;
  end loop;
  return published_count;
end;
$$;
revoke all on function public.publish_due_projects() from public, anon, authenticated;
grant execute on function public.publish_due_projects() to service_role;

do $$
declare
  existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname = 'publish-due-projects';
  if existing_job is not null then
    perform cron.unschedule(existing_job);
  end if;
  perform cron.schedule(
    'publish-due-projects',
    '* * * * *',
    $job$select public.publish_due_projects();$job$
  );
end $$;

-- Account-management functions: admin only (previously any authenticated user).
create or replace function public.studio_list_users()
returns table(id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql security definer set search_path to 'public', 'auth', 'pg_temp'
as $$
begin
  if not public.is_portfolio_admin() then raise exception 'Not authorized'; end if;
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at
    from auth.users u
    where u.deleted_at is null
    order by u.created_at;
end;
$$;

create or replace function public.studio_create_user(p_email text, p_password text)
returns uuid
language plpgsql security definer set search_path to 'public', 'auth', 'extensions', 'pg_temp'
as $$
declare
  uid uuid := gen_random_uuid();
  em text := lower(btrim(p_email));
begin
  if not public.is_portfolio_admin() then raise exception 'Not authorized'; end if;
  if em !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'Enter a valid email address'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'Password must be at least 8 characters'; end if;
  if exists (select 1 from auth.users where lower(email) = em) then raise exception 'An account with this email already exists'; end if;
  insert into public.admin_allowlist (email) values (em) on conflict do nothing;
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data,
    is_sso_user, is_anonymous,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
    extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
    now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('sub', uid, 'email', em, 'email_verified', true),
    false, false, '', '', '', ''
  );
  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid::text, uid,
    jsonb_build_object('sub', uid, 'email', em, 'email_verified', true),
    'email', now(), now(), now());
  return uid;
end;
$$;

create or replace function public.studio_set_password(p_id uuid, p_password text)
returns void
language plpgsql security definer set search_path to 'public', 'auth', 'extensions', 'pg_temp'
as $$
begin
  if not public.is_portfolio_admin() then raise exception 'Not authorized'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'Password must be at least 8 characters'; end if;
  update auth.users
    set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
        updated_at = now()
    where id = p_id;
  if not found then raise exception 'Account not found'; end if;
  delete from auth.sessions where user_id = p_id;
end;
$$;

create or replace function public.studio_delete_user(p_id uuid)
returns void
language plpgsql security definer set search_path to 'public', 'auth', 'pg_temp'
as $$
declare
  target_email text;
begin
  if not public.is_portfolio_admin() then raise exception 'Not authorized'; end if;
  if p_id = auth.uid() then raise exception 'You cannot delete the account you are signed in with'; end if;
  select lower(email::text) into target_email from auth.users where id = p_id;
  delete from auth.identities where user_id = p_id;
  delete from auth.sessions where user_id = p_id;
  delete from auth.users where id = p_id;
  if not found then raise exception 'Account not found'; end if;
  if target_email is not null then
    delete from public.admin_allowlist where lower(email) = target_email;
  end if;
end;
$$;

revoke all on function public.studio_list_users() from public, anon;
revoke all on function public.studio_create_user(text, text) from public, anon;
revoke all on function public.studio_set_password(uuid, text) from public, anon;
revoke all on function public.studio_delete_user(uuid) from public, anon;
grant execute on function public.studio_list_users() to authenticated;
grant execute on function public.studio_create_user(text, text) to authenticated;
grant execute on function public.studio_set_password(uuid, text) to authenticated;
grant execute on function public.studio_delete_user(uuid) to authenticated;

alter function public.touch_updated_at() set search_path to 'pg_catalog';
-- Trigger-only function must not be callable through the API.
revoke all on function public.assign_admin_role() from public, anon, authenticated;

-- Admin RLS policies now use the server-side helper.
drop policy if exists "Admins manage projects" on public.projects;
create policy "Admins manage projects"
  on public.projects for all to authenticated
  using ((select public.is_portfolio_admin()))
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Admins manage project blocks" on public.project_blocks;
create policy "Admins manage project blocks"
  on public.project_blocks for all to authenticated
  using ((select public.is_portfolio_admin()))
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Admins manage profile" on public.profile;
create policy "Admins manage profile"
  on public.profile for all to authenticated
  using ((select public.is_portfolio_admin()))
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Admins delete contact messages" on public.contact_messages;
create policy "Admins delete contact messages"
  on public.contact_messages for delete to authenticated
  using ((select public.is_portfolio_admin()));

drop policy if exists "Admins read contact messages" on public.contact_messages;
create policy "Admins read contact messages"
  on public.contact_messages for select to authenticated
  using ((select public.is_portfolio_admin()));

drop policy if exists "Admins update contact messages" on public.contact_messages;
create policy "Admins update contact messages"
  on public.contact_messages for update to authenticated
  using ((select public.is_portfolio_admin()))
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Anyone can submit contact form" on public.contact_messages;
create policy "Anyone can submit contact form"
  on public.contact_messages for insert to anon, authenticated
  with check (
    status = 'new'
    and archived = false
    and follow_up_notes is null
    and converted_client_id is null
    and char_length(name) between 2 and 120
    and char_length(message) between 10 and 5000
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  );

drop policy if exists "Admins upload project assets" on storage.objects;
create policy "Admins upload project assets"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'project-assets' and (select public.is_portfolio_admin()));

drop policy if exists "Admins update project assets" on storage.objects;
create policy "Admins update project assets"
  on storage.objects for update to authenticated
  using (bucket_id = 'project-assets' and (select public.is_portfolio_admin()))
  with check (bucket_id = 'project-assets' and (select public.is_portfolio_admin()));

drop policy if exists "Admins delete project assets" on storage.objects;
create policy "Admins delete project assets"
  on storage.objects for delete to authenticated
  using (bucket_id = 'project-assets' and (select public.is_portfolio_admin()));

update storage.buckets
set file_size_limit = 31457280,
    allowed_mime_types = array['image/jpeg','image/png','image/webp']
where id = 'project-assets';

-- First-party analytics. Insert-only for anon, admin-read. No return=representation
-- for anon inserts (RETURNING would require a SELECT policy anon must not have).
create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  path text not null check (char_length(path) between 1 and 500),
  project_id uuid references public.projects(id) on delete set null,
  project_slug text check (char_length(coalesce(project_slug,'')) <= 120),
  referrer_host text check (char_length(coalesce(referrer_host,'')) <= 253),
  visitor_id text check (visitor_id ~ '^[A-Za-z0-9-]{16,80}$'),
  user_agent text check (char_length(coalesce(user_agent,'')) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists page_views_created_idx on public.page_views (created_at desc);
create index if not exists page_views_project_idx on public.page_views (project_id, created_at desc);
alter table public.page_views enable row level security;
grant insert on table public.page_views to anon;
grant select on table public.page_views to authenticated;

drop policy if exists "Anyone can record a page view" on public.page_views;
create policy "Anyone can record a page view"
  on public.page_views for insert to anon, authenticated
  with check (char_length(path) between 1 and 500 and path like '/%');

drop policy if exists "Admins read page views" on public.page_views;
create policy "Admins read page views"
  on public.page_views for select to authenticated
  using ((select public.is_portfolio_admin()));

-- Approved integrations only (validated public IDs, never secret keys).
create table if not exists public.integration_settings (
  provider text primary key
    check (provider in ('ga4','gtm','meta_pixel','cloudflare_web_analytics','gsc')),
  config_value text not null default ''
    check (config_value ~ '^[A-Za-z0-9_-]{0,160}$'),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.integration_settings enable row level security;
grant select on table public.integration_settings to anon, authenticated;
grant select on table public.publish_log to authenticated;

insert into public.integration_settings(provider, config_value, enabled)
values ('ga4','',false),('gtm','',false),('meta_pixel','',false),
       ('cloudflare_web_analytics','',false),('gsc','',false)
on conflict (provider) do nothing;

drop policy if exists "Public can read enabled integrations" on public.integration_settings;
create policy "Public can read enabled integrations"
  on public.integration_settings for select to anon, authenticated
  using (enabled = true and config_value <> '');

drop policy if exists "Admins manage integrations" on public.integration_settings;
create policy "Admins manage integrations"
  on public.integration_settings for all to authenticated
  using ((select public.is_portfolio_admin()))
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Admins read publish log" on public.publish_log;
create policy "Admins read publish log"
  on public.publish_log for select to authenticated
  using ((select public.is_portfolio_admin()));
