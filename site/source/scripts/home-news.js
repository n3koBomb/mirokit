import { newsImage, installNewsImageFallback, newsHref, newsIndexHref, publicNews, parseNewsSummary as parseSharedNewsSummary, newsExtraMarkup, installNewsExtras, newsCategoryMarkup } from "./news-presentation.js";
import { apiUrl } from "./service-urls.js";
import { escapeHtml, observeDeferredImages } from "./media.js";

const newsRotator = document.querySelector("[data-news-rotator]");
const newsGridFull = document.querySelector("[data-news-grid]");
const newsFilterBtns = [...document.querySelectorAll(".news-filter-btn")];
const newsEmpty = document.getElementById("newsEmpty");
let activeNewsFilter = "all";
let newsItems = [];
let newsHeroItems = [];
let newsSlideIndex = 0;
let newsRotationTimer = 0;
const NEWS_SLIDE_DURATION = 6500;
const newsReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
let rotationEnabled = !newsReducedMotion?.matches;
let newsRotationElapsed = 0;
let newsRotationStartedAt = 0;
const newsCategoryTranslationKeys = {
   event: "news_category_events",
   interview: "news_category_interview",
   photo: "news_category_photo",
   announce: "news_category_announce",
};

function newsText(item, field) {
   const values = item[field] || {};
   if (field === "categoryLabel" && !item[field]) {
      const key = newsCategoryTranslationKeys[item.category];
      return T[currentLang]?.[key] || T.en?.[key] || item.category || "";
   }
   return values[currentLang] || values.en || values.ru || "";
}

function parseNewsSummary(value) {
   return parseSharedNewsSummary(value);
}

function newsSectionSummaryMarkup(item) {
   const { summary, sectionExtra } = parseNewsSummary(newsText(item, "summary"));
   const extraMarkup = sectionExtra
      ? `<span class="news-full-excerpt-extra">${escapeHtml(sectionExtra)}</span>`
      : "";
   return `<span class="news-full-excerpt-main">${escapeHtml(summary)}</span>${extraMarkup}`;
}

function newsMoreInfoMarkup(item) {
   const link = String(item.linkUrl || "").trim();
   if (!link) return "";

   const label = T[currentLang]?.news_more_info || "More information";
   const isInternal = link.startsWith("/") || link.startsWith("#");
   if (!isInternal && !/^https:\/\//i.test(link)) return "";
   const target = isInternal ? "" : ' target="_blank" rel="noopener noreferrer"';
   return `<a class="news-more-info-link" href="${escapeHtml(link)}"${target}><i class="fa-solid fa-file-lines" aria-hidden="true"></i><span>${escapeHtml(label)}</span></a>`;
}

function formatNewsDate(date) {
   const locale = { ru: "ru-RU", en: "en-GB", de: "de-DE" }[currentLang] || "en-GB";
   return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function isPublishedNews(item) {
   return publicNews([item]).length > 0;
}

function newsFeaturedRank(item) {
   const rank = Number(item.featured);
   return Number.isFinite(rank) && rank > 0 ? rank : Number.POSITIVE_INFINITY;
}

function sortNews(items) {
   return [...items].sort((a, b) => {
      const dateDifference = new Date(`${b.publishedAt}T12:00:00`) - new Date(`${a.publishedAt}T12:00:00`);
      return dateDifference || String(a.id).localeCompare(String(b.id));
   });
}

function getPublishedNews() {
   return sortNews(newsItems.filter(isPublishedNews));
}

function getVisibleNews() {
   return getPublishedNews().filter((item) => activeNewsFilter === "all" || item.category === activeNewsFilter);
}

function getHeroNews() {
   return getPublishedNews().slice(0, 3).sort((a, b) => {
      const aRank = newsFeaturedRank(a);
      const bRank = newsFeaturedRank(b);
      if (aRank !== bRank) return aRank === Number.POSITIVE_INFINITY ? 1 : bRank === Number.POSITIVE_INFINITY ? -1 : aRank - bRank;
      return new Date(`${b.publishedAt}T12:00:00`) - new Date(`${a.publishedAt}T12:00:00`);
   });
}

function stopNewsRotation() {
   if (newsRotationTimer) {
      newsRotationElapsed = Math.min(NEWS_SLIDE_DURATION, newsRotationElapsed + performance.now() - newsRotationStartedAt);
      window.cancelAnimationFrame(newsRotationTimer);
   }
   newsRotationTimer = 0;
   updateNewsProgress(newsRotationElapsed);
}

function updateNewsProgress(elapsed) {
   if (!newsRotator) return;
   newsRotator.querySelectorAll("[data-news-rotate-target]").forEach((button, index) => {
      const progress = index < newsSlideIndex ? 1 : index === newsSlideIndex ? elapsed / NEWS_SLIDE_DURATION : 0;
      button.style.setProperty("--news-progress", String(progress));
   });
}

function setRotationEnabled(enabled) {
   rotationEnabled = enabled;

   scheduleNewsRotation();
}

let inView = !("IntersectionObserver" in window);
if (newsRotator && !inView) {
   new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      scheduleNewsRotation();
   }).observe(newsRotator);
}

