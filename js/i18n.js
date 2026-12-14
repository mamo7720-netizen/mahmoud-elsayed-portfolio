/* ==========================================================================
   BILINGUAL UI — English (LTR) / Arabic (RTL)
   - Switches <html lang/dir> + body[dir] without reloading or losing context
   - Persists choice in localStorage; URL ?lang= wins for shared links
   - Exposes window.PORTFOLIO_I18N.t() for dynamically rendered strings
   ========================================================================== */
(function () {
  "use strict";

  const DICT = {
    en: {
      "nav.navigation": "NAVIGATION",
      "nav.home": "Home",
      "nav.services": "Services",
      "nav.work": "Selected Work",
      "nav.about": "About Studio",
      "nav.pricing": "Pricing Plan",
      "nav.contact": "Contact",
      "nav.direct": "DIRECT CONTACT",
      "nav.tagline": "Social Media Design & Visual Identity Studio crafting scroll-stopping brands.",
      "services.desc": "Every visual touchpoint under one creative roof — built for clarity, consistency, and high visual impact.",
      "services.cta": "BOOK A CALL",
      "services.hint": "Drag & toss the pills — click any to explore",
      "pill.ads": "Ad Creatives",
      "pill.campaigns": "Campaigns",
      "pill.direction": "Art Direction",
      "pill.guidelines": "Brand Guidelines",
      "pill.identity": "Visual Identity",
      "pill.logos": "Logos",
      "pill.packaging": "Packaging",
      "pill.print": "Print Design",
      "pill.social": "Social Media",
      "work.lead": "A selection of campaigns, identities and visual systems — each built around a clear idea and carried through every touchpoint.",
      "work.filterAll": "All",
      "work.filterBranding": "Logos & Print",
      "work.filterIdentity": "Visual Identity",
      "work.filterSocial": "Social Media",
      "work.behanceCta": "VIEW FULL ARCHIVE ON BEHANCE",
      "work.viewCase": "View case study",
      "work.empty": "New case studies are being prepared.",
      "pricing.cta": "REQUEST QUOTE",
      "pricing.p1Desc": "High-impact campaign visuals & consistent feed aesthetics.",
      "pricing.p1F1": "12 Custom Social Media Posts",
      "pricing.p1F2": "Story & Reel Cover Templates",
      "pricing.p1F3": "Visual Grid & Color Consistency",
      "pricing.p1F4": "Print & Web-Ready Exports",
      "pricing.p1Tag": "SOCIAL KICKSTART",
      "pricing.p1Title": "Social Media Kit",
      "pricing.p2Desc": "Everything your brand needs to look unforgettable from day one.",
      "pricing.p2F1": "Primary Logo + Responsive Marks",
      "pricing.p2F2": "Color Palette & Typography System",
      "pricing.p2F3": "Brand Patterns & Art Direction",
      "pricing.p2F4": "Comprehensive Brand Guidelines PDF",
      "pricing.p2Tag": "BRAND IDENTITY",
      "pricing.p2Title": "Complete Visual Identity",
      "pricing.p3Desc": "End-to-end brand creation paired with ongoing monthly social creative.",
      "pricing.p3F1": "Full Visual Identity System",
      "pricing.p3F2": "Monthly Social Campaign Designs",
      "pricing.p3F3": "Ad Creatives & Packaging Add-ons",
      "pricing.p3F4": "Priority Turnaround & Support",
      "pricing.p3Tag": "FULL LAUNCH",
      "pricing.p3Title": "Identity + Social Retainer",
      "pricing.popular": "MOST POPULAR",
      "contact.copy": "COPY EMAIL",
      "footer.copy": "© 2026 Mahmoud Elsayed Studio. All rights reserved.",
      "footer.top": "BACK TO TOP ↑",
      "case.allWork": "← All work",
      "case.startProject": "Start a project ↗",
      "case.prev": "← Previous project",
      "case.next": "Next project →",
      "case.backWork": "← Back to selected work",
      "case.notFound": "Project not found",
      "case.moved": "This case study may have been moved or is no longer published.",
      "case.noRequest": "No project was requested.",
      "case.loadFail": "The project could not be loaded. Please refresh or return to the selected work.",
      "case.moreSoon": "More visuals for this project are coming soon.",
      "case.behance": "Behance ↗",
      "case.facebook": "Facebook post ↗",
      "case.loading": "Loading case study…",
      "site.title": "Mahmoud Elsayed — Social Media & Visual Identity Designer",
      "site.description": "Portfolio of Mahmoud Elsayed — Graphic Designer specializing in Social Media Design, Visual Identity, and Brand Systems."
    },
    ar: {
      "nav.navigation": "التنقل",
      "nav.home": "الرئيسية",
      "nav.services": "الخدمات",
      "nav.work": "أعمال مختارة",
      "nav.about": "عن الاستوديو",
      "nav.pricing": "الباقات",
      "nav.contact": "تواصل",
      "nav.direct": "تواصل مباشر",
      "nav.tagline": "استوديو تصميم سوشيال ميديا وهوية بصرية يصنع علامات لا تُنسى.",
      "services.desc": "كل نقطة تواصل بصري تحت سقف إبداعي واحد — بوضوح واتساق وأثر قوي.",
      "services.cta": "احجز مكالمة",
      "services.hint": "اسحب الكبسولات وارمِها — واضغط أي كبسولة لاستكشافها",
      "pill.ads": "إعلانات",
      "pill.campaigns": "حملات",
      "pill.direction": "إخراج فني",
      "pill.guidelines": "أدلة الهوية",
      "pill.identity": "الهوية البصرية",
      "pill.logos": "شعارات",
      "pill.packaging": "تغليف",
      "pill.print": "مطبوعات",
      "pill.social": "سوشيال ميديا",
      "work.lead": "مختارات من الحملات والهويات والأنظمة البصرية — كل عمل بُني حول فكرة واضحة وامتد لكل نقاط التواصل.",
      "work.filterAll": "الكل",
      "work.filterBranding": "شعارات ومطبوعات",
      "work.filterIdentity": "الهوية البصرية",
      "work.filterSocial": "سوشيال ميديا",
      "work.behanceCta": "شاهد الأرشيف على Behance",
      "work.viewCase": "عرض دراسة الحالة",
      "work.empty": "دراسات حالة جديدة قيد التجهيز.",
      "pricing.cta": "اطلب عرض سعر",
      "pricing.p1Desc": "محتوى حملات عالي التأثير وشكل موحّد للمنشورات.",
      "pricing.p1F1": "١٢ منشور سوشيال ميديا مخصص",
      "pricing.p1F2": "قوالب أغلفة قصص وريلز",
      "pricing.p1F3": "شبكة بصرية متسقة وهوية لونية موحدة",
      "pricing.p1F4": "تصدير جاهز للطباعة والنشر الرقمي",
      "pricing.p1Tag": "انطلاق السوشيال",
      "pricing.p1Title": "باقة السوشيال ميديا",
      "pricing.p2Desc": "كل ما تحتاجه علامتك لتبدو لا تُنسى من اليوم الأول.",
      "pricing.p2F1": "شعار أساسي وعلامات متجاوبة",
      "pricing.p2F2": "نظام ألوان وخطوط كامل",
      "pricing.p2F3": "أنماط ورسمات وإخراج فني",
      "pricing.p2F4": "دليل هوية PDF شامل",
      "pricing.p2Tag": "الهوية البصرية",
      "pricing.p2Title": "الهوية البصرية الكاملة",
      "pricing.p3Desc": "بناء هوية من البداية للنهاية مع إدارة محتوى مستمرة.",
      "pricing.p3F1": "نظام هوية بصري متكامل",
      "pricing.p3F2": "تصاميم شهرية للهوية والسوشيال",
      "pricing.p3F3": "قوالب جاهزة وقابلة للتعديل",
      "pricing.p3F4": "أولوية في التنفيذ والدعم",
      "pricing.p3Tag": "الانطلاقة الكاملة",
      "pricing.p3Title": "هوية + إدارة محتوى",
      "pricing.popular": "الأكثر طلبًا",
      "contact.copy": "نسخ البريد",
      "footer.copy": "© 2026 استوديو محمود السيد. جميع الحقوق محفوظة.",
      "footer.top": "العودة للأعلى ↑",
      "case.allWork": "← كل الأعمال",
      "case.startProject": "ابدأ مشروعًا ↗",
      "case.prev": "المشروع السابق ←",
      "case.next": "→ المشروع التالي",
      "case.backWork": "← العودة إلى الأعمال",
      "case.notFound": "المشروع غير موجود",
      "case.moved": "قد يكون هذا المشروع نُقل أو لم يعد منشورًا.",
      "case.noRequest": "لم يُطلب أي مشروع.",
      "case.loadFail": "تعذر تحميل المشروع. حدّث الصفحة أو عد إلى الأعمال.",
      "case.moreSoon": "صور إضافية لهذا المشروع قادمة قريبًا.",
      "case.behance": "Behance ↗",
      "case.facebook": "منشور فيسبوك ↗",
      "case.loading": "جاري تحميل دراسة الحالة…",
      "site.title": "محمود السيد — مصمم سوشيال ميديا وهوية بصرية",
      "site.description": "معرض أعمال محمود السيد — مصمم جرافيك متخصص في تصميم السوشيال ميديا والهوية البصرية وأنظمة العلامات."
    }
  };

  // Static (non data-i18n) strings addressed by selector. mode: text | firstText | html
  const SELECTORS = [
    [".hero-serif-left", "text", "I’m", "أنا"],
    [".hero-serif-right", "text", "graphic", "جرافيك"],
    [".word-left", "text", "DESI", "مصمم"],
    [".word-right", "text", "GNER", ""],
    [".hero-cta-pill span", "text", "LET’S CHAT", "لنبدأ مشروعًا"],
    [".hero-meta-left p", "text", "SPECIALIZED IN SOCIAL MEDIA DESIGN, VISUAL IDENTITY, AND BRAND SYSTEMS.", "متخصص في تصميم السوشيال ميديا والهوية البصرية وأنظمة العلامات."],
    [".hero-meta-right p", "text", "Crafting scroll-stopping visuals and memorable brand identities that help businesses stand out and convert.", "أصنع محتوى بصري يوقف التمرير وهويات لا تُنسى تساعد العلامات على التميز والتحويل."],
    [".title-sans", "text", "ALL YOUR", "كل احتياجاتك"],
    [".title-serif", "text", "design needs", "في التصميم"],
    ["#work .eyebrow", "text", "PORTFOLIO ARCHIVE", "أرشيف الأعمال"],
    ["#work .eh-sans", "text", "SELECTED", "أعمال"],
    ["#work .eh-serif", "text", "work", "مختارة"],
    ["#about .eyebrow", "text", "ABOUT THE STUDIO", "عن الاستوديو"],
    [".about-badge-card span", "text", "Available for freelance & brand retainers", "متاح للمشاريع الحرة وتعاقدات الهوية"],
    [".about-statement", "text", "I design cohesive visual identities and high-converting social media systems that make audiences stop scrolling and remember your brand.", "أصمم هويات بصرية متماسكة وأنظمة سوشيال ميديا عالية التحويل تجعل الجمهور يتوقف ويتذكر علامتك."],
    [".process-card:nth-child(1) h3", "text", "Discovery & Strategy", "الاكتشاف والاستراتيجية"],
    [".process-card:nth-child(1) p", "text", "Understanding your audience, market positioning, and visual tone before a single pixel moves.", "فهم جمهورك وتموضعك في السوق ونبرتك البصرية قبل تحريك أي بكسل."],
    [".process-card:nth-child(2) h3", "text", "Concept & Art Direction", "الفكرة والإخراج الفني"],
    [".process-card:nth-child(2) p", "text", "Exploring typography, color systems, and signature graphic motifs tailored to your brand.", "استكشاف الخطوط والألوان والعناصر الجرافيكية المميزة المصممة لعلامتك."],
    [".process-card:nth-child(3) h3", "text", "Execution & Delivery", "التنفيذ والتسليم"],
    [".process-card:nth-child(3) p", "text", "Polished final assets, social templates, and complete brand guidelines ready to launch.", "ملفات نهائية مصقولة وقوالب سوشيال ودليل هوية كامل جاهز للانطلاق."],
    ["#pricing .eyebrow", "text", "INVESTMENT", "الاستثمار"],
    ["#pricing .eh-sans", "text", "PRICING", "الأسعار"],
    ["#pricing .eh-serif", "text", "plan", "والباقات"],
    [".pricing-sub", "text", "Flexible packages crafted for startups, creators, and growing brands.", "باقات مرنة مصممة للشركات الناشئة وصناع المحتوى والعلامات النامية."],
    [".contact-hero .eyebrow", "text", "LET’S BUILD SOMETHING ICONIC", "لنبنِ شيئًا يليق بعرضه"],
    [".contact-hero .eh-sans", "text", "START A", "ابدأ"],
    [".contact-hero .eh-serif", "text", "project", "مشروعًا"],
    [".contact-form-heading .eyebrow", "text", "PROJECT INQUIRY", "استفسار عن مشروع"],
    [".contact-form-heading h3", "text", "Tell me about your project", "احكِ لي عن مشروعك"],
    [".contact-form label:nth-of-type(1)", "firstText", "Name", "الاسم"],
    [".contact-form label:nth-of-type(2)", "firstText", "Email", "البريد الإلكتروني"],
    [".contact-form label:nth-of-type(3)", "firstText", "Company", "الشركة"],
    [".contact-form label:nth-of-type(4)", "firstText", "Project type", "نوع المشروع"],
    [".contact-form label:nth-of-type(5)", "firstText", "Budget", "الميزانية"],
    [".contact-form label:nth-of-type(6)", "firstText", "Project details", "تفاصيل المشروع"],
    [".contact-submit", "text", "SEND INQUIRY ↗", "أرسل الاستفسار ↗"],
    [".case-back", "text", "← All work", "← كل الأعمال"],
    [".case-contact", "text", "Start a project ↗", "ابدأ مشروعًا ↗"],
    [".case-footer-title", "html", "Let’s make something<br /><em>worth showing.</em>", "لنصنع شيئًا<br /><em>يستحق العرض.</em>"],
    [".case-footer-copy", "firstText", " Mahmoud Elsayed · Graphic Designer", " محمود السيد · مصمم جرافيك"],
    [".case-loading span:last-child", "text", "Loading case study…", "جاري تحميل دراسة الحالة…"]
  ];

  const STORAGE_KEY = "portfolio-lang";

  function detect() {
    try {
      const urlLang = new URLSearchParams(location.search).get("lang");
      if (urlLang === "ar" || urlLang === "en") return urlLang;
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "ar" || saved === "en") return saved;
    } catch (e) { /* storage may be unavailable */ }
    return /^ar\b/i.test(navigator.language || "") ? "ar" : "en";
  }

  let current = detect();

  function t(key) {
    return (DICT[current] && DICT[current][key]) || DICT.en[key] || key;
  }

  function setText(el, mode, value) {
    if (!el) return;
    if (mode === "html") { el.innerHTML = value; return; }
    if (mode === "firstText") {
      const node = Array.from(el.childNodes).find((n) => n.nodeType === 3);
      if (node) node.nodeValue = value; else el.textContent = value;
      return;
    }
    el.textContent = value;
  }

  function apply(lang) {
    current = lang === "ar" ? "ar" : "en";
    const isAr = current === "ar";
    document.documentElement.lang = current;
    document.documentElement.dir = isAr ? "rtl" : "ltr";
    if (document.body) document.body.setAttribute("dir", isAr ? "rtl" : "ltr");
    try { localStorage.setItem(STORAGE_KEY, current); } catch (e) {}

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const value = (DICT[current] && DICT[current][key]) || DICT.en[key];
      if (value != null) el.textContent = value;
    });

    SELECTORS.forEach(([selector, mode, en, ar]) => {
      const el = document.querySelector(selector);
      if (el) setText(el, mode, isAr ? ar : en);
    });

    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.textContent = isAr ? "English" : "العربية";
      btn.setAttribute("aria-label", isAr ? "Switch to English" : "التبديل إلى العربية");
    });

    const title = DICT[current]["site.title"];
    // Project pages set their own title in project-page.js; only set the site title on the home page.
    if (!document.getElementById("casePage") && title) document.title = title;
    const desc = document.querySelector('meta[name="description"]');
    if (desc && !document.getElementById("casePage")) desc.setAttribute("content", DICT[current]["site.description"]);

    document.dispatchEvent(new CustomEvent("portfolio-lang-changed", { detail: { lang: current } }));
  }

  function toggle() { apply(current === "ar" ? "en" : "ar"); }

  window.PORTFOLIO_I18N = {
    get lang() { return current; },
    t: t,
    apply: apply,
    toggle: toggle
  };

  function init() {
    apply(current);
    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.addEventListener("click", (event) => { event.preventDefault(); toggle(); });
    });
    // Dynamic content (case study render) arrives after first paint.
    document.addEventListener("portfolio-projects-loaded", () => setTimeout(() => apply(current), 0));
    const casePage = document.getElementById("casePage");
    if (casePage) {
      new MutationObserver(() => apply(current)).observe(casePage, { childList: true, subtree: false });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
