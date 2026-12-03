(function () {
  const client = window.getPortfolioSupabase?.();
  if (!client) return;
  client.from("projects").select("*").eq("published", true).order("sort_order").then(({ data }) => {
    if (!data?.length) return;
    window.PORTFOLIO_PROJECTS = data.map((item, index) => ({
      id: item.id, index: String(index + 1).padStart(2, "0"), status: "published", image: item.cover_url,
      images: item.gallery_urls?.length ? item.gallery_urls : [item.cover_url], category: item.category.toLowerCase().includes("social") ? "social" : "identity",
      categoryLabel: item.category, title: item.title, desc: item.description, ratioHint: "Project Gallery", tags: [item.category], behanceUrl: item.behance_url, presentationConfig: item.presentation_config || {},
      presentationUrl: `project.html?id=${item.id}`
    }));
    window.dispatchEvent(new Event("portfolio-projects-loaded"));
  });
})();
