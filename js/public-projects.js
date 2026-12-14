/* ==========================================================================
   PUBLISHED PROJECTS — data bridge between Supabase and the public site
   Exposes window.PORTFOLIO_PROJECTS (covers, image variants, ordered blocks)
   ========================================================================== */
(function () {
  "use strict";

  const client = window.getPortfolioSupabase ? window.getPortfolioSupabase() : null;
  if (!client) return;

  const CFG = window.PORTFOLIO_SUPABASE || {};
  const BUCKET = "project-assets";

  const publicUrl = (path) =>
    CFG.url + "/storage/v1/object/public/" + BUCKET + "/" + String(path).replace(/^\/+/, "");

  function imageData(content) {
    if (!content) return null;
    if (content.external && content.url) {
      return {
        src: content.url,
        srcset: "",
        thumb: content.url,
        width: content.width || null,
        height: content.height || null,
        alt: content.alt || "",
      };
    }
    if (!content.variants || !content.src) return null;
    const widths = Object.keys(content.variants).map(Number).sort((a, b) => a - b);
    if (!widths.length) return null;
    return {
      src: publicUrl(content.variants[String(widths[widths.length - 1])]),
      srcset: widths.map((w) => publicUrl(content.variants[String(w)]) + " " + w + "w").join(", "),
      thumb: publicUrl(content.variants[String(widths[0])]),
      width: content.width || widths[widths.length - 1],
      height: content.height || null,
      alt: content.alt || "",
    };
  }

  function filterKey(label) {
    const value = String(label || "").toLowerCase();
    if (/social|advertis|campaign/.test(value)) return "social";
    if (/identity|brand/.test(value)) return "identity";
    if (/logo|print|packag|editorial/.test(value)) return "branding";
    return "all";
  }

  function announce(projects) {
    window.PORTFOLIO_PROJECTS = projects;
    window.dispatchEvent(new Event("portfolio-projects-loaded"));
  }

  async function load() {
    const [projectsRes, blocksRes] = await Promise.all([
      client
        .from("projects")
        .select("*")
        .eq("published", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
      client
        .from("project_blocks")
        .select("id,project_id,type,content,position")
        .order("position", { ascending: true }),
    ]);

    if (projectsRes.error) throw projectsRes.error;

    const grouped = {};
    (blocksRes.data || []).forEach((block) => {
      (grouped[block.project_id] = grouped[block.project_id] || []).push(block);
    });

    const projects = (projectsRes.data || []).map((project, index) => {
      const rows = (grouped[project.id] || []).slice().sort((a, b) => a.position - b.position);
      const imageRows = rows.filter((row) => row.type === "image" && imageData(row.content));
      const coverRow = rows.find((row) => row.id === project.cover_block_id) || imageRows[0] || null;
      const cover = coverRow ? imageData(coverRow.content) : null;
      const gallery = imageRows.map((row) => imageData(row.content)).filter(Boolean);

      const contentBlocks = rows
        .filter((row) => !coverRow || row.id !== coverRow.id)
        .map((row) => {
          if (row.type === "image") {
            const image = imageData(row.content);
            if (!image) return null;
            return { id: row.id, type: "image", image: image, caption: (row.content && row.content.caption) || "" };
          }
          return {
            type: "text",
            text: (row.content && row.content.text) || "",
            style: (row.content && row.content.style) || "body",
          };
        })
        .filter(Boolean);

      return {
        id: project.id,
        slug: project.slug,
        index: String(index + 1).padStart(2, "0"),
        status: "published",
        title: project.title,
        desc: project.description || "",
        category: filterKey(project.category),
        categoryLabel: project.category || "Project",
        year: project.year || null,
        tags: Array.isArray(project.tags) ? project.tags : [],
        featured: !!project.featured,
        sortOrder: project.sort_order || 0,
        behanceUrl: project.behance_url || "",
        facebookUrl: project.facebook_url || "",
        cover: cover,
        coverImage: cover,
        coverBlockId: coverRow ? coverRow.id : null,
        image: cover ? cover.src : "",
        images: gallery.map((item) => item.src),
        blocks: contentBlocks,
        presentationUrl: "project.html?slug=" + encodeURIComponent(project.slug || project.id),
      };
    });

    projects.sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.title.localeCompare(b.title);
    });
    projects.forEach((project, index) => {
      project.index = String(index + 1).padStart(2, "0");
    });

    announce(projects);
  }

  load().catch((error) => {
    console.error("[portfolio] projects failed to load", error);
    if (!Array.isArray(window.PORTFOLIO_PROJECTS) || !window.PORTFOLIO_PROJECTS.length) announce([]);
    else window.dispatchEvent(new Event("portfolio-projects-loaded"));
  });
})();
