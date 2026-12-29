(() => {
  const header = document.querySelector(".profile-top");
  if (!header) return;

  const root = document.documentElement;
  const sections = [...header.querySelectorAll('.profile-nav a[href^="#"]')]
    .map((link) => ({ link, section: document.getElementById(link.hash.slice(1)) }))
    .filter(({ section }) => section);
  let currentLink;
  let frame;

  function updateReadingPosition() {
    frame = undefined;
    const headerBottom = header.getBoundingClientRect().bottom;
    const scrollLimit = root.scrollHeight - root.clientHeight;
    const offset = window.scrollY;
    const atBottom = scrollLimit > 0 && offset >= scrollLimit - 1;
    const progress = atBottom ? 1 : Math.max(0, offset) / Math.max(1, scrollLimit);
    header.style.setProperty("--reading-progress", progress);

    const sectionBoundary = headerBottom + 28;
    const currentSection = atBottom
      ? sections.at(-1)
      : sections.findLast(({ section }) => section.getBoundingClientRect().top <= sectionBoundary);
    const nextLink = currentSection?.link;
    if (nextLink === currentLink) return;
    currentLink?.removeAttribute("aria-current");
    nextLink?.setAttribute("aria-current", "location");
    currentLink = nextLink;
  }

  function scheduleUpdate() {
    frame ??= requestAnimationFrame(updateReadingPosition);
  }

  function updateHeaderHeight() {
    root.style.setProperty("--home-header-height", `${header.offsetHeight}px`);
    scheduleUpdate();
  }

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  new ResizeObserver(updateHeaderHeight).observe(header);
  new ResizeObserver(scheduleUpdate).observe(document.querySelector("main"));
  updateHeaderHeight();
})();

(() => {
  const controls = document.querySelector("#archive-controls");
  const index = document.querySelector("#page-index");
  const filters = document.querySelector("#index-filters");
  const search = document.querySelector("#index-search");
  const status = document.querySelector("#result-status");
  if (!controls || !index || !filters || !search || !status) return;

  const pages = Array.isArray(window.SATELIUS_PAGES) ? window.SATELIUS_PAGES : [];
  const staticEntries = new Map([...index.children].map((entry) => [entry.dataset.entryId, entry]));
  const categories = new Map([
    ["全部", "All"], ["指南", "Guides"], ["分享", "Talks"],
    ["项目进展", "Project progress"], ["外链", "External links"],
    ["应用作品", "Applied work"], ["服务", "Services"], ["项目框架", "Project frames"],
  ]);

  function buildEntry(page) {
    const entry = document.createElement("article");
    const heading = document.createElement("h3");
    const link = document.createElement("a");
    link.href = page.href;
    link.textContent = page.title;
    if (page.external) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    const summary = document.createElement("p");
    summary.textContent = page.summary;
    heading.append(link);
    entry.append(heading, summary);
    index.append(entry);
    return entry;
  }

  const entries = pages.map((page) => {
    const element = staticEntries.get(page.id) ?? buildEntry(page);
    const text = [
      element.textContent, page.title, page.label, page.summary, page.category,
      categories.get(page.category), ...page.tags,
    ].join(" ").toLocaleLowerCase();
    return { element, text, category: page.category };
  });
  if (!entries.length) return;

  let selectedCategory = "全部";
  const categoryButtons = ["全部", ...new Set(entries.map((entry) => entry.category))].map((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", () => {
      selectedCategory = category;
      render();
    });
    filters.append(button);
    return { category, button };
  });

  function render() {
    const isChinese = document.documentElement.lang.startsWith("zh");
    const query = search.value.trim().toLocaleLowerCase();
    let total = 0;
    for (const { element, text, category } of entries) {
      const visible = (selectedCategory === "全部" || selectedCategory === category) && text.includes(query);
      element.hidden = !visible;
      total += Number(visible);
    }
    for (const { button, category } of categoryButtons) {
      button.textContent = isChinese ? category : categories.get(category) ?? category;
      button.setAttribute("aria-pressed", String(category === selectedCategory));
    }
    status.textContent = isChinese ? `显示 ${total} / ${entries.length} 条档案` : `Showing ${total} of ${entries.length} entries`;
  }

  search.addEventListener("input", render);
  document.addEventListener("site-language-change", render);
  controls.hidden = false;
  render();
})();