function scheduleNewsRotation() {
   stopNewsRotation();
   if (!inView || !newsRotator || newsHeroItems.length < 2 || !rotationEnabled || document.hidden
      || newsRotator.matches(":hover") || newsRotator.querySelector(".news-extra[open]")) return;
   newsRotationStartedAt = performance.now();
   let prefetched = false;
   const tick = (timestamp) => {
      const elapsed = Math.min(NEWS_SLIDE_DURATION, newsRotationElapsed + timestamp - newsRotationStartedAt);
      if (elapsed >= NEWS_SLIDE_DURATION) {
         showNewsSlide(newsSlideIndex + 1);
         return;
      }
      if (!prefetched && elapsed >= NEWS_SLIDE_DURATION - 1500 && !navigator.connection?.saveData) {
         prefetched = true;
         loadSlideImage(newsRotator.querySelector(`[data-news-slide="${(newsSlideIndex + 1) % newsHeroItems.length}"]`));
      }
      updateNewsProgress(elapsed);
      newsRotationTimer = window.requestAnimationFrame(tick);
   };
   newsRotationTimer = window.requestAnimationFrame(tick);
}

function loadSlideImage(slide) {
   const image = slide?.querySelector("img[data-slide-src]");
   if (!image) return;
   image.src = image.dataset.slideSrc;
   delete image.dataset.slideSrc;
}

function showNewsSlide(index, elapsed = 0) {
   stopNewsRotation();
   newsRotationElapsed = elapsed;
   if (!newsRotator || !newsHeroItems.length) return;
   newsSlideIndex = (index + newsHeroItems.length) % newsHeroItems.length;
   newsRotator.querySelectorAll("[data-news-slide]").forEach((slide, slideIndex) => {
      const isActive = slideIndex === newsSlideIndex;
      slide.hidden = !isActive;
      if (isActive) loadSlideImage(slide);
      slide.classList.toggle("is-active", isActive);
      if (!isActive) slide.querySelectorAll(".news-extra[open]").forEach((details) => { details.open = false; });
   });
   newsRotator.querySelectorAll("[data-news-rotate-target]").forEach((dot) => {
      const isActive = Number(dot.dataset.newsRotateTarget) === newsSlideIndex;
      dot.classList.toggle("is-active", isActive);
      dot.setAttribute("aria-current", String(isActive));
   });
   const current = newsRotator.querySelector("[data-news-current]");
   if (current) current.textContent = String(newsSlideIndex + 1).padStart(2, "0");
   updateNewsProgress(newsRotationElapsed);
   scheduleNewsRotation();
}

function newsHeroSlideMarkup(item, index) {
   const title = newsText(item, "title");
   const { summary, sectionExtra } = parseNewsSummary(newsText(item, "summary"));
   const category = newsText(item, "categoryLabel");
   const readableLabel = T[currentLang]?.news_full || "Read in full";
   const storyLabel = T[currentLang]?.home_news_read || "Read the story";

   return `<article class="news-slide" data-news-slide="${index}" aria-labelledby="home-news-slide-${index}" hidden>
            <div class="news-slide-visual">
               <a class="news-slide-media" href="${escapeHtml(newsHref(item, currentLang))}" aria-label="${escapeHtml(`${category} · ${readableLabel}: ${title}`)}">
                  ${newsImage(item, currentLang, false, "", undefined, true)}
               </a>
            </div>
            <div class="news-slide-content"><div class="news-card-meta"><time datetime="${escapeHtml(item.publishedAt)}">${escapeHtml(formatNewsDate(item.publishedAt))}</time>${newsCategoryMarkup(item, currentLang, "news-image-eyebrow")}</div><h3 class="news-title" id="home-news-slide-${index}">${escapeHtml(title)}</h3><p class="news-slide-summary">${escapeHtml(summary)}</p><div class="news-slide-actions"><a class="news-read-link" href="${escapeHtml(newsHref(item, currentLang))}">${escapeHtml(storyLabel)} <i class="fa-solid fa-arrow-right hero-arrow" aria-hidden="true"></i></a>${newsMoreInfoMarkup(item)}</div></div>
            ${newsExtraMarkup(sectionExtra, currentLang)}
         </article>`;
}

