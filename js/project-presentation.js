(function () {
  const params = new URLSearchParams(window.location.search);
  const project = (window.PORTFOLIO_PROJECTS || []).find((item) => item.id === params.get("id")) || window.PORTFOLIO_PROJECTS?.[0];
  const title = document.getElementById("presentationTitle");
  const category = document.getElementById("presentationCategory");
  const description = document.getElementById("presentationDescription");
  const behance = document.getElementById("presentationBehance");
  const imagesContainer = document.getElementById("presentationImages");
  const fullscreen = document.getElementById("fullscreenButton");

  if (!project) return;
  const images = project.images?.length ? project.images : [project.image];
  document.title = `${project.title} — Project Presentation`;
  title.textContent = project.title;
  category.textContent = project.categoryLabel;
  description.textContent = project.desc;
  behance.href = project.behanceUrl || "#";

  images.forEach((src, index) => {
    const figure = document.createElement("figure");
    figure.className = "presentation-slide reveal-on-scroll";
    figure.setAttribute("aria-label", `Image ${index + 1} of ${images.length}`);
    figure.innerHTML = `<img src="${src}" alt="${project.title} — visual ${index + 1}" ${index ? "loading=\"lazy\"" : ""} />`;
    imagesContainer.appendChild(figure);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "f") toggleFullscreen();
  });
  fullscreen.addEventListener("click", toggleFullscreen);

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal-on-scroll").forEach((element) => observer.observe(element));
})();
