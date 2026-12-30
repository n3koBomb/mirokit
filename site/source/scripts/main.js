import { escapeHtml, observeDeferredImages, partnerVariant, whenNear } from "./media.js";
import { apiUrl } from "./service-urls.js";

// One shared symbol is enough, even on a deep link to a later panel.
let logos;
function loadLogos() {
   logos ??= import("./section-logos.js").then(module => module.initializeSectionLogos())
      .catch(error => console.warn("Section logos could not be initialized", error));
}


/* eslint-disable no-undef */
/* The translation object and language switch live in language.js. */
const scroller = document.querySelector(".site-main.scroller"), progress = document.getElementById("progress"), burger = document.querySelector(".burger"), mobileMenu = document.getElementById("mobileMenu"), backdrop = document.getElementById("mobileBackdrop"), closeBtn = document.querySelector(".close-menu"), modal = document.getElementById("signupModal"), toast = document.getElementById("toast");
let currentTheme = "light";
try {
   currentTheme = localStorage.getItem("mirokitTheme") === "dark" ? "dark" : "light";
} catch {
   // Theme still works for the current page when storage is blocked.
}
const scrollTopControl = document.getElementById("scrollTopControl");
const revealElements = [...document.querySelectorAll(".fu")];
const themeToggles = [...document.querySelectorAll("[data-theme-toggle]")];
let revealFrame = 0;
let revealObserver = null;
function initDeferredWorldMap() {
   const worldSection = document.getElementById("world");
   if (!worldSection) return;

   let started = false;
   const start = () => {
      if (started) return;
      started = true;
      const scriptUrl = new URL("source/scripts/mirokit-world-map.js", document.baseURI).href;
      import(scriptUrl).catch((error) => console.warn("MIRoKIT world map could not be loaded.", error));
   };

   if (!("IntersectionObserver" in window)) {
      window.addEventListener("load", () => window.setTimeout(start, 1200), { once: true });
      return;
   }

   const observer = new IntersectionObserver(
      (entries) => {
         if (!entries.some((entry) => entry.isIntersecting)) return;
         observer.disconnect();
         start();
      },
      { rootMargin: "600px 0px", threshold: 0.01 },
   );
   observer.observe(worldSection);
}

// Temporary deactivation hook for links, controls, cards, and sections.
const temporaryDisabledSelector = "[data-temporarily-disabled], .is-temporarily-disabled";
const temporaryDisabledStates = new WeakMap();
let trackedTemporaryDisabledElements = new Set();

function rememberAndDisable(element, removeFromTabOrder = false) {
   if (!temporaryDisabledStates.has(element)) {
      temporaryDisabledStates.set(element, {
         ariaDisabled: element.getAttribute("aria-disabled"),
         tabindex: element.getAttribute("tabindex"),
      });
   }
   element.setAttribute("aria-disabled", "true");
   if (removeFromTabOrder && !element.matches("[disabled]")) element.tabIndex = -1;
}

function restoreTemporaryDisabled(element) {
   const state = temporaryDisabledStates.get(element);
   if (!state) return;
   if (state.ariaDisabled === null) element.removeAttribute("aria-disabled");
   else element.setAttribute("aria-disabled", state.ariaDisabled);
   if (state.tabindex === null) element.removeAttribute("tabindex");
   else element.setAttribute("tabindex", state.tabindex);
   temporaryDisabledStates.delete(element);
}

function syncTemporaryDisabled() {
   const activeElements = new Set();

   document.querySelectorAll(temporaryDisabledSelector).forEach((element) => {
      activeElements.add(element);
      rememberAndDisable(element);

      const controls = element.matches("a[href], button, input, select, textarea, [tabindex]")
         ? [element]
         : [...element.querySelectorAll("a[href], button, input, select, textarea, [tabindex]")];
      controls.forEach((control) => {
         if (control.disabled) return;
         activeElements.add(control);
         rememberAndDisable(control, true);
      });
   });

   trackedTemporaryDisabledElements.forEach((element) => {
      if (!activeElements.has(element)) restoreTemporaryDisabled(element);
   });
   trackedTemporaryDisabledElements = activeElements;
}

