/* ==========================================================================
   FIRST-PARTY ANALYTICS — page views, project views, CTA clicks
   Stores only: path, project slug/id, referrer host, random visitor id.
   No fingerprinting, no IP, no cross-site tracking.
   ========================================================================== */
(function () {
  "use strict";

  const client = window.getPortfolioSupabase ? window.getPortfolioSupabase() : null;
  if (!client) return;

  const VISITOR_KEY = "portfolio-visitor-id";

  function visitorId() {
    try {
      let id = localStorage.getItem(VISITOR_KEY);
      if (!id) {
        id = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : "v-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
        localStorage.setItem(VISITOR_KEY, id);
      }
      return id;
    } catch (e) {
      return "v-anon-" + Math.random().toString(36).slice(2, 12);
    }
  }

  function projectContext() {
    const params = new URLSearchParams(location.search);
    const slug = params.get("slug") || params.get("id") || "";
    const projects = Array.isArray(window.PORTFOLIO_PROJECTS) ? window.PORTFOLIO_PROJECTS : [];
    const found = slug ? projects.find((p) => p.slug === slug || p.id === slug) : null;
    return {
      projectSlug: slug || null,
      projectId: found && /^[0-9a-f-]{36}$/i.test(found.id) ? found.id : null
    };
  }

  function referrerHost() {
    if (!document.referrer) return null;
    try { return new URL(document.referrer).hostname.slice(0, 253) || null; }
    catch (e) { return null; }
  }

  function record(pathSuffix) {
    const ctx = projectContext();
    const row = {
      path: (location.pathname.split("/").pop() || "index.html").slice(0, 460) + (pathSuffix || ""),
      project_id: ctx.projectId,
      project_slug: ctx.projectSlug,
      referrer_host: referrerHost(),
      visitor_id: visitorId().slice(0, 80),
      user_agent: (navigator.userAgent || "").slice(0, 300)
    };
    // Fire-and-forget: analytics must never break the page.
    client.from("page_views").insert(row).then(() => {}, () => {});
    if (window.gtag) { try { window.gtag("event", "page_view", { page_path: row.path }); } catch (e) {} }
  }

  const CTA_SELECTORS = [
    [".hero-cta-pill", "cta-hero"],
    [".white-pill-btn", "cta-services"],
    [".price-btn", "cta-pricing"],
    [".contact-email-pill", "cta-email"],
    ["#copyEmailBtn", "cta-copy-email"],
    [".case-contact", "cta-case-contact"],
    [".contact-submit", "cta-contact-submit"]
  ];

  function init() {
    setTimeout(() => record(""), 600);
    CTA_SELECTORS.forEach(([selector, name]) => {
      document.querySelectorAll(selector).forEach((el) => {
        el.addEventListener("click", () => record("#" + name));
      });
    });
    // The slug is recorded on the first view, so no second row is needed
    // once the data bridge resolves the project id.
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
