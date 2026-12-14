/* ==========================================================================
   CASE STUDY — renders a published project and its ordered blocks
   ========================================================================== */
(function () {
  "use strict";

  const page = document.getElementById("casePage");
  const endBar = document.getElementById("caseEnd");
  const yearNow = document.getElementById("caseYearNow");
  if (yearNow) yearNow.textContent = String(new Date().getFullYear());
  if (!page) return;

  const params = new URLSearchParams(window.location.search);
  const key = params.get("slug") || params.get("id") || "";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));

  const sizes = "(max-width: 1180px) 100vw, 1180px";
  const coverSizes = "(max-width: 1500px) 100vw, 1500px";

  function imgTag(image, priority, sizesAttr) {
    if (!image) return "";
    return '<img src="' + esc(image.src) + '"' +
      (image.srcset ? ' srcset="' + esc(image.srcset) + '" sizes="' + (sizesAttr || sizes) + '"' : "") +
      ' alt="' + esc(image.alt || "") + '"' +
      (image.width ? ' width="' + image.width + '"' : "") +
      (image.height ? ' height="' + image.height + '"' : "") +
      (priority ? ' fetchpriority="high"' : ' loading="lazy"') +
      ' decoding="async" />';
  }

  function setMeta(project) {
    const description = (project.desc || "").replace(/\s+/g, " ").slice(0, 180);
    document.title = project.title + " — Mahmoud Elsayed";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", description || "Selected graphic design case study by Mahmoud Elsayed.");
    const ogTitle = document.getElementById("ogTitle");
    const ogDesc = document.getElementById("ogDescription");
    const ogImage = document.getElementById("ogImage");
    if (ogTitle) ogTitle.setAttribute("content", project.title + " — Mahmoud Elsayed");
    if (ogDesc) ogDesc.setAttribute("content", description);
    if (ogImage && project.cover) ogImage.setAttribute("content", project.cover.src);
    if (ogImage && project.cover) ogImage.setAttribute("content", project.cover.src);
  }

  function blockMarkup(block) {
    if (block.type === "image") {
      if (!block.image) return "";
      return '<figure class="case-block case-image case-reveal">' +
        imgTag(block.image) +
        (block.caption ? '<figcaption class="case-caption">' + esc(block.caption) + "</figcaption>" : "") +
      "</figure>";
    }

    const text = (block.text || "").trim();
    if (!text) return "";
    const style = block.style || "body";
    const modifier = style === "heading" ? " case-text--heading"
      : style === "quote" ? " case-text--quote"
      : style === "caption" ? " case-text--caption" : "";
    return '<div class="case-block case-text' + modifier + ' case-reveal">' + esc(text) + "</div>";
  }

  function pagerMarkup(projects, project) {
    const index = projects.indexOf(project);
    const prev = index > 0 ? projects[index - 1] : null;
    const next = index > -1 && index < projects.length - 1 ? projects[index + 1] : null;
    if (!prev && !next) return "";

    const item = (target, direction) => {
      if (!target) return "";
      const thumb = target.cover
        ? '<img class="case-pager-thumb" src="' + esc(target.cover.thumb || target.cover.src) + '" alt="" loading="lazy" decoding="async" />'
        : "";
      const body = '<span class="case-pager-body"><span class="case-pager-label">' +
        (direction === "prev" ? "← Previous project" : "Next project →") +
        '</span><span class="case-pager-title">' + esc(target.title) + "</span></span>";
      const content = direction === "prev" ? thumb + body : body + thumb;
      return '<a class="case-pager-link" href="' + esc(target.presentationUrl) + '">' + content + "</a>";
    };

    return '<nav class="case-pager' + (!prev || !next ? " case-pager--single" : "") + '" aria-label="Project navigation">' +
      item(prev, "prev") + item(next, "next") +
    "</nav>";
  }

  function observeReveals() {
    const elements = page.querySelectorAll(".case-reveal");
    if (!elements.length) return;
    if (reducedMotion || !("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
    elements.forEach((element) => observer.observe(element));
  }

  function showMissing(message) {
    page.innerHTML =
      '<div class="case-missing">' +
        "<span class=\"case-kicker\">404</span>" +
        "<h1>Project not found</h1>" +
        "<p>" + esc(message || "This case study may have been moved or is no longer published.") + "</p>" +
        '<a href="index.html#work">Back to selected work</a>' +
      "</div>";
    if (endBar) endBar.hidden = true;
  }

  function render(projects) {
    if (!key) {
      showMissing("No project was requested.");
      return;
    }

    const project = projects.find((item) =>
      item.slug === key || item.id === key || (item.slug && decodeURIComponent(key) === item.slug)
    );

    if (!project) {
      showMissing("This case study may have been moved or is no longer published.");
      return;
    }

    setMeta(project);

    const tags = (project.tags || []).filter(Boolean);
    const links = [];
    if (project.behanceUrl) {
      links.push('<a class="case-link" href="' + esc(project.behanceUrl) + '" target="_blank" rel="noopener noreferrer">Behance <span aria-hidden="true">↗</span></a>');
    }
    if (project.facebookUrl) {
      links.push('<a class="case-link" href="' + esc(project.facebookUrl) + '" target="_blank" rel="noopener noreferrer">Facebook post <span aria-hidden="true">↗</span></a>');
    }

    page.innerHTML =
      '<article class="case-study">' +
        '<section class="case-hero">' +
          '<p class="case-kicker">' +
            "<span>" + esc(project.categoryLabel || "Project") + "</span>" +
            '<span class="case-kicker-sep" aria-hidden="true"></span>' +
            '<span class="case-kicker-year">' + esc(project.year || "") + "</span>" +
          "</p>" +
          '<h1 class="case-title">' + esc(project.title) + "</h1>" +
          (project.desc ? '<p class="case-lede">' + esc(project.desc) + "</p>" : "") +
          '<div class="case-meta">' +
            '<div class="case-tags">' + tags.map((tag) => '<span class="case-tag">' + esc(tag) + "</span>").join("") + "</div>" +
            (links.length ? '<div class="case-links">' + links.join("") + "</div>" : "") +
          "</div>" +
        "</section>" +
        (project.cover ? '<figure class="case-cover">' + imgTag(project.cover, true, coverSizes) + "</figure>" : "") +
        '<section class="case-body" aria-label="Project visuals">' +
          ((project.blocks || []).map(blockMarkup).join("") ||
            (project.desc ? "" : '<p class="case-text">More visuals for this project are coming soon.</p>')) +
        "</section>" +
        pagerMarkup(projects, project) +
      "</article>";

    if (endBar) endBar.hidden = false;
    observeReveals();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function boot() {
    if (Array.isArray(window.PORTFOLIO_PROJECTS)) {
      render(window.PORTFOLIO_PROJECTS);
      return;
    }
    window.addEventListener("portfolio-projects-loaded", () => {
      render(window.PORTFOLIO_PROJECTS || []);
    }, { once: true });

    // Safety net if the data bridge never fires (blocked CDN, offline, etc.)
    setTimeout(() => {
      if (page.querySelector(".case-loading")) {
        showMissing("The project could not be loaded. Please refresh or return to the selected work.");
      }
    }, 9000);
  }

  boot();
})();