function initTemporaryDisabled() {
   syncTemporaryDisabled();

   document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target.closest(temporaryDisabledSelector) : null;
      if (!target) return;
      event.preventDefault();
      event.stopImmediatePropagation();
   }, true);

   document.addEventListener("submit", (event) => {
      const target = event.target instanceof Element ? event.target.closest(temporaryDisabledSelector) : null;
      if (!target) return;
      event.preventDefault();
      event.stopImmediatePropagation();
   }, true);

   const observer = new MutationObserver((records) => {
      const markerChanged = records.some((record) => {
         if (record.type === "childList") return true;
         if (record.attributeName === "data-temporarily-disabled") return true;
         if (record.attributeName !== "class" || !(record.target instanceof Element)) return false;
         const wasDisabled = /(?:^|\s)is-temporarily-disabled(?:\s|$)/.test(record.oldValue || "");
         const isDisabled = record.target.classList.contains("is-temporarily-disabled");
         return wasDisabled !== isDisabled;
      });
      if (markerChanged) syncTemporaryDisabled();
   });
   observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class", "data-temporarily-disabled"],
      attributeOldValue: true,
      childList: true,
      subtree: true,
   });
}

initTemporaryDisabled();

function syncThemeControls() {
   const isDark = currentTheme === "dark";
   document.body.classList.toggle("theme-dark", isDark);
   document.documentElement.dataset.theme = currentTheme;
   const labelKey = isDark ? "theme_light" : "theme_dark";
   const label = T[currentLang]?.[labelKey] || (isDark ? "Light theme" : "Dark theme");
   themeToggles.forEach((toggle) => {
      toggle.setAttribute("aria-pressed", String(isDark));
      toggle.setAttribute("aria-label", label);
      toggle.setAttribute("title", label);
      const text = toggle.querySelector(".theme-toggle-label");
      if (text) text.textContent = label;
      const icon = toggle.querySelector("i");
      if (icon) {
         icon.classList.toggle("fa-moon", !isDark);
         icon.classList.toggle("fa-sun", isDark);
      }
   });
}

function setTheme(theme) {
   currentTheme = theme === "dark" ? "dark" : "light";
   try {
      localStorage.setItem("mirokitTheme", currentTheme);
   } catch {
      // Theme still applies for the current page when storage is blocked.
   }
   syncThemeControls();
}

function partnerCategoryLabel(category) {
   const key = { public: "partner_public", social: "partner_social", education: "partner_education" }[category];
   return (key && (T[currentLang]?.[key] || T.en?.[key])) || category || "Partners";
}

function renderRemotePartners() {
   if (!partnersRemote || !partnersStatic || !partnerItems.length) return;
   const groups = new Map();
   partnerItems.forEach((item) => {
      if (!groups.has(item.category)) groups.set(item.category, []);
      groups.get(item.category).push(item);
   });
   partnersRemote.innerHTML = [...groups.entries()].map(([category, items]) => `<article class="partner-logo-group"><h3>${escapeHtml(partnerCategoryLabel(category))}</h3><div class="partner-logo-wall">${items.map((item) => {
      const translations = item.translations || {};
      const localized = translations[currentLang] || translations.en || translations.ru || {};
      const name = localized.name || item.id;
      const tile = `<figure class="partner-logo-tile${item.featured ? " partner-logo-tile--wide" : ""}"><img loading="lazy" src="${escapeHtml(partnerVariant(item.image)?.src || item.image || "")}" alt="${escapeHtml(localized.alt || name)}" /><figcaption>${escapeHtml(name)}</figcaption></figure>`;
      return item.website ? `<a class="partner-logo-link" href="${escapeHtml(item.website)}" target="_blank" rel="noopener noreferrer">${tile}</a>` : tile;
   }).join("")}</div></article>`).join("");
   partnersStatic.hidden = true;
   partnersRemote.hidden = false;
}

