/* ==========================================================================
   APPROVED EXTERNAL INTEGRATIONS — generated only from validated IDs
   Config lives in public.integration_settings (admin-editable in Settings).
   Only the providers below are supported; no arbitrary scripts are executed.
   ========================================================================== */
(function () {
  "use strict";

  const client = window.getPortfolioSupabase ? window.getPortfolioSupabase() : null;
  if (!client) return;

  const PATTERNS = {
    ga4: /^G-[A-Z0-9]{4,}$/i,
    gtm: /^GTM-[A-Z0-9]+$/i,
    meta_pixel: /^\d{5,}$/,
    cloudflare_web_analytics: /^[A-Za-z0-9_-]{10,}$/,
    gsc: /^[A-Za-z0-9_-]{8,}$/
  };

  function loadScript(src, attrs) {
    const s = document.createElement("script");
    s.async = true;
    s.src = src;
    if (attrs) Object.entries(attrs).forEach(([k, v]) => s.setAttribute(k, v));
    document.head.appendChild(s);
  }

  function applyGa4(id) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", id);
    loadScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id));
  }

  function applyGtm(id) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
    loadScript("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(id));
    const noscript = document.createElement("noscript");
    const iframe = document.createElement("iframe");
    iframe.src = "https://www.googletagmanager.com/ns.html?id=" + encodeURIComponent(id);
    iframe.height = "0"; iframe.width = "0"; iframe.style.display = "none"; iframe.style.visibility = "hidden";
    noscript.appendChild(iframe);
    if (document.body) document.body.insertBefore(noscript, document.body.firstChild);
  }

  function applyMetaPixel(id) {
    /* Standard Meta Pixel bootstrap, generated with the validated ID only. */
    const n = (window.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    });
    if (!window._fbq) window._fbq = n;
    n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
    loadScript("https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", id);
    window.fbq("track", "PageView");
  }

  function applyCloudflare(token) {
    loadScript("https://static.cloudflareinsights.com/beacon.min.js", {
      "data-cf-beacon": JSON.stringify({ token: token })
    });
  }

  function applyGsc(token) {
    const meta = document.createElement("meta");
    meta.name = "google-site-verification";
    meta.content = token;
    document.head.appendChild(meta);
  }

  const APPLIERS = {
    ga4: applyGa4,
    gtm: applyGtm,
    meta_pixel: applyMetaPixel,
    cloudflare_web_analytics: applyCloudflare,
    gsc: applyGsc
  };

  async function init() {
    try {
      const { data, error } = await client
        .from("integration_settings")
        .select("provider, config_value")
        .eq("enabled", true);
      if (error || !data) return;
      data.forEach((row) => {
        const pattern = PATTERNS[row.provider];
        const apply = APPLIERS[row.provider];
        if (pattern && apply && pattern.test(row.config_value || "")) {
          try { apply(row.config_value); } catch (e) { /* ignore provider errors */ }
        }
      });
    } catch (e) { /* integrations are optional */ }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
