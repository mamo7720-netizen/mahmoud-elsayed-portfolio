(function () {
  const client = window.getPortfolioSupabase?.();
  const loginView = document.getElementById("adminLogin");
  const app = document.getElementById("adminApp");
  const setStatus = (id, text) => { const element = document.getElementById(id); if (element) element.textContent = text; };
  if (!client) return;
  async function requireAdmin(userOverride) {
    const { data } = userOverride ? { data: { user: userOverride } } : await client.auth.getUser();
    const user = data.user;
    const isAdmin = user?.app_metadata?.role === "admin";
    loginView.hidden = Boolean(isAdmin); app.hidden = !isAdmin;
    if (isAdmin) {
      setStatus("loginStatus", "");
      await Promise.allSettled([loadProjects(), loadMessages(), loadClients(), loadOverview()]);
    } else if (user) {
      setStatus("loginStatus", "Your account is signed in but is not an admin account.");
    }
  }
  document.getElementById("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault(); setStatus("loginStatus", "Signing in…");
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const timeout = new Promise((resolve) => setTimeout(() => resolve({ data: {}, error: new Error("The authentication service did not respond. Check your connection or disable the browser shield for this site, then try again.") }), 12000));
    const { data, error } = await Promise.race([client.auth.signInWithPassword(values), timeout]);
    if (error) {
      const message = error.message?.toLowerCase().includes("email not confirmed")
        ? "Confirm your email first, then try again."
        : error.message || "Unable to sign in.";
      setStatus("loginStatus", message);
    } else {
      setStatus("loginStatus", "Signed in. Loading dashboard…");
      let user = data.user;
      if (user?.app_metadata?.role !== "admin") {
        const refreshed = await client.auth.refreshSession();
        user = refreshed.data.session?.user || user;
      }
      await requireAdmin(user);
    }
  });
  document.getElementById("resetPasswordButton").addEventListener("click", async () => {
    const email = document.querySelector('#loginForm input[name="email"]').value.trim();
    if (!email) { setStatus("loginStatus", "Enter your email first."); return; }
    setStatus("loginStatus", "Sending reset email…");
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${window.location.pathname}`
    });
    setStatus("loginStatus", error ? error.message : "Password reset email sent. Check your inbox.");
  });
  document.getElementById("logoutButton").addEventListener("click", async () => { await client.auth.signOut(); await requireAdmin(); });
  async function loadProjects() {
    const { data, error } = await client.from("projects").select("*").order("sort_order");
    const list = document.getElementById("projectsList"); if (error) { list.textContent = error.message; return; }
    list.innerHTML = data.map((project) => `<article class="admin-list-item"><div><strong>${project.title}</strong><span>${project.category} · ${project.published ? "Published" : "Draft"}</span></div><button data-project="${project.id}" class="admin-ghost">Edit</button></article>`).join("") || "<p>No projects yet.</p>";
  }
  async function loadMessages() {
    const { data, error } = await client.from("contact_messages").select("*").order("created_at", { ascending: false });
    const list = document.getElementById("messagesList"); if (error) { list.textContent = error.message; return; }
    list.innerHTML = data.map((item) => `<article class="admin-list-item admin-message"><div><strong>${item.name}</strong><span>${item.email}${item.company ? ` · ${item.company}` : ""}</span><p>${item.project_type || "Project inquiry"}${item.budget ? ` · Budget: ${item.budget}` : ""}</p><p>${item.message}</p><small>${new Date(item.created_at).toLocaleString()}</small></div><a class="admin-ghost" href="mailto:${item.email}?subject=Re: Your project inquiry">Reply ↗</a></article>`).join("") || "<p>No inquiries yet.</p>";
  }
  document.getElementById("projectForm").addEventListener("submit", async (event) => {
    event.preventDefault(); setStatus("projectStatus", "Uploading…");
    const form = event.currentTarget; const values = Object.fromEntries(new FormData(form).entries());
    const cover = form.elements.cover.files[0]; const gallery = [...form.elements.gallery.files];
    const upload = async (file) => { const path = `${crypto.randomUUID()}-${file.name}`; const result = await client.storage.from("project-assets").upload(path, file, { upsert: false }); if (result.error) throw result.error; return client.storage.from("project-assets").getPublicUrl(path).data.publicUrl; };
    try { const coverUrl = await upload(cover); const galleryUrls = await Promise.all(gallery.map(upload)); const record = { title: values.title, slug: values.slug, category: values.category, description: values.description, client_id: values.client_id || null, status: values.status || "planned", deadline: values.deadline || null, featured: values.featured === "on", behance_url: values.behance_url || null, cover_url: coverUrl, gallery_urls: [coverUrl, ...galleryUrls], presentation_config: { client: values.client || "", year: values.year || "", layout: values.layout || "feature", closing: values.closing || "Thanks for exploring." }, published: values.published === "on" }; const { error } = await client.from("projects").insert(record); if (error) throw error; form.reset(); renderPreview(); setStatus("projectStatus", "Project saved."); await Promise.all([loadProjects(), loadOverview()]); } catch (error) { setStatus("projectStatus", error.message || "Could not save project."); }
  });
  const form = document.getElementById("projectForm");
  const preview = document.getElementById("projectPreview");
  function renderPreview() { const values = Object.fromEntries(new FormData(form).entries()); preview.innerHTML = `<span class="eyebrow">LIVE PREVIEW · ${values.layout || "feature"}</span><strong>${values.title || "Untitled project"}</strong><p>${values.category || "Category"}${values.client ? ` · ${values.client}` : ""}${values.year ? ` · ${values.year}` : ""}</p><small>${values.description || "Add a short introduction for clients."}</small><em>${values.closing || "Thanks for exploring."}</em>`; }
  document.querySelectorAll(".admin-tab").forEach((tab) => tab.addEventListener("click", () => { document.querySelectorAll(".admin-tab").forEach((item) => item.classList.toggle("is-active", item === tab)); document.querySelectorAll(".admin-panel").forEach((panel) => { panel.hidden = panel.id !== `${tab.dataset.tab}Panel`; }); }));
  async function loadClients() { const { data, error } = await client.from("clients").select("*").eq("archived", false).order("created_at", { ascending: false }); const list = document.getElementById("clientsList"); if (error) { list.textContent = error.message; return; } list.innerHTML = data.map((item) => `<article class="admin-list-item"><div><strong>${item.name}</strong><span>${item.company || "Independent"} · ${item.status}</span><small>${item.email || "No email"}</small></div></article>`).join("") || "<p>No clients yet.</p>"; }
  async function loadOverview() { const [clients, leads, active, published] = await Promise.all([client.from("clients").select("id", { count: "exact", head: true }).eq("archived", false), client.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "new").eq("archived", false), client.from("projects").select("id", { count: "exact", head: true }).eq("status", "active").eq("archived", false), client.from("projects").select("id", { count: "exact", head: true }).eq("published", true).eq("archived", false)]); document.getElementById("statClients").textContent = clients.count ?? "—"; document.getElementById("statLeads").textContent = leads.count ?? "—"; document.getElementById("statActive").textContent = active.count ?? "—"; document.getElementById("statPublished").textContent = published.count ?? "—"; }
  document.getElementById("clientForm").addEventListener("submit", async (event) => { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget).entries()); const { error } = await client.from("clients").insert({ ...values, requested_services: values.requested_services ? values.requested_services.split(",").map((item) => item.trim()).filter(Boolean) : [] }); setStatus("clientStatus", error ? error.message : "Client added."); if (!error) { event.currentTarget.reset(); await Promise.all([loadClients(), loadOverview()]); } });
  form.querySelectorAll("input, textarea, select").forEach((field) => field.addEventListener("input", renderPreview));
  document.getElementById("previewProjectButton").addEventListener("click", () => { renderPreview(); setStatus("projectStatus", "Preview updated. Save the project to open its public presentation."); });
  renderPreview();
  requireAdmin();
})();