async function loadRemotePartners() {
   if (!partnersRemote || !partnersStatic) return;
   try {
      const response = await fetch(apiUrl("/v1/partners"), { headers: { Accept: "application/json" }, cache: "default" });
      if (!response.ok) throw new Error(`Partners API returned ${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload.partners)) throw new Error("Partners API returned invalid data");
      partnerItems = payload.partners.filter((item) => item?.image && item?.translations);
      renderRemotePartners();
   } catch (error) {
      console.info("[MIRoKIT] Using bundled partners fallback:", error.message);
   }
}

// Empty translation slots change section positions. Observe only the populated layout.
function observeSections() {
   for (const logo of document.querySelectorAll(".section-logo")) whenNear(logo, loadLogos);
   observeDeferredImages();
   whenNear(document.querySelector("[data-news-rotator]"), () => {
      const styles = document.querySelector('meta[name="news-styles"]');
      if (styles) {
         const link = document.createElement("link");
         link.rel = "stylesheet";
         link.href = styles.content;
         styles.replaceWith(link);
      }
      import("./home-news.js").catch(error => console.warn("News preview unavailable", error));
   }, 80);
   whenNear(document.getElementById("contact"), () => {
      import("./contact-mail.js").catch(error => {
         console.warn("Contact form unavailable", error);
         const fallback = document.getElementById("contactFallback");
         document.querySelectorAll("#contact .form-check-status").forEach(node => {
            node.replaceChildren(fallback.content.cloneNode(true));
         });
      });
   }, 700);
   initDeferredWorldMap();
}
if (window.mirokitLanguageReady) window.mirokitLanguageReady.then(observeSections);
else observeSections();

themeToggles.forEach((toggle) => toggle.addEventListener("click", () => setTheme(currentTheme === "dark" ? "light" : "dark")));
syncThemeControls();

function revealVisibleElements() {
   revealFrame = 0;
   const revealLine = window.innerHeight * 0.82;
   revealElements.forEach((element) => {
      if (element.classList.contains("vis")) return;
      const bounds = element.getBoundingClientRect();
      if (bounds.top <= revealLine && bounds.bottom > 0) element.classList.add("vis");
   });
}

function scheduleReveal() {
   if (!revealFrame) revealFrame = requestAnimationFrame(revealVisibleElements);
}

function registerRevealElements(root) {
   if (!root) return;
   [...root.querySelectorAll(".fu")].forEach((element) => {
      if (!revealElements.includes(element)) revealElements.push(element);
      if (revealObserver) revealObserver.observe(element);
   });
   scheduleReveal();
}

function syncReadingProgress() {
   const scrollableHeight = Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
   const progress = scrollableHeight ? Math.min(Math.max(window.scrollY / scrollableHeight, 0), 1) : 0;
   const percent = Math.round(progress * 100);
   document.documentElement.style.setProperty("--scroll-progress-value", percent);
   document.documentElement.style.setProperty("--scroll-progress", `${percent}%`);
   document.documentElement.style.setProperty("--scroll-progress-offset", 100 - percent);
   document.documentElement.style.setProperty("--scroll-progress-angle", `${percent * 3.6}deg`);
   document.documentElement.style.setProperty("--scroll-glow-opacity", String(0.18 + progress * 0.38));
   if (scrollTopControl) {
      const percentNode = scrollTopControl.querySelector(".scroll-top-percent");
      if (percentNode) percentNode.textContent = `${percent}%`;
      scrollTopControl.classList.toggle("is-visible", window.scrollY > Math.min(180, window.innerHeight * 0.18) || percent > 1);
      scrollTopControl.classList.toggle("is-complete", percent >= 99);
   }
}

const footer = document.getElementById("fixedFooter");
if (footer && "ResizeObserver" in window) {
   new ResizeObserver(() => {
      const height = getComputedStyle(footer).position === "fixed" ? footer.offsetHeight : 0;
      document.documentElement.style.setProperty("--footer-h", height + "px");
      document.documentElement.style.scrollPaddingBottom = height + "px";
   }).observe(footer);
}

// Keep the real header and all controls available throughout the introduction.
async function welcomeVisitor() {
   const logo = document.querySelector(".topbar .logo-placeholder");
   const motion = matchMedia("(prefers-reduced-motion: reduce)");
   const skip = () => {
      const destination = history.state?.destination?.id || location.hash.slice(1);
      return motion.matches || (destination && destination !== "hero");
   };
   if (!logo || !logo.animate || skip()) return;

   const key = "mirokitWelcomed";
   let storage;
   for (const name of ["localStorage", "sessionStorage"]) {
      try {
         if (window[name].getItem(key)) return;
         storage ??= window[name];
      } catch { /* Storage may be disabled. */ }
   }

   const globe = new Image();
   globe.className = "welcome-globe";
   globe.alt = "";
   globe.src = "/public/assets/brand/miroKit_introLoading_logo.svg";
   try {
      await globe.decode();
   } catch { return; }
   if (skip() || window.scrollY > 0) return;

   document.body.append(globe);
   const from = globe.getBoundingClientRect();
   const to = logo.getBoundingClientRect();
   const x = to.left + to.width * 0.18 - (from.left + from.width / 2);
   const y = to.top + to.height / 2 - (from.top + from.height / 2);
   const target = `translate(${x}px, ${y}px) scale(${to.height * 0.7 / from.width})`;
   const animation = globe.animate([
      { opacity: 0, transform: "scale(.6) rotate(-30deg)" },
      { opacity: 1, transform: "scale(1.05) rotate(4deg)", offset: .24 },
      { opacity: 1, transform: "none", offset: .48, easing: "cubic-bezier(.4,0,.2,1)" },
      { opacity: 1, transform: target, offset: .9 },
      { opacity: 0, transform: target },
   ], { duration: 1200, fill: "both" });

   try {
      storage?.setItem(key, "1");
   } catch {
      try { sessionStorage.setItem(key, "1"); } catch { /* No persistent storage. */ }
   }
   try {
      await animation.finished;
   } finally {
      globe.remove();
   }
}
welcomeVisitor().catch(error => console.warn("Welcome animation unavailable", error));

const contactViews = [...document.querySelectorAll("[data-contact-view]")];

function setContactView(viewKey = "main-contact") {
   const selectedKey = contactViews.some((view) => view.dataset.contactView === viewKey) ? viewKey : "main-contact";

   contactViews.forEach((view) => {
      view.hidden = view.dataset.contactView !== selectedKey;
   });
   const activeContactView = contactViews.find((view) => view.dataset.contactView === selectedKey);
   const contactQuicklinks = activeContactView?.querySelector(".contact-quicklinks");
   if (contactQuicklinks && revealObserver) {
      revealObserver.unobserve(contactQuicklinks);
      revealObserver.observe(contactQuicklinks);
   }
   scheduleReveal();
   document.querySelectorAll('[href="#contact"][data-link-key]').forEach((link) => {
      const isCurrent = link.dataset.linkKey === selectedKey;
      link.classList.toggle("is-current", isCurrent);
      if (isCurrent) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
   });

}

setContactView();

const partnersStatic = document.getElementById("partnersStatic");
const partnersRemote = document.getElementById("partnersRemote");
let partnerItems = [];
document.addEventListener("mirokit:languagechange", renderRemotePartners);
whenNear(document.getElementById("partners"), loadRemotePartners);

// Carry the selected language into the standalone media libraries.
function updateMediaPageLinks() {
   document.querySelectorAll("[data-news-index]").forEach(link => {
      link.href = "/news/?lang=" + currentLang;
   });
   document.querySelectorAll('a[href^="/page/onlineProjects/"], a[href^="/page/gallery/"], a[href^="/page/interviews/"]').forEach((link) => {
      const url = new URL(link.href);
      url.searchParams.set("lang", currentLang);
      link.href = url.pathname + url.search;
   });
}
document.addEventListener("mirokit:languagechange", updateMediaPageLinks);
updateMediaPageLinks();

const projectsPanel = document.getElementById("projects");
const projectsViews = [...document.querySelectorAll("[data-projects-view]")];
const projectsCurrentGrid = document.getElementById("projectsCurrentGrid");
const projectsPastGrid = document.getElementById("projectsPastGrid");
const projectsFeatureTitle = document.getElementById("projectsFeatureTitle");
const projectsFeatureDescription = document.getElementById("projectsFeatureDescription");
let remoteProjects = [];

function setProjectsView(viewKey = "current_projects") {
   const selectedKey = projectsViews.some((view) => view.dataset.projectsView === viewKey) ? viewKey : "current_projects";

   projectsViews.forEach((view) => {
      view.hidden = view.dataset.projectsView !== selectedKey;
   });
   scheduleReveal();
   document.querySelectorAll("[data-projects-link]").forEach((link) => {
      const isCurrent = link.dataset.linkKey === selectedKey;
      link.classList.toggle("is-current", isCurrent);
      link.classList.toggle("is-active", isCurrent);
      if (link.getAttribute("role") === "tab") {
         link.setAttribute("aria-selected", String(isCurrent));
         link.removeAttribute("aria-current");
      } else if (isCurrent) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
   });

   document.dispatchEvent(new CustomEvent("mirokit:projectviewchange", { detail: { viewKey: selectedKey } }));
}

setProjectsView();

const projectCategoryLabels = {
   creative: { ru: "Творчество", en: "Creative practice", de: "Kreativität" },
   game: { ru: "Игра и соревнование", en: "Games and competition", de: "Spiel und Wettbewerb" },
   dialogue: { ru: "Диалог и встреча", en: "Dialogue and encounter", de: "Dialog und Begegnung" },
   media: { ru: "Медиа и истории", en: "Media and stories", de: "Medien und Geschichten" },
   network: { ru: "Международная сеть", en: "International network", de: "Internationales Netzwerk" },
   education: { ru: "Образование и методика", en: "Education and method", de: "Bildung und Methodik" },
};
const projectIcons = { creative: "fa-paintbrush", game: "fa-chess-board", dialogue: "fa-people-group", media: "fa-photo-film", network: "fa-globe", education: "fa-book-open-reader" };

function projectText(item, field) {
   const values = item.translations?.[currentLang] || item.translations?.en || item.translations?.ru || {};
   return values[field] || (field === "title" ? item.id : "");
}

function projectCategoryLabel(category) {
   return projectCategoryLabels[category]?.[currentLang] || projectCategoryLabels[category]?.en || category || "MIRoKIT";
}

function projectDateLabel(value) {
   if (!value) return "";
   return new Intl.DateTimeFormat({ ru: "ru-RU", en: "en-GB", de: "de-DE" }[currentLang] || "en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function projectPhaseLabel(phase) {
   return ({ current: { ru: "Сейчас", en: "Current", de: "Aktuell" }, upcoming: { ru: "Скоро", en: "Upcoming", de: "Demnächst" }, past: { ru: "Архив", en: "Archive", de: "Archiv" } }[phase]?.[currentLang] || phase);
}

function projectCardMarkup(item, index) {
   const title = projectText(item, "title");
   const description = projectText(item, "description");
   const alt = projectText(item, "alt");
   const phase = item.phase === "past" ? "past" : item.phase === "upcoming" ? "upcoming" : "current";
   const image = item.image ? `<img loading="lazy" data-src="${escapeHtml(item.image)}" alt="${escapeHtml(alt)}" />` : `<i class="fa-solid ${projectIcons[item.category] || projectIcons.creative}" aria-hidden="true"></i>`;
   const link = item.linkUrl || "#contact";
   const linkAttrs = link.startsWith("/") || link.startsWith("#") ? `data-nav-link${link === "#contact" ? ' data-link-key="main-contact"' : ""}` : 'target="_blank" rel="noopener noreferrer"';
   const dateRange = `${projectDateLabel(item.startDate)}${item.endDate ? ` – ${projectDateLabel(item.endDate)}` : ""}`;
   const cardClass = index === 0 && phase !== "past" ? " project-card--wide" : "";
   return `<article class="project-card project-card--remote${cardClass} fu d${Math.min(index + 1, 4)}"><a class="project-shot ${item.image ? "project-shot--photo" : `project-shot--icon project-shot--${escapeHtml(item.accent || "blue")}`}" href="${escapeHtml(link)}" ${linkAttrs} aria-label="${escapeHtml(title)}">${image}<span class="project-status project-status--${phase}"><i class="fa-solid ${phase === "past" ? "fa-check" : phase === "upcoming" ? "fa-clock" : "fa-satellite-dish"}" aria-hidden="true"></i> ${escapeHtml(projectPhaseLabel(phase))}</span></a><div class="project-body"><span class="project-chip">${escapeHtml(projectCategoryLabel(item.category))}</span><h3>${escapeHtml(title)}</h3>${description ? `<p>${escapeHtml(description)}</p>` : ""}<div class="project-meta"><span>${escapeHtml(dateRange || projectPhaseLabel(phase))}</span><span>MIRoKIT</span></div><div class="project-actions"><a class="mini-btn mini-primary" href="${escapeHtml(link)}" ${linkAttrs}>${escapeHtml(currentLang === "de" ? "Projekt öffnen" : currentLang === "ru" ? "Открыть проект" : "Open project")}</a></div></div></article>`;
}

function renderRemoteProjects() {
   if (!projectsCurrentGrid || !projectsPastGrid) return;
   const current = remoteProjects.filter((item) => item.phase !== "past");
   const past = remoteProjects.filter((item) => item.phase === "past");
   projectsCurrentGrid.innerHTML = current.length ? current.map(projectCardMarkup).join("") : `<p class="projects-empty">${escapeHtml(currentLang === "de" ? "Noch keine aktuellen Projekte veröffentlicht." : currentLang === "ru" ? "Актуальных проектов пока нет." : "No current projects have been published yet.")}</p>`;
   projectsPastGrid.innerHTML = past.length ? past.map(projectCardMarkup).join("") : `<p class="projects-empty">${escapeHtml(currentLang === "de" ? "Noch keine vergangenen Projekte im Archiv." : currentLang === "ru" ? "В архиве пока нет завершённых проектов." : "No past projects are in the archive yet.")}</p>`;
   if (projectsFeatureTitle && current[0]) projectsFeatureTitle.textContent = projectText(current[0], "title");
   if (projectsFeatureDescription && current[0]) projectsFeatureDescription.textContent = projectText(current[0], "description");
   const stats = projectsPanel?.querySelectorAll(".projects-live-stats dt");
   if (stats?.length) {
      stats[0].textContent = String(current.length);
      stats[1].textContent = String(past.length);
      stats[2].textContent = String(remoteProjects.filter((item) => item.featured).length);
   }
   observeDeferredImages(projectsPanel || document);
   registerRevealElements(projectsCurrentGrid);
   registerRevealElements(projectsPastGrid);
}

async function loadRemoteProjects() {
   if (!projectsCurrentGrid || !projectsPastGrid) return;
   try {
      const response = await fetch(apiUrl("/v1/projects"), { headers: { Accept: "application/json" }, cache: "default" });
      if (!response.ok) throw new Error(`Projects API returned ${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload.projects)) throw new Error("Projects API returned invalid data");
      remoteProjects = payload.projects.filter((item) => item?.id && item?.startDate && item?.translations);
      renderRemoteProjects();
   } catch (error) {
      console.info("[MIRoKIT] Using bundled projects fallback:", error.message);
   }
}

