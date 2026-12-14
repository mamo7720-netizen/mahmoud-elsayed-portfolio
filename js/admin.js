/* ==========================================================================
   STUDIO CMS — project workspace
   Supabase Auth + blocks editor (images / text), draft + publish, WebP variants
   ========================================================================== */
(function () {
  "use strict";

  const client = window.getPortfolioSupabase ? window.getPortfolioSupabase() : null;
  const CFG = window.PORTFOLIO_SUPABASE || {};
  const BUCKET = "project-assets";
  const MAX_FILE = 30 * 1024 * 1024;
  const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
  const VARIANTS = [640, 1280, 2000];
  const WORDS = "abcdefghijklmnopqrstuvwxyz0123456789";
  const CATEGORIES = ["Branding", "Social Media", "Advertising", "Identity", "Packaging", "Editorial", "Motion", "Other"];

  const state = {
    user: null,
    projects: [],
    blocks: [],
    editor: null,
    replaceId: null,
    saving: false,
  };

  /* ------------------------------ helpers ------------------------------ */

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));

  const slugify = (value) =>
    String(value || "").toLowerCase().trim()
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70);

  const shortId = () => Math.random().toString(36).slice(2, 6);
  const publicUrl = (path) => CFG.url + "/storage/v1/object/public/" + BUCKET + "/" + String(path).replace(/^\/+/, "");

  const formatDate = (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  };

  const iconPaths = {
    back: '<path d="M12 5l-7 7 7 7M5 12h14"/>',
    eye: '<path d="M2.5 12S6 6.2 12 6.2 21.5 12 21.5 12 18 17.8 12 17.8 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="9.8" r="1.4"/><path d="m4.5 17 4.6-4.6 3.6 3.6 2.8-2.8 4 4"/>',
    text: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    heading: '<path d="M5 4.5v15M19 4.5v15M5 12h14"/>',
    quote: '<path d="M9 7H5v6h4c0 2-1 3-3 3M19 7h-4v6h4c0 2-1 3-3 3"/>',
    grip: '<circle cx="9" cy="6" r="1.1"/><circle cx="15" cy="6" r="1.1"/><circle cx="9" cy="12" r="1.1"/><circle cx="15" cy="12" r="1.1"/><circle cx="9" cy="18" r="1.1"/><circle cx="15" cy="18" r="1.1"/>',
    star: '<path d="m12 3.8 2.55 5.3 5.75.8-4.2 4.1 1 5.8L12 17l-5.1 2.8 1-5.8-4.2-4.1 5.75-.8Z"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    down: '<path d="M12 5v14M5 12l7 7 7-7"/>',
    trash: '<path d="M4 7h16M9.5 7V4.8h5V7M6.5 7l1 12.5h9L17.5 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    link: '<path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l2.8-2.8a3.5 3.5 0 0 0-5-5l-1.2 1.2M13.5 10.5a3.5 3.5 0 0 0-5 0l-2.8 2.8a3.5 3.5 0 0 0 5 5l1.2-1.2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    external: '<path d="M11 4h5v5M16 4l-7 7M9 5H5.5A1.5 1.5 0 0 0 4 6.5v8A1.5 1.5 0 0 0 5.5 16h8a1.5 1.5 0 0 0 1.5-1.5V11"/>',
  };

  const icon = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (iconPaths[name] || "") + "</svg>";

  function toast(message, type) {
    const root = $("#toastRoot");
    if (!root) return;
    const node = document.createElement("div");
    node.className = "toast" + (type === "error" ? " is-error" : "");
    node.textContent = message;
    root.appendChild(node);
    setTimeout(() => {
      node.style.transition = "opacity .3s, transform .3s";
      node.style.opacity = "0";
      node.style.transform = "translateY(6px)";
      setTimeout(() => node.remove(), 320);
    }, 3200);
  }

  /* ------------------------------- boot -------------------------------- */

  if (!client) {
    document.body.innerHTML = '<main style="padding:3rem;font-family:system-ui">Supabase client failed to load. Check your connection and reload.</main>';
    return;
  }

  client.auth.getSession().then(({ data }) => {
    if (data && data.session) enterApp(data.session.user);
    else showLogin();
  });

  client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") showLogin();
  });

  $("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = $("#loginError");
    const button = $('button[type="submit"]', form);
    error.hidden = true;

    if (!client) {
      error.textContent = "Supabase is not available.";
      error.hidden = false;
      return;
    }

    button.disabled = true;
    button.textContent = "Signing in…";
    const { data, error: authError } = await client.auth.signInWithPassword({
      email: form.email.value.trim(),
      password: form.password.value,
    });
    button.disabled = false;
    button.textContent = "Sign in";

    if (authError) {
      error.textContent = authError.message === "Invalid login credentials"
        ? "Incorrect email or password."
        : authError.message;
      error.hidden = false;
      return;
    }
    form.reset();
    enterApp(data.user);
  });

  $("#signOut").addEventListener("click", async () => {
    await client.auth.signOut();
    showLogin();
  });

  window.addEventListener("hashchange", route);
  window.addEventListener("beforeunload", (event) => {
    if (state.editor && state.editor.dirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  function showLogin() {
    state.user = null;
    state.editor = null;
    $("#loginScreen").hidden = false;
    $("#app").hidden = true;
  }

  function enterApp(user) {
    state.user = user;
    $("#loginScreen").hidden = true;
    $("#app").hidden = false;
    $("#railUser").textContent = user.email || "";
    if (!location.hash || location.hash === "#") location.hash = "#/overview";
    route();
  }

  /* ------------------------------ router ------------------------------- */

  let routing = false;

  async function route() {
    if (!state.user || routing) return;
    routing = true;
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const page = parts[0] || "overview";
    const id = parts[1];
    const view = $("#view");
    view.className = "view";

    try {
      if (page === "overview") { state.editor = null; await renderOverview(); }
      else if (page === "projects") { state.editor = null; await renderProjects(); }
      else if (page === "settings") { state.editor = null; await renderSettings(); }
      else if (page === "accounts") { state.editor = null; await renderAccounts(); }
      else if (page === "new") { await openEditor(null); }
      else if (page === "edit") { await openEditor(id); }
      else { location.hash = "#/overview"; }
    } catch (error) {
      console.error(error);
      view.innerHTML = '<div class="view-inner"><div class="empty"><strong>Something went wrong</strong><span>' + esc(error.message) + "</span></div></div>";
    }

    const active = page === "edit" || page === "new" ? "projects" : page;
    $$(".rail-link[data-route]").forEach((link) => {
      link.classList.toggle("is-active", link.dataset.route === active);
    });
    view.focus({ preventScroll: true });
    routing = false;
  }

  /* ----------------------------- overview ------------------------------ */

  async function loadProjects() {
    const [projectsRes, blocksRes] = await Promise.all([
      client.from("projects").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false }),
      client.from("project_blocks").select("id,project_id,type,content,position"),
    ]);
    if (projectsRes.error) throw projectsRes.error;
    state.projects = projectsRes.data || [];
    state.blocks = blocksRes.data || [];
  }

  function coverFor(project) {
    if (!project.cover_block_id) return null;
    const block = state.blocks.find((b) => b.id === project.cover_block_id);
    return block ? block.content : null;
  }

  function blockImage(block) {
    const c = block.content || {};
    if (c.external && c.url) return { src: c.url, srcset: "", alt: c.alt || "" };
    if (!c.variants || !c.src) return null;
    const entries = Object.keys(c.variants).map((w) => [Number(w), c.variants[w]]).sort((a, b) => a[0] - b[0]);
    return {
      src: publicUrl(c.src),
      srcset: entries.map(([w, path]) => publicUrl(path) + " " + w + "w").join(", "),
      alt: c.alt || "",
    };
  }

  async function renderOverview() {
    await loadProjects();
    const published = state.projects.filter((p) => p.published).length;
    const drafts = state.projects.length - published;
    const featured = state.projects.filter((p) => p.featured).length;
    const recent = state.projects.slice(0, 5);
    const view = $("#view");

    view.innerHTML =
      '<div class="view-inner">' +
        '<div class="page-head">' +
          '<div><p class="eyebrow">Studio workspace</p><h1>Overview</h1><p>Everything you have published, and everything still in the studio.</p></div>' +
          '<div class="page-head-actions">' +
            '<a class="btn btn-primary" href="#/new">' + icon("plus") + ' New project</a>' +
          "</div>" +
        "</div>" +
        '<div class="stat-grid">' +
          '<div class="stat is-accent"><span class="stat-label">Published</span><span class="stat-value">' + published + "</span></div>" +
          '<div class="stat"><span class="stat-label">Drafts</span><span class="stat-value">' + drafts + "</span></div>" +
          '<div class="stat"><span class="stat-label">Featured</span><span class="stat-value">' + featured + "</span></div>" +
        "</div>" +
        '<div class="section-head"><h2>Recent projects</h2><a href="#/projects">View all →</a></div>' +
        (recent.length
          ? '<div class="recent">' + recent.map((project) => {
              const cover = coverFor(project);
              const img = cover ? (cover.external ? cover.url : publicUrl(cover.src)) : "";
              return '<a class="recent-row" href="#/edit/' + project.id + '">' +
                (img ? '<img class="recent-thumb" src="' + esc(img) + '" alt="" loading="lazy" />' : '<span class="recent-thumb"></span>') +
                '<span><span class="recent-title">' + esc(project.title) + '</span><br /><span class="recent-meta">' + esc([project.category, project.year].filter(Boolean).join(" · ") || "Uncategorised") + "</span></span>" +
                '<span class="pill ' + (project.published ? "pill-live" : "pill-draft") + '">' + (project.published ? "Live" : "Draft") + "</span>" +
                '<span class="recent-meta">' + formatDate(project.updated_at) + "</span>" +
              "</a>";
            }).join("") + "</div>"
          : '<div class="empty"><strong>No projects yet</strong><span>Start with your strongest piece of work.</span><a class="btn btn-primary btn-sm" href="#/new">Create a project</a></div>') +
      "</div>";
  }

  /* ----------------------------- projects ------------------------------ */

  async function renderProjects() {
    await loadProjects();
    const view = $("#view");
    view.innerHTML =
      '<div class="view-inner">' +
        '<div class="page-head">' +
          '<div><p class="eyebrow">' + state.projects.length + " total</p><h1>Projects</h1><p>Drag order is controlled from each project’s settings. Featured projects surface first on the site.</p></div>" +
          '<div class="page-head-actions"><a class="btn btn-primary" href="#/new">' + icon("plus") + ' New project</a></div>' +
        "</div>" +
        (state.projects.length
          ? '<div class="proj-grid">' + state.projects.map((project) => projectCard(project)).join("") + "</div>"
          : '<div class="empty"><strong>No projects yet</strong><span>Add your first project to see it here.</span><a class="btn btn-primary btn-sm" href="#/new">Create a project</a></div>') +
      "</div>";

    $$("[data-delete-project]").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        confirmDelete(button.dataset.deleteProject, button.dataset.title || "this project");
      });
    });
  }

  function projectCard(project) {
    const cover = coverFor(project);
    const src = cover ? (cover.external ? cover.url : publicUrl(cover.src)) : "";
    const altSrc = cover && !cover.external ? publicUrl(cover.variants && cover.variants["640"] ? cover.variants["640"] : cover.src) : src;
    return '<article class="proj-card">' +
      '<a class="proj-cover" href="#/edit/' + project.id + '">' +
        (src ? '<img src="' + esc(altSrc) + '" alt="" loading="lazy" />' : '<span class="proj-cover-empty">No cover</span>') +
      "</a>" +
      '<div class="proj-body">' +
        '<div class="proj-flags">' +
          '<span class="pill ' + (project.published ? "pill-live" : "pill-draft") + '">' + (project.published ? "Live" : "Draft") + "</span>" +
          (project.featured ? '<span class="pill pill-featured">Pinned</span>' : "") +
        "</div>" +
        '<span class="proj-title">' + esc(project.title) + "</span>" +
        '<span class="proj-sub">' + esc([project.category, project.year ? String(project.year) : "", "Order " + (project.sort_order || 0)].filter(Boolean).join(" · ")) + "</span>" +
        '<div class="proj-foot">' +
          '<a class="btn btn-sm" href="#/edit/' + project.id + '">Edit</a>' +
          (project.published ? '<a class="btn btn-sm btn-quiet" href="project.html?id=' + project.id + '" target="_blank" rel="noopener">View ' + icon("external") + "</a>" : '<button class="btn btn-sm btn-quiet" type="button" data-delete-project="' + project.id + '" data-title="' + esc(project.title) + '">Delete</button>') +
        "</div>" +
      "</div>" +
    "</article>";
  }

  function confirmDelete(projectId, title) {
    const root = $("#modalRoot");
    root.innerHTML =
      '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delTitle">' +
        '<div class="modal">' +
          '<h2 id="delTitle">Delete project?</h2>' +
          '<p>“' + esc(title) + '” and its blocks will be removed permanently. Images stay in storage.</p>' +
          '<div class="modal-actions">' +
            '<button class="btn btn-sm" type="button" data-close>Cancel</button>' +
            '<button class="btn btn-sm btn-danger" type="button" data-confirm>Delete project</button>' +
          "</div>" +
        "</div>" +
      "</div>";
    const close = () => { root.innerHTML = ""; };
    $("[data-close]", root).addEventListener("click", close);
    root.querySelector(".modal-backdrop").addEventListener("click", (event) => {
      if (event.target === event.currentTarget) close();
    });
    $("[data-confirm]", root).addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      button.textContent = "Deleting…";
      const { error } = await client.from("projects").delete().eq("id", projectId);
      if (error) {
        toast("Delete failed: " + error.message, "error");
        button.disabled = false;
        button.textContent = "Delete project";
        return;
      }
      close();
      toast("Project deleted");
      renderProjects();
    });
  }

  /* ------------------------------ editor ------------------------------- */

  function emptyProject() {
    return {
      id: null, slug: "", title: "", description: "", category: "", tags: [],
      year: null, behance_url: "", facebook_url: "", featured: false,
      published: false, sort_order: 0, cover_block_id: null, cover_ref: null,
    };
  }

  async function openEditor(id) {
    const view = $("#view");
    view.innerHTML = '<div class="view-inner"><p class="eyebrow">Loading editor…</p></div>';

    let project;
    let rows = [];

    if (id) {
      const [projectRes, blocksRes] = await Promise.all([
        client.from("projects").select("*").eq("id", id).maybeSingle(),
        client.from("project_blocks").select("*").eq("project_id", id).order("position", { ascending: true }),
      ]);
      if (projectRes.error) throw projectRes.error;
      if (!projectRes.data) {
        toast("Project not found", "error");
        location.hash = "#/projects";
        return;
      }
      project = projectRes.data;
      rows = blocksRes.data || [];
    } else {
      project = emptyProject();
    }

    const blocks = rows.map((row) => ({
      id: crypto.randomUUID(),
      dbId: row.id,
      type: row.type,
      content: row.content || {},
      status: "done",
      progress: 100,
    }));
    const cover = blocks.find((block) => block.dbId === project.cover_block_id);

    state.editor = {
      project: Object.assign({}, project, { cover_ref: cover ? cover.id : null }),
      blocks,
      selected: null,
      dirty: false,
      loadedIds: blocks.map((block) => block.dbId),
    };

    renderEditor();
  }

  function renderEditor() {
    const ed = state.editor;
    const p = ed.project;
    const tags = Array.isArray(p.tags) ? p.tags.join(", ") : "";

    $("#view").innerHTML =
      '<div class="editor">' +
        '<header class="editor-bar">' +
          '<div class="editor-bar-left">' +
            '<a class="back-link" href="#/projects">' + icon("back") + " Projects</a>" +
            '<input id="edTitle" class="editor-title-input" value="' + esc(p.title) + '" placeholder="Untitled project" aria-label="Project title" maxlength="140" />' +
          "</div>" +
          '<div class="editor-bar-right">' +
            '<span id="saveState" class="save-state">' + (p.id ? "All changes saved" : "New project") + "</span>" +
            '<button id="btnPreview" class="btn btn-sm" type="button">' + icon("eye") + " Preview</button>" +
            '<button id="btnDraft" class="btn btn-sm" type="button">' + (p.published ? "Save changes" : "Save draft") + "</button>" +
            '<button id="btnPublish" class="btn btn-sm btn-primary" type="button">' + (p.published ? "Update live" : "Publish") + "</button>" +
          "</div>" +
        "</header>" +
        '<div class="editor-body">' +
          '<section class="canvas">' +
            '<div class="canvas-inner">' +
              '<div class="canvas-toolbar">' +
                '<button class="chip" type="button" data-add="image">' + icon("image") + " Image</button>" +
                '<button class="chip" type="button" data-add="text">' + icon("text") + " Text</button>" +
                '<button class="chip" type="button" data-add="heading">' + icon("heading") + " Heading</button>" +
                '<button class="chip is-ghost" type="button" data-add="quote">' + icon("quote") + " Quote</button>" +
                '<span class="canvas-hint">Drag handles to reorder · drop files to upload</span>' +
              "</div>" +
              '<div id="blocks" class="blocks"></div>' +
              '<div id="canvasDrop" class="canvas-drop">' +
                "<strong>Drop images here</strong>" +
                "<span>JPG, PNG or WebP · multiple files · originals kept untouched</span>" +
                '<div class="canvas-drop-actions">' +
                  '<button class="btn btn-sm" type="button" data-add="image">Choose images</button>' +
                  '<button class="btn btn-sm btn-quiet" type="button" data-add="text">Add text</button>' +
                "</div>" +
              "</div>" +
              '<input id="fileInput" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden />' +
            "</div>" +
          "</section>" +
          '<aside class="inspector">' +
            '<div class="inspector-group">' +
              '<div class="inspector-title">Cover image</div>' +
              '<div id="coverSlot"></div>' +
            "</div>" +
            '<div class="inspector-group">' +
              '<div class="inspector-title">Project details</div>' +
              '<label class="field"><span>Slug</span><input name="slug" value="' + esc(p.slug) + '" placeholder="project-slug" /></label>' +
              '<div class="inspector-row">' +
                '<label class="field"><span>Category</span><input name="category" list="categoryList" value="' + esc(p.category) + '" placeholder="Branding" /></label>' +
                '<label class="field"><span>Year</span><input name="year" type="number" min="1990" max="2100" value="' + (p.year || "") + '" placeholder="2026" /></label>' +
              "</div>" +
              '<datalist id="categoryList">' + CATEGORIES.map((c) => "<option>" + c + "</option>").join("") + "</datalist>" +
              '<label class="field"><span>Tags</span><input name="tags" value="' + esc(tags) + '" placeholder="identity, typography" /></label>' +
              '<label class="field"><span>Description</span><textarea name="description" placeholder="What was the brief, the idea, the outcome?">' + esc(p.description) + "</textarea></label>" +
              '<label class="field"><span>Behance URL</span><input name="behance_url" type="url" value="' + esc(p.behance_url) + '" placeholder="https://behance.net/…" /></label>' +
              '<label class="field"><span>Facebook post URL</span><input name="facebook_url" type="url" value="' + esc(p.facebook_url) + '" placeholder="https://facebook.com/…" /></label>' +
            "</div>" +
            '<div class="inspector-group">' +
              '<div class="inspector-title">Publishing</div>' +
              '<div class="switch-row"><span>Featured / pinned</span><label class="switch"><input name="featured" type="checkbox"' + (p.featured ? " checked" : "") + " /><i></i></label></div>" +
              '<div class="switch-row"><span>Published</span><label class="switch"><input name="published" type="checkbox"' + (p.published ? " checked" : "") + " /><i></i></label></div>" +
              '<label class="field"><span>Display order</span><input name="sort_order" type="number" value="' + (p.sort_order || 0) + '" /><small>Lower numbers show first.</small></label>' +
            "</div>" +
            '<div id="inspectorBlock" class="inspector-group"></div>' +
            '<div class="inspector-foot">' +
              (p.id ? '<a class="btn btn-sm" href="project.html?id=' + p.id + '" target="_blank" rel="noopener">' + icon("external") + " View on site</a>" : "") +
              '<button class="btn btn-sm btn-danger" id="btnDelete" type="button">Delete project</button>' +
            "</div>" +
          "</aside>" +
        "</div>" +
      "</div>";

    $("#edTitle").addEventListener("input", (event) => {
      ed.project.title = event.target.value;
      if (!ed.project.id) {
        // keep slug in sync until the user edits it manually
        const slugInput = $('.inspector [name="slug"]');
        if (slugInput && !slugInput.dataset.touched) {
          slugInput.value = slugify(event.target.value);
          ed.project.slug = slugInput.value;
        }
      }
      markDirty();
    });

    $('.inspector [name="slug"]').addEventListener("input", (event) => {
      event.target.dataset.touched = "1";
      ed.project.slug = slugify(event.target.value);
      markDirty();
    });

    $$(".inspector [name]").forEach((input) => {
      if (input.name === "slug") return;
      const handler = () => {
        applyField(input);
        markDirty();
      };
      input.addEventListener(input.type === "checkbox" ? "change" : "input", handler);
    });

    $$("[data-add]").forEach((button) => {
      button.addEventListener("click", () => addBlock(button.dataset.add));
    });

    $("#fileInput").addEventListener("change", (event) => {
      const files = Array.from(event.target.files || []);
      event.target.value = "";
      if (files.length) handleFiles(files);
      else state.replaceId = null;
    });

    $("#btnPreview").addEventListener("click", openPreview);
    $("#btnDraft").addEventListener("click", () => saveProject(false));
    $("#btnPublish").addEventListener("click", () => saveProject(true));
    $("#btnDelete").addEventListener("click", () => {
      if (ed.project.id) confirmDelete(ed.project.id, ed.project.title || "this project");
    });

    bindCanvas();
    renderBlocks();
    renderInspectorBlock();
    renderCoverSlot();
    updatePublishButton();
  }

  function applyField(input) {
    const ed = state.editor;
    const name = input.name;
    if (name === "year") ed.project.year = input.value ? Number(input.value) : null;
    else if (name === "sort_order") ed.project.sort_order = Number(input.value) || 0;
    else if (name === "tags") ed.project.tags = input.value.split(",").map((t) => t.trim()).filter(Boolean);
    else if (name === "featured" || name === "published") {
      ed.project[name] = input.checked;
      if (name === "published") updatePublishButton();
    } else ed.project[name] = input.value;
  }

  function updatePublishButton() {
    const button = $("#btnPublish");
    if (!button) return;
    button.textContent = state.editor.project.published ? "Update live" : "Publish";
  }

  function markDirty() {
    const ed = state.editor;
    if (!ed) return;
    ed.dirty = true;
    const label = $("#saveState");
    if (label) {
      label.textContent = "Unsaved changes";
      label.className = "save-state is-dirty";
    }
  }

  function setSaveState(text, tone) {
    const label = $("#saveState");
    if (!label) return;
    label.textContent = text;
    label.className = "save-state" + (tone ? " is-" + tone : "");
  }

  function renderCoverSlot() {
    const slot = $("#coverSlot");
    if (!slot) return;
    const ed = state.editor;
    const block = ed.blocks.find((b) => b.id === ed.project.cover_ref);
    const image = block ? blockImage(block) : null;
    const small = image && block.content.variants && block.content.variants["640"] ? publicUrl(block.content.variants["640"]) : (image ? image.src : "");

    slot.innerHTML =
      '<div class="cover-slot">' +
        (small ? '<img src="' + esc(small) + '" alt="" />' : '<span class="cover-slot-empty">No cover</span>') +
        "<p><strong>" + (image ? "Cover selected" : "Not set yet") + "</strong>" + (image ? "Pinned as the project thumbnail." : "Hover an image and press the star.") + "</p>" +
      "</div>";
  }

  /* ------------------------------ blocks ------------------------------- */

  function addBlock(kind) {
    if (kind === "image") {
      state.replaceId = null;
      $("#fileInput").click();
      return;
    }
    const styles = { text: "body", heading: "heading", quote: "quote" };
    const labels = { text: "Write something about this project…", heading: "Section title", quote: "A line worth pulling out" };
    const block = {
      id: crypto.randomUUID(),
      dbId: null,
      type: "text",
      content: { text: "", style: styles[kind] || "body" },
      status: "done",
      progress: 100,
    };
    insertBlock(block);
    renderBlocks();
    renderInspectorBlock();
    markDirty();
    const node = $('.block[data-id="' + block.id + '"] .block-text');
    if (node) {
      node.focus();
      const range = document.createRange();
      range.selectNodeContents(node);
      range.collapse(false);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      if (!block.content.text) node.dataset.placeholder = labels[kind] || "Write…";
    }
  }

  function insertBlock(block) {
    const blocks = state.editor.blocks;
    const index = state.editor.selected ? blocks.findIndex((b) => b.id === state.editor.selected) : -1;
    if (index >= 0) blocks.splice(index + 1, 0, block);
    else blocks.push(block);
    state.editor.selected = block.id;
  }

  function renderBlocks() {
    const wrap = $("#blocks");
    if (!wrap) return;
    const ed = state.editor;
    wrap.innerHTML = ed.blocks.map((block) => blockHTML(block, ed)).join("");
    $$(".block", wrap).forEach((node) => {
      node.classList.toggle("is-selected", node.dataset.id === ed.selected);
    });
  }

  function blockHTML(block, ed) {
    const isCover = ed.project.cover_ref === block.id;
    const uploading = block.status === "uploading" || block.status === "optimizing";
    return '<article class="block' + (ed.selected === block.id ? " is-selected" : "") + '" data-id="' + block.id + '" draggable="false">' +
      '<div class="block-toolbar">' +
        '<button class="tool tool-grip" type="button" data-act="grip" title="Drag to reorder" aria-label="Drag to reorder">' + icon("grip") + "</button>" +
        (block.type === "image" ? '<button class="tool' + (isCover ? " is-on" : "") + '" type="button" data-act="cover" title="Use as cover" aria-label="Use as cover">' + icon("star") + "</button>" : "") +
        '<button class="tool" type="button" data-act="up" title="Move up" aria-label="Move up">' + icon("up") + "</button>" +
        '<button class="tool" type="button" data-act="down" title="Move down" aria-label="Move down">' + icon("down") + "</button>" +
        '<span class="tool-sep"></span>' +
        '<button class="tool is-danger" type="button" data-act="remove" title="Delete block" aria-label="Delete block">' + icon("trash") + "</button>" +
      "</div>" +
      blockBody(block, uploading) +
      (block.type === "image" && block.content && block.content.caption && block.status === "done"
        ? '<figcaption class="block-caption">' + esc(block.content.caption) + "</figcaption>"
        : "") +
    "</article>";
  }

  function blockBody(block, uploading) {
    if (uploading || block.status === "error") {
      return '<div class="block-media is-uploading">' +
        '<div class="upload-state' + (block.status === "error" ? " is-error" : "") + '">' +
          '<span>' + (block.status === "error" ? "Upload failed — " + esc(block.error || "try again") : (block.status === "optimizing" ? "Optimising…" : "Uploading… " + Math.round(block.progress) + "%")) + "</span>" +
          '<div class="progress-track"><div class="progress-fill" style="width:' + Math.round(block.progress) + '%"></div></div>' +
        "</div>" +
      "</div>";
    }
    if (block.type === "image") {
      const image = blockImage(block);
      if (!image) return '<div class="block-media is-uploading"><div class="upload-state"><span>Image unavailable</span></div></div>';
      return '<figure class="block-media">' +
        '<img src="' + esc(image.src) + '"' +
          (image.srcset ? ' srcset="' + esc(image.srcset) + '" sizes="(max-width: 900px) 100vw, 860px"' : "") +
          ' alt="' + esc(image.alt) + '" loading="lazy" decoding="async" />' +
      "</figure>";
    }
    const style = block.content.style || "body";
    const placeholder = style === "heading" ? "Section title" : style === "quote" ? "A line worth pulling out" : style === "caption" ? "Caption" : "Write something about this project…";
    return '<div class="block-text" contenteditable="true" spellcheck="true" data-style="' + esc(style) + '" data-placeholder="' + placeholder + '">' + esc(block.content.text) + "</div>";
  }

  function patchProgress(block) {
    const node = $('.block[data-id="' + block.id + '"] .upload-state');
    if (!node) return;
    const text = $("span", node);
    const fill = $(".progress-fill", node);
    if (text) {
      text.textContent = block.status === "error"
        ? "Upload failed — " + (block.error || "try again")
        : block.status === "optimizing"
          ? "Optimising…"
          : "Uploading… " + Math.round(block.progress) + "%";
    }
    if (fill) fill.style.width = Math.round(block.progress) + "%";
    if (block.status === "error") node.classList.add("is-error");
  }

  function bindCanvas() {
    const wrap = $("#blocks");
    const drop = $("#canvasDrop");
    let dragId = null;

    wrap.addEventListener("pointerdown", (event) => {
      const grip = event.target.closest('[data-act="grip"]');
      if (!grip) return;
      const article = grip.closest(".block");
      if (article) article.draggable = true;
    });

    wrap.addEventListener("click", (event) => {
      const article = event.target.closest(".block");
      if (!article) return;
      const block = state.editor.blocks.find((b) => b.id === article.dataset.id);
      if (!block) return;

      const action = event.target.closest("[data-act]");
      if (action) {
        event.preventDefault();
        const act = action.dataset.act;
        if (act === "cover") {
          state.editor.project.cover_ref = state.editor.project.cover_ref === block.id ? null : block.id;
          state.editor.selected = block.id;
          renderBlocks();
          renderCoverSlot();
          renderInspectorBlock();
          markDirty();
          return;
        }
        if (act === "up") moveBlock(block.id, -1);
        else if (act === "down") moveBlock(block.id, 1);
        else if (act === "remove") {
          state.editor.blocks = state.editor.blocks.filter((b) => b.id !== block.id);
          if (state.editor.selected === block.id) state.editor.selected = null;
          if (state.editor.project.cover_ref === block.id) state.editor.project.cover_ref = null;
          renderBlocks();
          renderCoverSlot();
          renderInspectorBlock();
          markDirty();
        } else if (act === "grip") {
          article.draggable = true;
        }
        return;
      }

      if (state.editor.selected !== block.id) {
        state.editor.selected = block.id;
        $$(".block", wrap).forEach((node) => node.classList.toggle("is-selected", node.dataset.id === block.id));
        renderInspectorBlock();
      }
    });

    wrap.addEventListener("input", (event) => {
      const text = event.target.closest(".block-text");
      if (!text) return;
      const article = text.closest(".block");
      const block = state.editor.blocks.find((b) => b.id === article.dataset.id);
      if (!block) return;
      block.content.text = text.innerText;
      markDirty();
    });

    wrap.addEventListener("paste", (event) => {
      if (!event.target.closest(".block-text")) return;
      event.preventDefault();
      const text = (event.clipboardData || window.clipboardData).getData("text/plain");
      document.execCommand("insertText", false, text);
    });

    wrap.addEventListener("dragstart", (event) => {
      const article = event.target.closest(".block");
      if (!article || article.draggable !== true) {
        event.preventDefault();
        return;
      }
      dragId = article.dataset.id;
      article.classList.add("is-dragging");
      event.dataTransfer.setData("text/plain", dragId);
      event.dataTransfer.effectAllowed = "move";
    });

    wrap.addEventListener("dragend", () => {
      dragId = null;
      $$(".block", wrap).forEach((node) => {
        node.classList.remove("is-dragging", "is-drop-target");
        node.draggable = false;
      });
    });

    wrap.addEventListener("dragover", (event) => {
      if (event.dataTransfer && event.dataTransfer.types && event.dataTransfer.types.indexOf("Files") > -1) return;
      const article = event.target.closest(".block");
      if (!article || !dragId || article.dataset.id === dragId) return;
      event.preventDefault();
      $$(".block.is-drop-target", wrap).forEach((node) => node.classList.remove("is-drop-target"));
      article.classList.add("is-drop-target");
    });

    wrap.addEventListener("dragleave", (event) => {
      const article = event.target.closest(".block");
      if (article) article.classList.remove("is-drop-target");
    });

    wrap.addEventListener("drop", (event) => {
      if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length) {
        event.preventDefault();
        handleFiles(Array.from(event.dataTransfer.files));
        return;
      }
      const article = event.target.closest(".block");
      if (!article || !dragId) return;
      event.preventDefault();
      const blocks = state.editor.blocks;
      const from = blocks.findIndex((b) => b.id === dragId);
      const to = blocks.findIndex((b) => b.id === article.dataset.id);
      if (from < 0 || to < 0 || from === to) return;
      const [moved] = blocks.splice(from, 1);
      blocks.splice(to, 0, moved);
      dragId = null;
      renderBlocks();
      markDirty();
    });

    drop.addEventListener("dragover", (event) => {
      if (!event.dataTransfer || !event.dataTransfer.types || event.dataTransfer.types.indexOf("Files") < 0) return;
      event.preventDefault();
      drop.classList.add("is-over");
    });
    drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
    drop.addEventListener("drop", (event) => {
      event.preventDefault();
      drop.classList.remove("is-over");
      const files = Array.from(event.dataTransfer.files || []);
      if (files.length) handleFiles(files);
    });

    wrap.addEventListener("keydown", (event) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveProject(false);
      }
    });
  }

  function moveBlock(id, delta) {
    const blocks = state.editor.blocks;
    const index = blocks.findIndex((b) => b.id === id);
    const next = index + delta;
    if (index < 0 || next < 0 || next >= blocks.length) return;
    const [block] = blocks.splice(index, 1);
    blocks.splice(next, 0, block);
    renderBlocks();
    markDirty();
  }

  /* --------------------------- block inspector ------------------------- */

  function renderInspectorBlock() {
    const holder = $("#inspectorBlock");
    if (!holder) return;
    const ed = state.editor;
    const block = ed.blocks.find((b) => b.id === ed.selected);

    if (!block) {
      holder.innerHTML = '<div class="inspector-title">Selected block</div><p class="inspector-note">Click a block to edit its caption, alt text or typography.</p>';
      return;
    }

    if (block.type === "image") {
      holder.innerHTML =
        '<div class="inspector-title">Image block</div>' +
        '<label class="field"><span>Alt text</span><input id="blockAlt" value="' + esc(block.content.alt || "") + '" placeholder="Describe the image" /></label>' +
        '<label class="field"><span>Caption</span><input id="blockCaption" value="' + esc(block.content.caption || "") + '" placeholder="Optional caption" /></label>' +
        '<div class="inspector-row">' +
          '<button class="btn btn-sm" type="button" id="blockCover">' + (ed.project.cover_ref === block.id ? "Cover ✓" : "Set as cover") + "</button>" +
          '<button class="btn btn-sm" type="button" id="blockReplace">Replace</button>' +
        "</div>" +
        '<p class="inspector-note">' + (block.content.external ? "External image — replace it to store a local copy." : (block.content.width ? block.content.width + " × " + block.content.height + " px original" : "")) + "</p>";
      $("#blockAlt").addEventListener("input", (event) => {
        block.content.alt = event.target.value;
        markDirty();
        renderBlocks();
      });
      $("#blockCaption").addEventListener("input", (event) => {
        block.content.caption = event.target.value;
        markDirty();
        renderBlocks();
      });
      $("#blockCover").addEventListener("click", () => {
        ed.project.cover_ref = block.id;
        renderCoverSlot();
        renderBlocks();
        markDirty();
      });
      $("#blockReplace").addEventListener("click", () => {
        state.replaceId = block.id;
        $("#fileInput").click();
      });
      return;
    }

    holder.innerHTML =
      '<div class="inspector-title">Text block</div>' +
      '<label class="field"><span>Style</span><select id="blockStyle">' +
        ["body", "heading", "quote", "caption"].map((style) =>
          '<option value="' + style + '"' + ((block.content.style || "body") === style ? " selected" : "") + ">" + style[0].toUpperCase() + style.slice(1) + "</option>"
        ).join("") +
      "</select></label>";
    $("#blockStyle").addEventListener("change", (event) => {
      block.content.style = event.target.value;
      markDirty();
      renderBlocks();
    });
  }

  /* ---------------------------- image upload --------------------------- */

  function validateFile(file) {
    if (ACCEPTED.indexOf(file.type) < 0) {
      toast(file.name + " — only JPG, PNG or WebP", "error");
      return false;
    }
    if (file.size > MAX_FILE) {
      toast(file.name + " is larger than 30 MB", "error");
      return false;
    }
    return true;
  }

  async function handleFiles(files) {
    const valid = files.filter(validateFile);
    if (!valid.length) return;

    if (state.replaceId) {
      const block = state.editor.blocks.find((b) => b.id === state.replaceId);
      state.replaceId = null;
      if (block && valid[0]) {
        const ok = await ensureProject();
        if (!ok) return;
        await uploadBlockImage(block, valid[0]);
      }
      return;
    }

    const ok = await ensureProject();
    if (!ok) return;

    for (const file of valid) {
      const block = {
        id: crypto.randomUUID(),
        dbId: null,
        type: "image",
        content: { alt: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") },
        status: "optimizing",
        progress: 4,
      };
      insertBlock(block);
      renderBlocks();
      await uploadBlockImage(block, file);
    }
  }

  async function ensureProject() {
    const ed = state.editor;
    const p = ed.project;
    if (p.id) return true;

    const title = (p.title || "").trim() || "Untitled project";
    const base = slugify(title) || "untitled-project";
    let payload = {
      title: title,
      slug: base,
      category: p.category || "Other",
      description: p.description || "",
      year: p.year || null,
      behance_url: p.behance_url || null,
      facebook_url: p.facebook_url || null,
      featured: !!p.featured,
      published: false,
      sort_order: Number(p.sort_order) || 0,
    };

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const { data, error } = await client.from("projects").insert(payload).select("*").single();
      if (!error && data) {
        p.id = data.id;
        p.slug = data.slug;
        p.title = data.title;
        p.published = data.published;
        $("#edTitle").value = p.title;
        const slugInput = $('.inspector [name="slug"]');
        if (slugInput) slugInput.value = p.slug;
        const deleteButton = $("#btnDelete");
        if (deleteButton) deleteButton.dataset.ready = "1";
        history.replaceState(null, "", "#/edit/" + data.id);
        return true;
      }
      if (error && error.code === "23505") {
        payload = Object.assign({}, payload, { slug: base + "-" + shortId() });
        continue;
      }
      toast("Could not create project: " + (error ? error.message : "unknown error"), "error");
      return false;
    }
    toast("Could not create project — slug conflict", "error");
    return false;
  }

  async function uploadBlockImage(block, file) {
    const ed = state.editor;
    block.status = "optimizing";
    block.progress = 4;
    block.error = null;
    patchProgress(block);

    try {
      const optimized = await optimizeImage(file, (ratio) => {
        block.progress = 4 + ratio * 34;
        patchProgress(block);
      });

      block.status = "uploading";
      block.progress = 40;
      patchProgress(block);

      const base = "projects/" + ed.project.id + "/" + block.id;
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";

      await uploadBlob(base + "/original." + ext, file, file.type, (ratio) => {
        block.progress = 40 + ratio * 16;
        patchProgress(block);
      });

      const widths = Object.keys(optimized.variants).map(Number).sort((a, b) => a - b);
      const variants = {};
      for (let i = 0; i < widths.length; i += 1) {
        const width = widths[i];
        const path = base + "/w" + width + ".webp";
        await uploadBlob(path, optimized.variants[String(width)], "image/webp", (ratio) => {
          block.progress = 56 + ((i + ratio) / widths.length) * 42;
          patchProgress(block);
        });
        variants[String(width)] = path;
      }

      const largest = String(widths[widths.length - 1]);
      block.content = {
        width: optimized.width,
        height: optimized.height,
        variants: variants,
        src: variants[largest],
        original: { path: base + "/original." + ext, name: file.name, type: file.type, size: file.size },
        alt: block.content.alt || "",
        caption: block.content.caption || "",
      };
      block.status = "done";
      block.progress = 100;

      if (!ed.project.cover_ref) {
        ed.project.cover_ref = block.id;
        renderCoverSlot();
      }
      markDirty();
      renderBlocks();
      renderInspectorBlock();
      toast("Image ready — " + optimized.width + " × " + optimized.height);
    } catch (error) {
      console.error(error);
      block.status = "error";
      block.error = error.message || "upload failed";
      patchProgress(block);
      toast("Upload failed: " + block.error, "error");
    }
  }

  function optimizeImage(file, onProgress) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read the file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Unsupported image"));
        img.onload = async () => {
          try {
            const naturalW = img.naturalWidth;
            const naturalH = img.naturalHeight;
            if (!naturalW || !naturalH) throw new Error("Empty image");

            let targets = VARIANTS.filter((width) => width < naturalW * 1.03);
            if (!targets.length) targets = [Math.min(naturalW, 2000)];
            if (!targets.length) targets = [naturalW];

            const variants = {};
            for (let i = 0; i < targets.length; i += 1) {
              const targetW = Math.min(targets[i], naturalW);
              const targetH = Math.max(1, Math.round((naturalH * targetW) / naturalW));
              const canvas = document.createElement("canvas");
              canvas.width = targetW;
              canvas.height = targetH;
              const ctx = canvas.getContext("2d");
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = "high";
              ctx.drawImage(img, 0, 0, targetW, targetH);
              const blob = await new Promise((done) => canvas.toBlob(done, "image/webp", 0.9));
              if (!blob) throw new Error("WebP encoding failed");
              variants[String(targetW)] = blob;
              onProgress((i + 1) / targets.length);
            }
            resolve({ width: naturalW, height: naturalH, variants: variants });
          } catch (error) {
            reject(error);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadBlob(path, blob, contentType, onProgress) {
    const { data } = await client.auth.getSession();
    const session = data && data.session;
    if (!session) throw new Error("Session expired — sign in again");

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", CFG.url + "/storage/v1/object/" + BUCKET + "/" + path);
      xhr.setRequestHeader("authorization", "Bearer " + session.access_token);
      xhr.setRequestHeader("apikey", CFG.publishableKey);
      xhr.setRequestHeader("x-upsert", "true");
      xhr.setRequestHeader("cache-control", "max-age=31536000");
      xhr.setRequestHeader("content-type", contentType);
      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) onProgress(event.loaded / event.total);
        };
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error(parseStorageError(xhr.responseText) || "Storage error " + xhr.status));
      };
      xhr.onerror = () => reject(new Error("Network error while uploading"));
      xhr.send(blob);
    });
  }

  function parseStorageError(text) {
    try {
      const json = JSON.parse(text);
      return json.message || json.error || "";
    } catch (error) {
      return "";
    }
  }

  /* ------------------------------- save -------------------------------- */

  async function saveProject(publish) {
    const ed = state.editor;
    if (!ed || state.saving) return false;
    const p = ed.project;

    if (!p.title.trim()) {
      toast("Give the project a title first", "error");
      $("#edTitle").focus();
      return false;
    }

    state.saving = true;
    setSaveState("Saving…");
    const buttons = [$("#btnDraft"), $("#btnPublish")];
    buttons.forEach((button) => { if (button) button.disabled = true; });

    try {
      const payload = {
        title: p.title.trim(),
        slug: (p.slug || "").trim() || slugify(p.title),
        description: p.description || "",
        category: p.category || "Other",
        tags: Array.isArray(p.tags) ? p.tags : [],
        year: p.year || null,
        behance_url: p.behance_url || null,
        facebook_url: p.facebook_url || null,
        featured: !!p.featured,
        published: publish === true ? true : p.published,
        sort_order: Number(p.sort_order) || 0,
        cover_block_id: null,
      };

      if (!p.id) {
        const created = await createProjectRow(payload);
        p.id = created.id;
        p.slug = created.slug;
        p.published = created.published;
        history.replaceState(null, "", "#/edit/" + p.id);
      } else {
        let { error } = await client.from("projects").update(payload).eq("id", p.id);
        if (error && error.code === "23505") {
          payload.slug = (payload.slug || "project") + "-" + shortId();
          ({ error } = await client.from("projects").update(payload).eq("id", p.id));
        }
        if (error) throw error;
      }

      await syncBlocks(p.id);

      const coverBlock = ed.blocks.find((block) => block.id === p.cover_ref && block.dbId);
      const coverId = coverBlock ? coverBlock.dbId : null;
      const publishedAt = payload.published ? (p.published_at || new Date().toISOString()) : null;
      const { error: coverError } = await client.from("projects")
        .update({ cover_block_id: coverId, published_at: publishedAt })
        .eq("id", p.id);
      if (coverError) throw coverError;

      p.cover_block_id = coverId;
      p.published = payload.published;
      p.published_at = publishedAt;
      p.slug = payload.slug;
      ed.dirty = false;
      ed.loadedIds = ed.blocks.map((block) => block.dbId).filter(Boolean);

      const publishedInput = $('.inspector [name="published"]');
      if (publishedInput) publishedInput.checked = p.published;
      updatePublishButton();
      const published = !!payload.published;
      setSaveState(published ? "Live · " + formatDate(publishedAt) : "Draft saved");
      toast(publish === true ? "Project published" : published ? "Changes saved" : "Draft saved");
      return true;
    } catch (error) {
      console.error(error);
      toast("Save failed: " + (error.message || "unknown error"), "error");
      setSaveState("Save failed", "error");
      return false;
    } finally {
      state.saving = false;
      buttons.forEach((button) => { if (button) button.disabled = false; });
    }
  }

  async function createProjectRow(payload) {
    let attempt = 0;
    let next = payload;
    while (attempt < 5) {
      const { data, error } = await client.from("projects").insert(next).select("*").single();
      if (!error) return data;
      if (error.code === "23505") {
        next = Object.assign({}, next, { slug: (payload.slug || "project") + "-" + shortId() });
        attempt += 1;
        continue;
      }
      throw error;
    }
    throw new Error("slug conflict");
  }

  async function syncBlocks(projectId) {
    const ed = state.editor;
    const currentIds = ed.blocks.map((block) => block.dbId).filter(Boolean);
    const removed = ed.loadedIds.filter((id) => id && currentIds.indexOf(id) < 0);

    if (removed.length) {
      const { error } = await client.from("project_blocks").delete().in("id", removed);
      if (error) throw error;
      ed.loadedIds = ed.loadedIds.filter((id) => removed.indexOf(id) < 0);
    }

    for (let position = 0; position < ed.blocks.length; position += 1) {
      const block = ed.blocks[position];
      if (block.status !== "done") continue;

      const content = block.type === "image"
        ? {
            src: block.content.src || null,
            variants: block.content.variants || {},
            width: block.content.width || null,
            height: block.content.height || null,
            original: block.content.original || null,
            alt: block.content.alt || "",
            caption: block.content.caption || "",
            external: !!block.content.external,
            url: block.content.url || null,
          }
        : { text: block.content.text || "", style: block.content.style || "body" };

      if (block.dbId) {
        const { error } = await client.from("project_blocks")
          .update({ position: position, content: content, type: block.type })
          .eq("id", block.dbId);
        if (error) throw error;
      } else {
        const { data, error } = await client.from("project_blocks")
          .insert({ project_id: projectId, type: block.type, position: position, content: content })
          .select("id")
          .single();
        if (error) throw error;
        block.dbId = data.id;
      }
    }
  }

  /* ------------------------------ preview ------------------------------ */

  function openPreview() {
    const ed = state.editor;
    if (!ed) return;
    const p = ed.project;
    const coverBlock = ed.blocks.find((block) => block.id === p.cover_ref);
    const cover = coverBlock ? blockImage(coverBlock) : null;

    const blocksHTML = ed.blocks.map((block) => {
      if (block.type === "image") {
        const image = blockImage(block);
        if (!image) return "";
        return '<figure style="margin:0">' +
          '<img src="' + esc(image.src) + '"' + (image.srcset ? ' srcset="' + esc(image.srcset) + '" sizes="(max-width: 900px) 100vw, 1040px"' : "") + ' alt="' + esc(image.alt) + '" loading="lazy" />' +
          (block.content.caption ? '<figcaption class="pv-caption" style="margin-top:.6rem">' + esc(block.content.caption) + "</figcaption>" : "") +
        "</figure>";
      }
      const style = block.content.style || "body";
      const cls = style === "heading" ? "pv-heading" : style === "quote" ? "pv-quote" : style === "caption" ? "pv-caption" : "pv-text";
      return '<div class="' + cls + '" style="white-space:pre-wrap">' + esc(block.content.text) + "</div>";
    }).join("");

    const root = $("#modalRoot");
    root.innerHTML =
      '<div class="preview-modal" role="dialog" aria-modal="true" aria-label="Project preview">' +
        '<div class="preview-bar">' +
          "<p><strong>Preview</strong> · " + (p.published ? "live version" : "draft — only you can see this") + "</p>" +
          '<button class="btn btn-sm" type="button" data-close>' + icon("close") + " Close</button>" +
        "</div>" +
        '<div class="preview-scroll">' +
          '<article class="preview-page">' +
            '<p class="preview-kicker">' + esc(p.category || "Project") + (p.year ? " · " + p.year : "") + "</p>" +
            "<h1>" + esc(p.title || "Untitled project") + "</h1>" +
            (p.description ? '<p class="preview-desc">' + esc(p.description) + "</p>" : "") +
            '<div class="preview-meta">' +
              (p.published ? '<span class="pill pill-live">Live</span>' : '<span class="pill pill-draft">Draft</span>') +
              (p.featured ? '<span class="pill pill-featured">Featured</span>' : "") +
              (Array.isArray(p.tags) ? p.tags.map((tag) => '<span class="pill pill-draft">' + esc(tag) + "</span>").join("") : "") +
            "</div>" +
            (cover ? '<div class="preview-cover"><img src="' + esc(cover.src) + '"' + (cover.srcset ? ' srcset="' + esc(cover.srcset) + '" sizes="1040px"' : "") + ' alt="' + esc(cover.alt) + '" /></div>' : "") +
            '<div class="preview-blocks">' + blocksHTML + "</div>" +
            ((p.behance_url || p.facebook_url) ? '<div class="preview-links">' +
              (p.behance_url ? '<a class="btn btn-sm" href="' + esc(p.behance_url) + '" target="_blank" rel="noopener">Behance ' + icon("external") + "</a>" : "") +
              (p.facebook_url ? '<a class="btn btn-sm" href="' + esc(p.facebook_url) + '" target="_blank" rel="noopener">Facebook post ' + icon("external") + "</a>" : "") +
            "</div>" : "") +
          "</article>" +
        "</div>" +
      "</div>";

    const close = () => { root.innerHTML = ""; document.removeEventListener("keydown", onKey); };
    const onKey = (event) => { if (event.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    $("[data-close]", root).addEventListener("click", close);
  }

  /* ------------------------------ settings ----------------------------- */

  /* ----------------------------- accounts ------------------------------ */

  function accountRow(user) {
    const self = state.user && user.id === state.user.id;
    return '<div class="account" data-account="' + esc(user.id) + '">' +
      '<div class="account-row">' +
        '<div class="account-id"><strong>' + esc(user.email) + "</strong><span>" +
          (self ? "Signed in here" : "Created " + formatDate(user.created_at)) +
          (user.last_sign_in_at ? " · Last sign-in " + formatDate(user.last_sign_in_at) : " · Never signed in") +
        "</span></div>" +
        '<div class="account-actions">' +
          '<button class="btn btn-sm btn-quiet" type="button" data-set-password="' + esc(user.id) + '">Set password</button>' +
          (self ? "" : '<button class="btn btn-sm btn-quiet" type="button" data-remove-account="' + esc(user.id) + '" data-email="' + esc(user.email) + '">Delete</button>') +
        "</div>" +
      "</div>" +
      '<form class="account-form" data-password-form hidden>' +
        '<label class="field"><span>New password for ' + esc(user.email) + '</span><input name="password" type="password" autocomplete="new-password" minlength="8" required /></label>' +
        '<label class="field"><span>Confirm new password</span><input name="confirm" type="password" autocomplete="new-password" minlength="8" required /></label>' +
        '<div class="account-form-actions"><button class="btn btn-sm btn-primary" type="submit">Save password</button><button class="btn btn-sm" type="button" data-cancel>Cancel</button></div>' +
      "</form>" +
    "</div>";
  }

  function confirmRemoveAccount(id, email) {
    const root = $("#modalRoot");
    root.innerHTML =
      '<div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delAccountTitle">' +
        '<div class="modal">' +
          '<h2 id="delAccountTitle">Delete account?</h2>' +
          "<p>" + esc(email) + " will no longer be able to sign in. Project content stays untouched.</p>" +
          '<div class="modal-actions">' +
            '<button class="btn btn-sm" type="button" data-close>Cancel</button>' +
            '<button class="btn btn-sm btn-danger" type="button" data-confirm>Delete account</button>' +
          "</div>" +
        "</div>" +
      "</div>";
    const close = () => { root.innerHTML = ""; };
    $("[data-close]", root).addEventListener("click", close);
    root.querySelector(".modal-backdrop").addEventListener("click", (event) => {
      if (event.target === event.currentTarget) close();
    });
    $("[data-confirm]", root).addEventListener("click", async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      button.textContent = "Deleting…";
      const { error } = await client.rpc("studio_delete_user", { p_id: id });
      if (error) {
        toast("Delete failed: " + error.message, "error");
        button.disabled = false;
        button.textContent = "Delete account";
        return;
      }
      close();
      toast("Account deleted");
      renderAccounts();
    });
  }

  async function renderAccounts() {
    const { data, error } = await client.rpc("studio_list_users");
    if (error) throw error;
    const users = data || [];

    $("#view").innerHTML =
      '<div class="view-inner">' +
        '<div class="page-head"><div><p class="eyebrow">Access</p><h1>Sign-in accounts</h1><p>Create a dashboard login, set a new password, or remove an account you no longer need.</p></div></div>' +
        '<div class="settings-grid">' +
          '<section class="card">' +
            "<h2>Add account</h2><p>The new login works right away.</p>" +
            '<form id="accountForm">' +
              '<label class="field"><span>Email</span><input name="email" type="email" autocomplete="off" required placeholder="name@studio.com" /></label>' +
              '<label class="field"><span>Password</span><input name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters" /></label>' +
              '<label class="field"><span>Confirm password</span><input name="confirm" type="password" autocomplete="new-password" minlength="8" required /></label>' +
              '<button class="btn btn-primary btn-sm" type="submit">Create account</button>' +
            "</form>" +
          "</section>" +
          '<section class="card">' +
            "<h2>Accounts</h2><p>" + users.length + (users.length === 1 ? " sign-in account." : " sign-in accounts.") + "</p>" +
            '<div class="account-list">' + users.map(accountRow).join("") + "</div>" +
          "</section>" +
        "</div>" +
      "</div>";

    $("#accountForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = $('button[type="submit"]', form);
      if (form.password.value !== form.confirm.value) {
        toast("Passwords do not match", "error");
        return;
      }
      button.disabled = true;
      button.textContent = "Creating…";
      const { error: createError } = await client.rpc("studio_create_user", {
        p_email: form.email.value.trim(),
        p_password: form.password.value,
      });
      button.disabled = false;
      button.textContent = "Create account";
      if (createError) {
        toast("Account not created: " + createError.message, "error");
        return;
      }
      toast("Account created");
      renderAccounts();
    });

    $$("[data-set-password]").forEach((button) => {
      button.addEventListener("click", () => {
        const account = button.closest(".account");
        const form = $("[data-password-form]", account);
        form.hidden = !form.hidden;
        if (!form.hidden) $("input", form).focus();
      });
    });

    $$("[data-cancel]").forEach((button) => {
      button.addEventListener("click", () => {
        const form = button.closest("[data-password-form]");
        form.reset();
        form.hidden = true;
      });
    });

    $$("[data-password-form]").forEach((form) => {
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const id = form.closest(".account").dataset.account;
        const self = state.user && id === state.user.id;
        if (form.password.value !== form.confirm.value) {
          toast("Passwords do not match", "error");
          return;
        }
        const button = $('button[type="submit"]', form);
        button.disabled = true;
        button.textContent = "Saving…";
        const { error: pwError } = await client.rpc("studio_set_password", { p_id: id, p_password: form.password.value });
        button.disabled = false;
        button.textContent = "Save password";
        if (pwError) {
          toast("Password not changed: " + pwError.message, "error");
          return;
        }
        if (self) {
          toast("Password updated. Sign in with the new one.");
          await client.auth.signOut();
          showLogin();
          return;
        }
        toast("Password updated");
        renderAccounts();
      });
    });

    $$("[data-remove-account]").forEach((button) => {
      button.addEventListener("click", () => confirmRemoveAccount(button.dataset.removeAccount, button.dataset.email));
    });
  }

  async function renderSettings() {
    const { data: profile } = await client.from("profile").select("*").eq("id", true).maybeSingle();
    const socials = (profile && profile.socials) || {};

    $("#view").innerHTML =
      '<div class="view-inner">' +
        '<div class="page-head"><div><p class="eyebrow">Account</p><h1>Settings</h1><p>Studio details used across the workspace, plus your sign-in password.</p></div></div>' +
        '<div class="settings-grid">' +
          '<section class="card">' +
            "<h2>Profile</h2><p>Basic studio information for the dashboard.</p>" +
            '<form id="profileForm">' +
              '<label class="field"><span>Display name</span><input name="display_name" value="' + esc(profile && profile.display_name) + '" placeholder="Mahmoud Elsayed" /></label>' +
              '<label class="field"><span>Headline</span><input name="headline" value="' + esc(profile && profile.headline) + '" placeholder="Graphic designer & art director" /></label>' +
              '<label class="field"><span>Location</span><input name="location" value="' + esc(profile && profile.location) + '" placeholder="Cairo, Egypt" /></label>' +
              '<label class="field"><span>Website</span><input name="website" type="url" value="' + esc(socials.website) + '" placeholder="https://…" /></label>' +
              '<label class="field"><span>Instagram</span><input name="instagram" value="' + esc(socials.instagram) + '" placeholder="@handle" /></label>' +
              '<label class="field"><span>Email</span><input value="' + esc(state.user.email) + '" disabled /><small>Sign-in email cannot be changed here.</small></label>' +
              '<button class="btn btn-primary btn-sm" type="submit">Save profile</button>' +
            "</form>" +
          "</section>" +
          '<section class="card">' +
            "<h2>Password</h2><p>Changing it signs out every other session. Don't remember the current one? Set a new password from Accounts.</p>" +
            '<form id="passwordForm">' +
              '<label class="field"><span>Current password</span><input name="current" type="password" autocomplete="current-password" required /></label>' +
              '<label class="field"><span>New password</span><input name="next" type="password" autocomplete="new-password" minlength="8" required /></label>' +
              '<label class="field"><span>Confirm new password</span><input name="confirm" type="password" autocomplete="new-password" minlength="8" required /></label>' +
              '<button class="btn btn-primary btn-sm" type="submit">Update password</button>' +
            "</form>" +
          "</section>" +
        "</div>" +
      "</div>";

    $("#profileForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = $('button[type="submit"]', form);
      button.disabled = true;
      const payload = {
        id: true,
        display_name: form.display_name.value.trim(),
        headline: form.headline.value.trim(),
        location: form.location.value.trim(),
        socials: { website: form.website.value.trim(), instagram: form.instagram.value.trim() },
      };
      const { error } = await client.from("profile").upsert(payload, { onConflict: "id" });
      button.disabled = false;
      if (error) toast("Profile not saved: " + error.message, "error");
      else toast("Profile saved");
    });

    $("#passwordForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = $('button[type="submit"]', form);
      if (form.next.value !== form.confirm.value) {
        toast("New passwords do not match", "error");
        return;
      }
      button.disabled = true;
      button.textContent = "Updating…";
      const reauth = await client.auth.signInWithPassword({ email: state.user.email, password: form.current.value });
      if (reauth.error) {
        button.disabled = false;
        button.textContent = "Update password";
        toast("Current password is incorrect", "error");
        return;
      }
      const { error } = await client.auth.updateUser({ password: form.next.value });
      button.disabled = false;
      button.textContent = "Update password";
      if (error) {
        toast("Password not changed: " + error.message, "error");
        return;
      }
      form.reset();
      toast("Password updated");
    });
  }
})();
