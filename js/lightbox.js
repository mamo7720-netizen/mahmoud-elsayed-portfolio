/* ==========================================================================
   CASE STUDY LIGHTBOX — fullscreen viewer with zoom, pan, prev/next
   - Click any case image to open; loads the largest stored variant only then
   - Mouse wheel zoom, drag pan, pinch (two pointers), double-click toggle
   - Keyboard: Esc close, arrows navigate (direction-aware), +/- zoom, 0 reset
   - Respects prefers-reduced-motion via CSS
   ========================================================================== */
(function () {
  "use strict";

  const page = document.getElementById("casePage");
  if (!page) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isRtl = () => document.documentElement.dir === "rtl";
  const t = (key, fallback) => (window.PORTFOLIO_I18N ? window.PORTFOLIO_I18N.t(key) : fallback) || fallback;

  const root = document.createElement("div");
  root.className = "lightbox";
  root.hidden = true;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Image viewer");
  root.innerHTML =
    '<div class="lb-backdrop"></div>' +
    '<figure class="lb-stage">' +
      '<img class="lb-img" alt="" draggable="false" />' +
      '<figcaption class="lb-caption"></figcaption>' +
    "</figure>" +
    '<button type="button" class="lb-btn lb-close" aria-label="Close">✕</button>' +
    '<button type="button" class="lb-btn lb-prev" aria-label="Previous image">‹</button>' +
    '<button type="button" class="lb-btn lb-next" aria-label="Next image">›</button>' +
    '<div class="lb-tools">' +
      '<button type="button" class="lb-btn" data-lb="out" aria-label="Zoom out">−</button>' +
      '<button type="button" class="lb-btn" data-lb="reset" aria-label="Reset zoom">1:1</button>' +
      '<button type="button" class="lb-btn" data-lb="in" aria-label="Zoom in">+</button>' +
      '<span class="lb-counter" aria-live="polite"></span>' +
    "</div>";
  document.body.appendChild(root);

  const img = root.querySelector(".lb-img");
  const caption = root.querySelector(".lb-caption");
  const counter = root.querySelector(".lb-counter");
  const closeBtn = root.querySelector(".lb-close");
  const prevBtn = root.querySelector(".lb-prev");
  const nextBtn = root.querySelector(".lb-next");

  let items = [];
  let index = 0;
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let lastFocused = null;
  let justDragged = false;

  function collect() {
    const nodes = Array.from(page.querySelectorAll(".case-cover img, .case-body .case-image img"));
    items = nodes.map((node) => {
      const figure = node.closest("figure");
      const cap = figure ? figure.querySelector("figcaption") : null;
      return {
        full: node.dataset.full || node.currentSrc || node.src,
        alt: node.alt || "",
        caption: cap ? cap.textContent.trim() : (node.alt || "")
      };
    }).filter((item) => item.full);
    return items;
  }

  function applyTransform() {
    img.style.transform = "translate(" + tx + "px, " + ty + "px) scale(" + scale + ")";
    img.classList.toggle("is-zoomed", scale > 1.01);
    root.classList.toggle("is-zoomed", scale > 1.01);
  }

  function resetView() { scale = 1; tx = 0; ty = 0; applyTransform(); }

  function clampPan() {
    const maxX = Math.max(0, (img.clientWidth * (scale - 1)) / 2);
    const maxY = Math.max(0, (img.clientHeight * (scale - 1)) / 2);
    tx = Math.min(maxX, Math.max(-maxX, tx));
    ty = Math.min(maxY, Math.max(-maxY, ty));
  }

  function show(i) {
    if (!items.length) return;
    index = (i + items.length) % items.length;
    const item = items[index];
    resetView();
    img.src = item.full;
    img.alt = item.alt;
    caption.textContent = item.caption || "";
    caption.hidden = !item.caption;
    counter.textContent = (index + 1) + " / " + items.length;
    prevBtn.hidden = items.length < 2;
    nextBtn.hidden = items.length < 2;
    root.querySelector(".lb-stage").classList.toggle("has-caption", Boolean(item.caption));
    // Preload neighbours (largest variants already generated server-side in the CMS).
    [index - 1, index + 1].forEach((n) => {
      const neighbour = items[(n + items.length) % items.length];
      if (neighbour) { const pre = new Image(); pre.src = neighbour.full; }
    });
  }

  function open(i, trigger) {
    collect();
    if (!items.length) return;
    lastFocused = trigger || document.activeElement;
    root.hidden = false;
    if (!reducedMotion) root.classList.add("is-opening");
    document.body.style.overflow = "hidden";
    show(i);
    closeBtn.focus();
    requestAnimationFrame(() => root.classList.remove("is-opening"));
  }

  function close() {
    root.hidden = true;
    document.body.style.overflow = "";
    resetView();
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  function step(dir) { show(index + dir); }
  function zoom(factor) {
    scale = Math.min(5, Math.max(1, scale * factor));
    if (scale === 1) { tx = 0; ty = 0; }
    clampPan();
    applyTransform();
  }

  // Open on image click (ignore clicks that end a drag/pan).
  page.addEventListener("click", (event) => {
    if (justDragged) { justDragged = false; return; }
    const target = event.target.closest(".case-cover img, .case-body .case-image img");
    if (!target) return;
    const list = collect();
    const pos = list.findIndex((item) => item.full === (target.dataset.full || target.currentSrc || target.src));
    if (pos >= 0) open(pos, target);
  });

  root.querySelector(".lb-backdrop").addEventListener("click", close);
  closeBtn.addEventListener("click", close);
  // Index semantics are direction-independent; CSS flips placement/glyphs in RTL.
  prevBtn.addEventListener("click", () => step(-1));
  nextBtn.addEventListener("click", () => step(1));
  root.querySelectorAll("[data-lb]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.lb;
      if (action === "in") zoom(1.35);
      else if (action === "out") zoom(1 / 1.35);
      else { resetView(); }
    });
  });

  root.addEventListener("dblclick", () => { if (scale > 1.01) resetView(); else { scale = 2; applyTransform(); } });
  root.addEventListener("wheel", (event) => {
    if (root.hidden) return;
    event.preventDefault();
    zoom(event.deltaY < 0 ? 1.15 : 1 / 1.15);
  }, { passive: false });

  // Pan (single pointer) + pinch (two pointers)
  const pointers = new Map();
  let lastPinch = 0;
  let dragMoved = 0;
  img.addEventListener("pointerdown", (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    dragMoved = 0;
    img.setPointerCapture(event.pointerId);
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  img.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    const prev = pointers.get(event.pointerId);
    const dx = event.clientX - prev.x;
    const dy = event.clientY - prev.y;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    dragMoved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinch > 0) zoom(dist / lastPinch);
      lastPinch = dist;
    } else if (scale > 1.01) {
      tx += dx; ty += dy;
      clampPan();
      applyTransform();
    }
  });
  function endPointer(event) {
    pointers.delete(event.pointerId);
    if (dragMoved > 8) { justDragged = true; setTimeout(() => { justDragged = false; }, 60); }
    if (pointers.size < 2) lastPinch = 0;
  }
  img.addEventListener("pointerup", endPointer);
  img.addEventListener("pointercancel", endPointer);

  document.addEventListener("keydown", (event) => {
    if (root.hidden) return;
    if (event.key === "Escape") { close(); }
    else if (event.key === "ArrowRight") { step(isRtl() ? -1 : 1); }
    else if (event.key === "ArrowLeft") { step(isRtl() ? 1 : -1); }
    else if (event.key === "+" || event.key === "=") { zoom(1.3); }
    else if (event.key === "-" || event.key === "_") { zoom(1 / 1.3); }
    else if (event.key === "0") { resetView(); }
    else if (event.key === "Tab") {
      const focusables = [closeBtn, prevBtn, nextBtn].concat(Array.from(root.querySelectorAll("[data-lb]")))
        .filter((el) => !el.hidden);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });

  // Keep localized labels fresh.
  document.addEventListener("portfolio-lang-changed", () => {
    root.setAttribute("aria-label", isRtl() ? "عارض الصور" : "Image viewer");
    closeBtn.setAttribute("aria-label", isRtl() ? "إغلاق" : "Close");
    prevBtn.setAttribute("aria-label", t("case.prev", "Previous image"));
    nextBtn.setAttribute("aria-label", t("case.next", "Next image"));
  });

  window.PORTFOLIO_LIGHTBOX = { open: open, close: close, collect: collect };
})();