document.querySelectorAll("button[data-projects-link]").forEach((button) =>
   button.addEventListener("click", () => window.mirokitNavigate("projects", button.dataset.linkKey, false)),
);

document.addEventListener("mirokit:languagechange", () => {
   if (remoteProjects.length) renderRemoteProjects();
});

whenNear(projectsPanel, loadRemoteProjects);

document.addEventListener("mirokit:navigate", ({ detail: { destination } }) => {
   closeDesktopMenus();
   closeMenu();
   setContactView(destination.contact);
   setProjectsView(destination.projects);
});

if (scrollTopControl) {
   let launchTimer = 0;

   scrollTopControl.addEventListener("click", () => {
      window.clearTimeout(launchTimer);
      scrollTopControl.classList.remove("is-launching");
      void scrollTopControl.offsetWidth;
      scrollTopControl.classList.add("is-launching");

      window.mirokitNavigate("hero");

      launchTimer = window.setTimeout(() => scrollTopControl.classList.remove("is-launching"), 780);
   });
}

let footerFrame;
window.addEventListener("scroll", () => {
   footerFrame ??= requestAnimationFrame(() => {
      footerFrame = null;
      syncReadingProgress();
   });
}, { passive: true });
window.addEventListener("resize", syncReadingProgress, { passive: true });
requestAnimationFrame(syncReadingProgress);