function renderHeroNews() {
   if (!newsRotator) return;
   stopNewsRotation();
   const previousId = newsHeroItems[newsSlideIndex]?.id;
   const previousElapsed = newsRotationElapsed;
   const extraWasOpen = Boolean(newsRotator.querySelector("[data-news-slide]:not([hidden]) .news-extra[open]"));
   newsHeroItems = getHeroNews();
   const chooseNewsLabel = T[currentLang]?.choose_news || "Choose a news item";
   const dots = newsHeroItems.map((item, index) => {
      const isActive = index === 0;
      const label = T[currentLang]?.[`show_news_${index + 1}`] || `Show news item ${index + 1}`;
      return `<button class="news-rotator-dot${isActive ? " is-active" : ""}" type="button" data-news-rotate-target="${index}" aria-label="${escapeHtml(`${label}: ${newsText(item, "title")}`)}" aria-current="${String(isActive)}"><span class="news-progress-track" aria-hidden="true"><span class="news-progress-fill"></span></span></button>`;
   }).join("");
   const controls = newsHeroItems.length > 1 ? `<div class="news-rotator-controls" role="group" aria-label="${escapeHtml(chooseNewsLabel)}"><div class="news-rotator-arrows"><button type="button" class="news-rotator-arrow" data-news-step="-1" aria-label="${escapeHtml(T[currentLang]?.news_prev || "Previous news item")}"><span aria-hidden="true"><i class="fas fa-arrow-left"></i></span></button><button type="button" class="news-rotator-arrow" data-news-step="1" aria-label="${escapeHtml(T[currentLang]?.news_next || "Next news item")}"><span aria-hidden="true"><i class="fas fa-arrow-right"></i></span></button></div><div class="news-rotator-dots">${dots}</div><span class="news-rotator-status" aria-live="polite" aria-atomic="true"><span data-news-current>01</span> / ${String(newsHeroItems.length).padStart(2, "0")}</span></div>` : "";
   newsRotator.innerHTML = (newsHeroItems.length ? newsHeroItems.map(newsHeroSlideMarkup).join("") : `<p class="news-slide-summary">${escapeHtml(T[currentLang]?.news_empty || "No news yet.")}</p>`) + controls;
   installNewsImageFallback(newsRotator);
   const restoredIndex = newsHeroItems.findIndex((item) => item.id === previousId);
   if (extraWasOpen && restoredIndex >= 0) {
      const details = newsRotator.querySelector(`[data-news-slide="${restoredIndex}"] .news-extra`);
      if (details) details.open = true;
   }
   showNewsSlide(restoredIndex >= 0 ? restoredIndex : 0, restoredIndex >= 0 ? previousElapsed : 0);
}

