/* ==========================================================================
   MAHMOUD ELSAYED STUDIO — CORE INTERACTIONS & MOTION ENGINE
   ========================================================================== */

(function () {
  let currentFilter = "all";

  // This portfolio intentionally uses full cinematic motion for its editorial
  // presentation. The browser's reduced-motion preference was previously
  // skipping the preloader and every scroll reveal, making the site feel static.
  const prefersReducedMotion = false;
  const isFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const preloader = document.getElementById("preloader");
  const preloaderBar = document.getElementById("preloaderBar");
  const preloaderPercent = document.getElementById("preloaderPercent");
  const siteHeader = document.getElementById("siteHeader");
  const menuToggle = document.getElementById("menuToggle");
  const navOverlay = document.getElementById("navOverlay");
  const workGrid = document.getElementById("workGrid");
  const copyEmailBtn = document.getElementById("copyEmailBtn");
  const toastEl = document.getElementById("toast");

  const modal = document.getElementById("projectModal");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalClose = document.getElementById("modalClose");
  const modalVisual = document.getElementById("modalVisual");
  const modalCat = document.getElementById("modalCat");
  const modalTitle = document.getElementById("modalTitle");
  const modalDesc = document.getElementById("modalDesc");
  const modalMeta = document.getElementById("modalMeta");

  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2600);
  }
  window.showPortfolioToast = showToast;

  /* ==================== ROYAL BLUE PRELOADER SEQUENCE ==================== */
  function runPreloader() {
    if (!preloader || prefersReducedMotion) {
      if (preloader) preloader.classList.add("is-done");
      revealHero();
      return;
    }

    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 16) + 14;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        if (preloaderBar) preloaderBar.style.width = "100%";
        if (preloaderPercent) preloaderPercent.textContent = "100%";
        setTimeout(() => {
          preloader.classList.add("is-done");
          revealHero();
        }, 260);
      } else {
        if (preloaderBar) preloaderBar.style.width = `${progress}%`;
        if (preloaderPercent) preloaderPercent.textContent = `${progress}%`;
      }
    }, 48);
  }

  function revealHero() {
    const heroEls = document.querySelectorAll(".reveal-hero");
    heroEls.forEach((el, idx) => {
      const staggerAttr = el.getAttribute("data-stagger");
      const order = staggerAttr !== null ? parseInt(staggerAttr, 10) : idx;
      const delay = prefersReducedMotion ? 0 : order * 85;
      setTimeout(() => {
        el.classList.add("is-visible");
      }, delay);
    });
  }

  /* ==================== HEADER, SMOOTH ANCHORS & OVERLAY MENU ==================== */
  window.addEventListener(
    "scroll",
    () => {
      if (!siteHeader) return;
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 30);
    },
    { passive: true }
  );

  function toggleMenu(forceState) {
    const isOpen =
      typeof forceState === "boolean"
        ? forceState
        : !navOverlay.classList.contains("is-open");

    navOverlay.classList.toggle("is-open", isOpen);
    menuToggle.classList.toggle("is-open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    navOverlay.setAttribute("aria-hidden", String(!isOpen));
    document.body.style.overflow = isOpen ? "hidden" : "";
  }

  if (menuToggle && navOverlay) {
    menuToggle.addEventListener("click", () => toggleMenu());
    navOverlay.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => toggleMenu(false));
    });
  }

  /* Smooth scrolling with header offset for anchor links */
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      e.preventDefault();
      const headerOffset = targetId === "#top" ? 0 : 72;
      const topPos = targetEl.getBoundingClientRect().top + window.scrollY - headerOffset;
      window.scrollTo({
        top: Math.max(0, topPos),
        behavior: prefersReducedMotion ? "auto" : "smooth"
      });
    });
  });

  /* ==================== RENDER SELECTED WORK / READY SLOTS ==================== */
  function buildCardsMarkup(projects) {
    return projects
      .map((project, idx) => {
        const visualHtml =
          project.status === "published" && project.image
            ? `<img src="${project.image}" alt="${project.title}" loading="lazy" />`
            : `
              <div class="slot-blueprint">
                <div class="slot-top-row">
                  <span class="slot-index">${project.index}</span>
                  <span class="slot-status">READY SLOT</span>
                </div>
                <div class="slot-center-mark">
                  <div class="slot-plus">+</div>
                  <span class="slot-ratio-label">DROP PROJECT VISUAL HERE</span>
                </div>
                <div class="slot-bottom-row">
                  <span>${project.ratioHint}</span>
                  <span>${project.tags.join(" · ")}</span>
                </div>
              </div>
            `;

        return `
          <article class="work-card reveal-up" data-stagger="${idx % 4}" data-project-id="${project.id}" data-cursor="VIEW">
            <div class="work-thumb">
              ${visualHtml}
              <div class="work-overlay" aria-hidden="true">
                <span class="work-overlay-index">${project.index}</span>
                <h4 class="work-overlay-title">${project.title}</h4>
                <span class="work-overlay-cta">VIEW CASE STUDY ↗</span>
              </div>
            </div>
            <div class="work-info">
              <div>
                <h3>${project.title}</h3>
                <p>${project.desc}</p>
              </div>
              <span class="work-cat-pill">${project.categoryLabel}</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderWorkCards(animateFilter = false) {
    if (!workGrid || !window.PORTFOLIO_PROJECTS) return;

    const projects = window.PORTFOLIO_PROJECTS.filter((p) => {
      return currentFilter === "all" || p.category === currentFilter;
    });

    const inject = () => {
      workGrid.innerHTML = buildCardsMarkup(projects);
      attachCardInteractions();
      const renderedCards = workGrid.querySelectorAll(".work-card");
      if (animateFilter) {
        requestAnimationFrame(() => {
          workGrid.classList.remove("is-filtering");
          renderedCards.forEach((c, i) => {
            setTimeout(() => c.classList.add("is-visible"), i * 65);
          });
        });
      } else {
        observeElements(renderedCards);
      }
    };

    if (animateFilter && !prefersReducedMotion) {
      workGrid.classList.add("is-filtering");
      setTimeout(inject, 220);
    } else {
      inject();
    }
  }

  function attachCardInteractions() {
    const cards = workGrid.querySelectorAll(".work-card");

    cards.forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.getAttribute("data-project-id");
        const project = window.PORTFOLIO_PROJECTS.find((p) => p.id === id);
        if (project) openProjectModal(project);
      });

      /* Subtle tilt on desktop pointer only (disabled on touch & reduced motion) */
      if (isFinePointer && !prefersReducedMotion) {
        card.addEventListener("mousemove", (e) => {
          const rect = card.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width - 0.5;
          const y = (e.clientY - rect.top) / rect.height - 0.5;
          card.style.transform = `perspective(1000px) rotateX(${(-y * 3.5).toFixed(2)}deg) rotateY(${(x * 3.5).toFixed(2)}deg) translateY(-4px)`;
        });
        card.addEventListener("mouseleave", () => {
          card.style.transform = "";
        });
      }
    });
  }

  /* Smooth Filter Tabs */
  document.querySelectorAll(".filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      if (tab.classList.contains("is-active")) return;
      document.querySelectorAll(".filter-tab").forEach((tEl) => tEl.classList.remove("is-active"));
      tab.classList.add("is-active");
      currentFilter = tab.getAttribute("data-filter") || "all";
      renderWorkCards(true);
    });
  });

  /* ==================== PROJECT MODAL ==================== */
  function openProjectModal(project) {
    if (!modal) return;
    modalCat.textContent = project.categoryLabel;
    modalTitle.textContent = project.title;
    modalDesc.textContent = project.desc;

    if (project.status === "published" && project.image) {
      modalVisual.innerHTML = `<img src="${project.image}" alt="${project.title}" />`;
    } else {
      modalVisual.innerHTML = `
        <div class="slot-blueprint">
          <div class="slot-top-row">
            <span class="slot-index">${project.index}</span>
            <span class="slot-status">READY SLOT</span>
          </div>
          <div class="slot-center-mark">
            <div class="slot-plus">+</div>
            <span class="slot-ratio-label">DROP PROJECT VISUAL HERE (${project.ratioHint})</span>
          </div>
          <div class="slot-bottom-row">
            <span>js/projects-data.js → #${project.id}</span>
            <span>assets/images/projects/</span>
          </div>
        </div>
      `;
    }

    modalMeta.innerHTML =
      project.tags.map((tag) => `<span class="modal-chip">${tag}</span>`).join("") +
      (project.behanceUrl
        ? `<a href="${project.behanceUrl}" target="_blank" rel="noopener noreferrer" class="modal-chip">Behance ↗</a>`
        : "");

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeProjectModal() {
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  if (modalClose) modalClose.addEventListener("click", closeProjectModal);
  if (modalBackdrop) modalBackdrop.addEventListener("click", closeProjectModal);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeProjectModal();
      if (navOverlay?.classList.contains("is-open")) toggleMenu(false);
    }
  });

  /* ==================== COPY EMAIL ==================== */
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText("mamo288206@gmail.com");
        showToast("Email copied to clipboard!");
      } catch {
        showToast("mamo288206@gmail.com");
      }
    });
  }

  /* ==================== HERO MOUSE PARALLAX (DESKTOP) ==================== */
  function initHeroParallax() {
    if (!isFinePointer || prefersReducedMotion) return;
    const parallaxItems = document.querySelectorAll("[data-parallax]");
    const heroStage = document.getElementById("heroStage");
    if (!heroStage || !parallaxItems.length) return;

    window.addEventListener("mousemove", (e) => {
      if (window.scrollY > window.innerHeight) return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;

      parallaxItems.forEach((el) => {
        const depth = parseFloat(el.getAttribute("data-parallax")) || 0;
        const moveX = nx * depth * 360;
        const moveY = ny * depth * 220;
        if (el.classList.contains("hero-portrait-wrap")) {
          el.style.transform = `translate3d(calc(-50% + ${moveX.toFixed(1)}px), 0, 0)`;
        } else {
          el.style.transform = `translate3d(${moveX.toFixed(1)}px, ${moveY.toFixed(1)}px, 0)`;
        }
      });
    });
  }

  /* ==================== SUBTLE SCROLL PARALLAX (DESKTOP + MOBILE) ==================== */
  function initScrollParallax() {
    if (prefersReducedMotion) return;
    const targets = document.querySelectorAll("[data-scroll-parallax]");
    if (!targets.length) return;

    let ticking = false;
    const updateParallax = () => {
      const vh = window.innerHeight || 800;
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.bottom < -100 || rect.top > vh + 100) return;
        const ratio = parseFloat(el.getAttribute("data-scroll-parallax")) || -0.04;
        const centerOffset = rect.top + rect.height / 2 - vh / 2;
        const shift = Math.max(-24, Math.min(24, centerOffset * ratio));
        el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      });
      ticking = false;
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          requestAnimationFrame(updateParallax);
          ticking = true;
        }
      },
      { passive: true }
    );
  }

  /* ==================== CUSTOM MAGNETIC CURSOR (DESKTOP ONLY) ==================== */
  function initCustomCursor() {
    if (!isFinePointer || prefersReducedMotion) return;
    const dot = document.querySelector(".cursor-dot");
    const ring = document.querySelector(".cursor-ring");
    const label = document.querySelector(".cursor-label");
    if (!dot || !ring) return;

    document.body.classList.add("has-custom-cursor");

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;

    window.addEventListener("mousemove", (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.opacity = "1";
      ring.style.opacity = "1";
      dot.style.left = `${mouseX}px`;
      dot.style.top = `${mouseY}px`;
    });

    function loop() {
      ringX += (mouseX - ringX) * 0.14;
      ringY += (mouseY - ringY) * 0.14;
      ring.style.left = `${ringX}px`;
      ring.style.top = `${ringY}px`;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    document.addEventListener("mouseover", (e) => {
      const labeledTarget = e.target.closest("[data-cursor]");
      ring.classList.toggle("is-pill", Boolean(e.target.closest(".physics-pill")));
      ring.classList.toggle("is-card", Boolean(e.target.closest(".work-card")));
      if (labeledTarget) {
        const text = labeledTarget.getAttribute("data-cursor");
        ring.classList.add("is-active");
        if (label) label.textContent = text || "";
        return;
      }
      if (e.target.closest("a, button")) {
        ring.classList.add("is-hover");
      }
    });

    document.addEventListener("mouseout", (e) => {
      if (e.target.closest("[data-cursor]")) {
        ring.classList.remove("is-active");
      }
      if (e.target.closest(".physics-pill")) ring.classList.remove("is-pill");
      if (e.target.closest(".work-card")) ring.classList.remove("is-card");
      if (e.target.closest("a, button")) {
        ring.classList.remove("is-hover");
      }
    });

    /* Subtle magnetic pull on .magnetic buttons */
    document.querySelectorAll(".magnetic").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const rect = el.getBoundingClientRect();
        const relX = e.clientX - rect.left - rect.width / 2;
        const relY = e.clientY - rect.top - rect.height / 2;
        el.style.transform = `translate3d(${(relX * 0.16).toFixed(1)}px, ${(relY * 0.16).toFixed(1)}px, 0)`;
      });
      el.addEventListener("mouseleave", () => {
        el.style.transform = "";
      });
    });
  }

  /* ==================== SCROLL REVEAL OBSERVER ==================== */
  let scrollObserver = null;

  function observeElements(elements) {
    if (!elements || !elements.length) return;
    if (prefersReducedMotion) {
      elements.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    if (!scrollObserver) {
      scrollObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              scrollObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
      );
    }

    elements.forEach((el) => scrollObserver.observe(el));
  }

  /* ==================== BOOT ==================== */
  document.addEventListener("DOMContentLoaded", () => {
    renderWorkCards(false);
    observeElements(document.querySelectorAll(".reveal-up"));
    initHeroParallax();
    initScrollParallax();
    initCustomCursor();
    runPreloader();
  });
})();
