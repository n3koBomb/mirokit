// Keep real links for new tabs and browsers without JavaScript. For ordinary
// clicks, the destination belongs to the history entry, not the address bar.
(() => {
  const transferKey = "mirokit:destination";
  const current = () => history.state?.destination || {};

  function readFragment(hash) {
    try { return decodeURIComponent(hash.slice(1)); }
    catch { return ""; }
  }

  // Lazy images above a landing-page panel may resize during smooth scrolling.
  // Correct that shift only if the browser reached the original destination.
  let alignPanel;
  function show(destination, scroll, restoreFocus = false) {
    if (alignPanel) window.removeEventListener("scrollend", alignPanel);
    const target = document.getElementById(destination.id || "");
    document.dispatchEvent(new CustomEvent("mirokit:navigate", { detail: { destination, target } }));
    if (!target || (!scroll && !restoreFocus)) return;
    if (target.matches("details")) target.open = true;
    if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) {
      target.tabIndex = -1;
      target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
    }
    target.focus({ preventScroll: true });
    if (!scroll) return;
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!instant && target.matches(".site-main > .panel")) {
      const expected = window.scrollY + target.getBoundingClientRect().top;
      alignPanel = () => {
        if (Math.abs(window.scrollY - expected) < 2 && Math.abs(target.getBoundingClientRect().top) > 2) {
          target.scrollIntoView({ behavior: "instant" });
        }
      };
      window.addEventListener("scrollend", alignPanel, { once: true });
    }
    target.scrollIntoView({ behavior: instant ? "instant" : "smooth" });
  }

  function navigate(id, view, scroll = true) {
    const previous = current();
    const destination = { ...previous, id };
    if (view && (id === "projects" || id === "contact")) destination[id] = view;
    if (previous.id !== id || previous[id] !== destination[id]) {
      history.pushState({ ...history.state, destination }, "", location.pathname + location.search);
    }
    show(destination, scroll);
  }

  window.mirokitNavigate = navigate;

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    if (!link.hash) return;
    const url = new URL(link.href);
    const id = readFragment(url.hash);
    if (!id || url.origin !== location.origin) return;
    url.hash = "";
    if (url.pathname !== location.pathname || url.search !== location.search) {
      if (url.pathname !== "/" && url.pathname !== "/page/contactPersons/") return;
      // Hand off one jump to the next document in this tab only.
      try {
        sessionStorage.setItem(transferKey, JSON.stringify({ href: url.href, id }));
      } catch { return; }
      event.preventDefault();
      location.assign(url.href);
      return;
    }
    if (!document.getElementById(id)) return;
    event.preventDefault();
    navigate(id, link.dataset.linkKey);
  });

  function consumeFragment() {
    const id = readFragment(location.hash);
    if (!id || !document.getElementById(id)) return false;
    history.replaceState({ ...history.state, destination: { id } }, "", location.pathname + location.search);
    return true;
  }

  let jump = consumeFragment();
  try {
    const pending = JSON.parse(sessionStorage.getItem(transferKey));
    sessionStorage.removeItem(transferKey);
    if (!jump && pending?.href === location.href && document.getElementById(pending.id)) {
      history.replaceState({ ...history.state, destination: { id: pending.id } }, "");
      jump = true;
    }
  } catch { /* Native fragment links also work without storage. */ }

  document.addEventListener("DOMContentLoaded", () => {
    if (window.mirokitLanguageReady) window.mirokitLanguageReady.then(() => show(current(), jump));
    else show(current(), jump);
  });
  // Restore panels synchronously before the browser restores the saved scroll position.
  window.addEventListener("popstate", () => {
    const incoming = consumeFragment();
    show(current(), incoming, true);
  });
})();