function newsCardMarkup(item, index, isHero = false) {
   const title = newsText(item, "title");
   const { summary } = parseNewsSummary(newsText(item, "summary"));
   const cardClass = isHero ? (item.featured === 1 ? "news-card--featured" : "news-card--compact") : "";
   const category = newsText(item, "categoryLabel");
   const position = String(index + 1).padStart(2, "0");
   const readableLabel = T[currentLang]?.news_full || "Read in full";

   if (!isHero) {
      const infoLink = newsMoreInfoMarkup(item);
      return `<div class="news-card-full-wrap${item.featured === 1 ? " featured" : ""}${infoLink ? " has-news-link" : ""}" data-category="${escapeHtml(item.category)}" data-news-id="${escapeHtml(item.id)}">
               <a class="news-card-full" href="${escapeHtml(newsHref(item, currentLang))}" aria-label="${escapeHtml(`${readableLabel}: ${title}`)}">
                  <span class="news-full-img-wrap"><img loading="lazy" data-src="${escapeHtml(item.image)}" alt="${escapeHtml(newsText(item, "alt"))}" />${newsCategoryMarkup(item, currentLang, "category")}</span>
                  <span class="news-full-body"><span class="news-full-date"><i class="fa-regular fa-calendar" aria-hidden="true"></i> ${escapeHtml(formatNewsDate(item.publishedAt))}</span><span class="news-full-title">${escapeHtml(title)}</span><span class="news-full-excerpt">${newsSectionSummaryMarkup(item)}</span><span class="news-full-readmore">${escapeHtml(readableLabel)} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span></span>
               </a>${infoLink}
            </div>`;
   }

   const storyLabel = T[currentLang]?.news_read || "Read the story";
   return `<article class="news-card ${cardClass}" data-news-id="${escapeHtml(item.id)}">
            <a class="news-card-media" href="${escapeHtml(newsHref(item, currentLang))}" aria-label="${escapeHtml(`${readableLabel}: ${title}`)}">
               <img loading="lazy" data-src="${escapeHtml(item.image)}" alt="${escapeHtml(newsText(item, "alt"))}" /><span class="news-card-index">${position}</span>${newsCategoryMarkup(item, currentLang, "category")}<span class="news-card-scan" aria-hidden="true"><i class="fa-solid fa-arrow-up-right-from-square"></i></span>
            </a>
            <div class="news-body"><div class="news-card-meta"><span>${position} / NEWS</span><time datetime="${escapeHtml(item.publishedAt)}">${escapeHtml(formatNewsDate(item.publishedAt))}</time></div><h3 class="news-title">${escapeHtml(title)}</h3><p class="news-slide-summary">${escapeHtml(summary)}</p><div class="news-footer"><span>${escapeHtml(category)}</span><a class="news-read-link" href="${escapeHtml(newsHref(item, currentLang))}">${escapeHtml(storyLabel)} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></div></div>
         </article>`;
}

function renderNewsViews() {
   document.querySelectorAll("[data-news-index]").forEach((link) => { link.href = newsIndexHref(currentLang); });
   renderHeroNews();

   const visibleNews = getVisibleNews();
   const newsForGrid = newsGridFull?.hasAttribute("data-news-preview")
      ? [...new Map([...newsHeroItems, ...visibleNews].map((item) => [item.id, item])).values()].slice(0, 5)
      : visibleNews;
   if (newsGridFull) newsGridFull.innerHTML = newsForGrid.map((item, index) => newsCardMarkup(item, index)).join("");
   if (newsEmpty) newsEmpty.hidden = visibleNews.length > 0;
   observeDeferredImages();
}

newsRotator?.addEventListener("click", (event) => {
   const arrow = event.target instanceof Element ? event.target.closest("[data-news-step]") : null;
   if (arrow && newsRotator.contains(arrow)) {
      showNewsSlide(newsSlideIndex + Number(arrow.dataset.newsStep));
      return;
   }
   const dot = event.target instanceof Element ? event.target.closest("[data-news-rotate-target]") : null;
   if (!dot || !newsRotator.contains(dot)) return;
   showNewsSlide(Number(dot.dataset.newsRotateTarget));
});
newsRotator?.addEventListener("mouseenter", stopNewsRotation);
installNewsExtras(newsRotator);
newsRotator?.addEventListener("toggle", scheduleNewsRotation, true);
newsRotator?.addEventListener("mouseleave", scheduleNewsRotation);
newsRotator?.addEventListener("focusin", (event) => {
   if (event.target.matches(":focus-visible")) setRotationEnabled(false);
});
document.addEventListener("visibilitychange", scheduleNewsRotation);
newsReducedMotion?.addEventListener("change", () => { if (newsReducedMotion.matches) setRotationEnabled(false); });

newsFilterBtns.forEach((button) => button.addEventListener("click", () => {
   activeNewsFilter = button.dataset.filter || "all";
   newsFilterBtns.forEach((filterButton) => {
      const isActive = filterButton === button;
      filterButton.classList.toggle("is-active", isActive);
      filterButton.setAttribute("aria-pressed", String(isActive));
   });
   renderNewsViews();
}));

async function loadRemoteNews() {
   try {
      const response = await fetch(apiUrl("/v1/news"), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error(`News API returned ${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload.news)) throw new Error("News API returned invalid data");
      newsItems = payload.news.filter((item) => item && typeof item.id === "string" && typeof item.publishedAt === "string" && typeof item.image === "string" && item.image.trim() && item.title && item.summary && item.alt && item.content);
   } catch (error) {
      console.info("[MIRoKIT] Using bundled news fallback:", error.message);
      newsItems = (await import("./news-data.js")).MIRoKIT_NEWS;
   }
   renderNewsViews();
   document.addEventListener("mirokit:languagechange", renderNewsViews);
}

await loadRemoteNews();