window.addEventListener("keydown", (e) => {
   if (document.querySelector(".news-modal.show")) return;

   if (e.key === "Escape") {
      closeMenu();
      closeModal();
   }
});
function openMenu() {
   mobileMenu.classList.add("show");
   backdrop.classList.add("show");
   burger.setAttribute("aria-expanded", "true");
   mobileMenu.setAttribute("aria-hidden", "false");
   closeBtn.focus();
   document.body.classList.add("menu-open");
}
function closeMenu() {
   if (mobileMenu.contains(document.activeElement)) burger.focus({ preventScroll: true });
   mobileMenu.classList.remove("show");
   backdrop.classList.remove("show");
   burger.setAttribute("aria-expanded", "false");
   mobileMenu.setAttribute("aria-hidden", "true");
   document.body.classList.remove("menu-open");
   document.querySelectorAll(".mobile-sub-toggle").forEach((button) => {
      button.setAttribute("aria-expanded", "false");
      button.classList.remove("is-open");
   });
   document.querySelectorAll(".mobile-sub").forEach((submenu) => {
      submenu.classList.remove("open");
      submenu.setAttribute("aria-hidden", "true");
   });
}
mobileMenu.addEventListener("keydown", (event) => {
   if (event.key !== "Tab") return;
   const controls = [...mobileMenu.querySelectorAll("a[href], button:not(:disabled)")].filter((el) => el.checkVisibility({ visibilityProperty: true }));
   const first = controls[0], last = controls.at(-1);
   if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
   } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
   }
});
burger.addEventListener("click", () => (burger.getAttribute("aria-expanded") === "true" ? closeMenu() : openMenu()));
backdrop.addEventListener("click", closeMenu);
closeBtn.addEventListener("click", closeMenu);
document.querySelectorAll(".mobile-sub-toggle").forEach((btn) =>
   btn.addEventListener("click", () => {
      const submenu = btn.nextElementSibling;
      const isOpen = submenu?.classList.toggle("open") ?? false;
      btn.classList.toggle("is-open", isOpen);
      btn.setAttribute("aria-expanded", String(isOpen));
      submenu?.setAttribute("aria-hidden", String(!isOpen));
   }),
);

