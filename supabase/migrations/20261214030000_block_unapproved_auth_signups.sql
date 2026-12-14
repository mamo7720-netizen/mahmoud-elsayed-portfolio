-- Login-only enforcement: no new auth user (incl. Google OAuth first sign-in)
-- may be created unless the email is already an approved admin.
-- Runs BEFORE the row is stored, so a rejected attempt creates neither
-- an auth.users row nor a session. Existing users are unaffected
-- (linking a Google identity to an existing admin does not insert a user).
create or replace function public.block_unapproved_auth_signup()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if NEW.email is not null
     and not exists (
       select 1 from public.admin_allowlist a
       where lower(a.email) = lower(NEW.email::text)
     )
  then
    raise exception 'الحساب غير مسموح له بالدخول' using errcode = '42501';
  end if;
  return NEW;
end;
$$;

drop trigger if exists block_unapproved_auth_signup on auth.users;
create trigger block_unapproved_auth_signup
  before insert on auth.users
  for each row execute function public.block_unapproved_auth_signup();

revoke all on function public.block_unapproved_auth_signup() from public, anon, authenticated;
