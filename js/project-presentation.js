function initProjectPresentation() {
  const params = new URLSearchParams(window.location.search);
  const project = (window.PORTFOLIO_PROJECTS || []).find((item) => item.id === params.get("id")) || window.PORTFOLIO_PROJECTS?.[0];
  if (!project) return;
  const images = project.images?.length ? project.images : [project.image];
  const config = project.presentationConfig || {};
  const orderedImages = config.order?.length ? config.order.map((index) => images[index]).filter(Boolean) : images;
  const $ = (id) => document.getElementById(id);
  const imageList = $("presentationImages");
  const lightbox = $("projectLightbox");
  const lightboxImage = $("lightboxImage");
  let activeImage = 0;
  let zoom = 1;
  document.title = `${project.title} — Project Presentation`;
  document.body.dataset.layout = config.layout || "feature";
  $("presentationTitle").textContent = project.title;
  $("presentationCategory").textContent = [project.categoryLabel, config.client, config.year].filter(Boolean).join(" · ");
  $("presentationDescription").textContent = project.desc;
  $("presentationClosing").textContent = config.closing || "Thanks for exploring.";
  $("presentationBehance").href = project.behanceUrl || "#";
  orderedImages.forEach((src, index) => {
    const figure = document.createElement("figure");
    figure.className = `presentation-slide reveal-on-scroll${index === 0 ? " presentation-feature" : ""}`;
    figure.setAttribute("aria-label", `Image ${index + 1} of ${images.length}`);
    figure.innerHTML = `<img src="${src}" alt="${project.title} — visual ${index + 1}" ${index ? "loading=\"lazy\"" : ""} />`;
    figure.addEventListener("click", () => openLightbox(index));
    imageList.appendChild(figure);
  });
  function updateLightbox() {
    lightboxImage.src = orderedImages[activeImage];
    lightboxImage.alt = `${project.title} — visual ${activeImage + 1}`;
    lightboxImage.style.transform = `scale(${zoom})`;
    $("zoomLevel").textContent = `${Math.round(zoom * 100)}%`;
  }
  function openLightbox(index) {
    activeImage = (index + orderedImages.length) % orderedImages.length;
    zoom = 1;
    updateLightbox();
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("lightbox-open");
  }
  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("lightbox-open");
  }
  function toggleFullscreen(target = document.documentElement) {
    if (!document.fullscreenElement) target.requestFullscreen?.(); else document.exitFullscreen?.();
  }
  $("fullscreenButton").addEventListener("click", () => toggleFullscreen());
  $("lightboxFullscreen").addEventListener("click", () => toggleFullscreen(lightbox));
  $("lightboxClose").addEventListener("click", closeLightbox);
  $("lightboxPrevious").addEventListener("click", () => openLightbox(activeImage - 1));
  $("lightboxNext").addEventListener("click", () => openLightbox(activeImage + 1));
  $("zoomIn").addEventListener("click", () => { zoom = Math.min(3, zoom + 0.25); updateLightbox(); });
  $("zoomOut").addEventListener("click", () => { zoom = Math.max(0.5, zoom - 0.25); updateLightbox(); });
  $("zoomReset").addEventListener("click", () => { zoom = 1; updateLightbox(); });
  document.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "f") toggleFullscreen();
    if (event.key === "Escape") closeLightbox();
    if (lightbox.classList.contains("is-open") && event.key === "ArrowLeft") openLightbox(activeImage - 1);
    if (lightbox.classList.contains("is-open") && event.key === "ArrowRight") openLightbox(activeImage + 1);
  });
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); }
  }), { threshold: 0.12 });
  document.querySelectorAll(".reveal-on-scroll").forEach((element) => observer.observe(element));
}
window.addEventListener("portfolio-projects-loaded", () => {
  const images = document.getElementById("presentationImages");
  if (images) images.replaceChildren();
  initProjectPresentation();
});
initProjectPresentation();
