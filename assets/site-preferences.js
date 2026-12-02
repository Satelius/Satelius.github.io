(() => {
  const root = document.documentElement;
  const languageKey = "bingsheng-home-language";
  const themeKey = "bingsheng-home-theme";

  function readPreference(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // A browser can disable storage while still allowing the current visit
      // to switch its appearance and language.
    }
  }

  if (root.hasAttribute("data-site-language")) {
    root.lang = readPreference(languageKey) === "zh" ? "zh-CN" : "en";
  }
  root.dataset.theme = readPreference(themeKey) === "dark" ? "dark" : "light";

  document.addEventListener("DOMContentLoaded", () => {
    const languageSwitch = document.querySelector(".language-switch");
    const languageButtons = [...(languageSwitch?.querySelectorAll("button") ?? [])];
    const themeButton = document.querySelector(".theme-switch");
    const labels = document.querySelectorAll("[data-zh-label]");
    const images = document.querySelectorAll("[data-zh-alt]");

    function updateControls() {
      const isChinese = root.lang.startsWith("zh");
      const locale = isChinese ? "zh" : "en";
      const pageTitle = isChinese ? root.dataset.titleZh : root.dataset.titleEn;

      if (pageTitle) document.title = pageTitle;
      for (const button of languageButtons) {
        button.setAttribute("aria-pressed", String(button.dataset.locale === locale));
      }
      for (const element of labels) {
        element.setAttribute("aria-label", isChinese ? element.dataset.zhLabel : element.dataset.enLabel);
      }
      for (const image of images) {
        image.alt = isChinese ? image.dataset.zhAlt : image.dataset.enAlt;
      }
      themeButton?.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
    }

    function selectLanguage(button) {
      const locale = button.dataset.locale;
      root.lang = locale === "zh" ? "zh-CN" : "en";
      savePreference(languageKey, locale);
      updateControls();
      document.dispatchEvent(new Event("site-language-change"));
    }

    for (const button of languageButtons) {
      button.addEventListener("click", () => selectLanguage(button));
    }
    let dragStart = null;
    languageSwitch?.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      dragStart = event.clientX;
      event.target.setPointerCapture(event.pointerId);
    });
    languageSwitch?.addEventListener("pointercancel", () => { dragStart = null; });
    languageSwitch?.addEventListener("pointerup", (event) => {
      if (!event.isPrimary || dragStart === null) return;
      const distance = event.clientX - dragStart;
      dragStart = null;
      if (Math.abs(distance) < 12) return;
      selectLanguage(languageButtons[distance > 0 ? 1 : 0]);
      const suppressDragClick = (click) => click.stopImmediatePropagation();
      languageSwitch.addEventListener("click", suppressDragClick, { capture: true, once: true });
      setTimeout(() => languageSwitch.removeEventListener("click", suppressDragClick, true), 0);
    });
    languageSwitch?.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const button = languageButtons[event.key === "ArrowLeft" ? 0 : 1];
      selectLanguage(button);
      button.focus();
    });
    themeButton?.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      savePreference(themeKey, root.dataset.theme);
      updateControls();
    });

    updateControls();
  });
})();