const desktopNav = document.querySelector(".desktop-nav");

function closeDesktopMenus() {
   desktopNav?.querySelectorAll(".nav-item.is-open, .submenu-item.is-open").forEach((item) => item.classList.remove("is-open"));
   desktopNav?.querySelectorAll(".submenu-toggle[aria-expanded=\"true\"]").forEach((button) => button.setAttribute("aria-expanded", "false"));
}

desktopNav?.querySelectorAll(".submenu-toggle").forEach((button) => {
   button.addEventListener("click", (event) => {
      event.stopPropagation();
      const item = button.closest(".nav-item, .submenu-item");
      const isOpen = item?.classList.toggle("is-open") ?? false;
      button.setAttribute("aria-expanded", String(isOpen));
      if (isOpen) {
         desktopNav.querySelectorAll(".nav-item.is-open, .submenu-item.is-open").forEach((other) => {
            if (other !== item && !item?.contains(other) && !other.contains(item)) other.classList.remove("is-open");
         });
      }
   });
   button.addEventListener("focus", () => {
      const item = button.closest(".nav-item, .submenu-item");
      item?.classList.add("is-open");
      button.setAttribute("aria-expanded", "true");
   });
});

desktopNav?.addEventListener("pointerleave", closeDesktopMenus);
document.addEventListener("pointerdown", (event) => {
   if (desktopNav && !desktopNav.contains(event.target)) closeDesktopMenus();
});
if ("IntersectionObserver" in window) revealObserver = new IntersectionObserver(
   (es) =>
      es.forEach((e) => {
         if (e.isIntersecting) e.target.classList.add("vis");
      }),
   { rootMargin: "0px 0px -8% 0px", threshold: 0.01 },
);
revealElements.forEach((el) => revealObserver?.observe(el));
window.addEventListener("scroll", scheduleReveal, { passive: true });
scheduleReveal();
function openModal() {
   modal.classList.add("show");
   modal.setAttribute("aria-hidden", "false");
   document.body.classList.add("menu-open");
   modal.querySelector("input")?.focus();
}
function closeModal() {
   modal.classList.remove("show");
   modal.setAttribute("aria-hidden", "true");
   document.body.classList.remove("menu-open");
}
document.querySelectorAll("[data-open-modal]").forEach((b) => b.addEventListener("click", openModal));
document.querySelector(".modal-close").addEventListener("click", closeModal);
modal.addEventListener("click", (e) => {
   if (e.target === modal) closeModal();
});
function showToast(msg) {
   toast.textContent = msg;
   toast.classList.add("show");
   setTimeout(() => toast.classList.remove("show"), 2600);
}
document.getElementById("signupForm").addEventListener("submit", (e) => {
   e.preventDefault();
   const fd = new FormData(e.currentTarget);
   const subject = encodeURIComponent(T[currentLang].mail_subject);
   const body = encodeURIComponent(`${T[currentLang].mail_name}: ${fd.get("name")}\n${T[currentLang].mail_email}: ${fd.get("email")}\n\n${T[currentLang].mail_message}:\n${fd.get("message")}`);
   showToast(T[currentLang].toast_sent);
   closeModal();
   location.href = `mailto:info@mirokit.org?subject=${subject}&body=${body}`;
});

scroller.addEventListener("scroll", () => {
   const max = scroller.scrollHeight - scroller.clientHeight;

   if (progress) {
      progress.style.width = (max ? (scroller.scrollTop / max) * 100 : 0) + "%";
   }
});
