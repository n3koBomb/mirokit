import { partnerImages } from "./image-variants.js";

let deferredImageObserver = null;

function loadDeferredImage(image) {
   if (!image?.dataset.src) return;
   if (image.dataset.srcset) image.setAttribute("srcset", image.dataset.srcset);
   image.setAttribute("fetchpriority", "low");
   image.setAttribute("src", image.dataset.src);
   delete image.dataset.src;
}

export function escapeHtml(value) {
   const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
   return String(value ?? "").replace(/[&<>"']/g, (character) => entities[character]);
}

export function partnerVariant(source) {
   const match = /^(?:\.\/|\/)?public\/assets\/images\/partners\/([^/]+\.png)$/.exec(source);
   return match && partnerImages[match[1]];
}

export function observeDeferredImages(root = document) {
   if (!deferredImageObserver && "IntersectionObserver" in window) {
      deferredImageObserver = new IntersectionObserver((entries, observer) => {
         for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            loadDeferredImage(entry.target);
         }
      }, { rootMargin: "100px 0px" });
   }
   for (const image of root.querySelectorAll("img[data-src]")) {
      const variant = partnerVariant(image.dataset.src);
      if (variant) {
         image.dataset.src = variant.src;
         image.width = variant.width;
         image.height = variant.height;
      }
      if (deferredImageObserver) deferredImageObserver.observe(image);
      else loadDeferredImage(image);
   }
}

// A deep link, keyboard focus or a near-viewport intersection can arrive first.
export function whenNear(element, start, margin = 180) {
   if (!element) return;
   const controller = new AbortController();
   const { signal } = controller;
   let observer;
   function run() {
      if (signal.aborted) return;
      controller.abort();
      observer?.disconnect();
      start();
   }
   if (!("IntersectionObserver" in window) ||
       (element.id && history.state?.destination?.id === element.id)) return run();
   element.addEventListener("focusin", run, { signal });
   element.addEventListener("pointerdown", run, { signal });
   document.addEventListener("mirokit:navigate", ({ detail }) => {
      if (element.contains(detail.target) || detail.target?.contains(element)) run();
   }, { signal });
   observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) run();
   }, { rootMargin: margin + "px 0px" });
   observer.observe(element);
}
