import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

const script = readFileSync(new URL("../../site/source/scripts/navigation.js", import.meta.url), "utf8");

function page(hash = "") {
  const location = new URL("https://example.org/?lang=de" + hash);
  const window = new EventTarget();
  const document = new EventTarget();
  const target = { matches: () => false, focus: vi.fn(), scrollIntoView: vi.fn() };
  document.getElementById = (id) => id ? target : null;
  const history = {
    state: { existing: true },
    replaceState(state, _, url) {
      this.state = state;
      if (url) location.href = new URL(url, location);
    },
  };
  history.pushState = vi.fn(history.replaceState);
  const sessionStorage = { getItem: () => null, removeItem() {} };
  runInNewContext(script, { window, document, location, history, sessionStorage, URL, CustomEvent, matchMedia: () => ({ matches: true }) });
  document.dispatchEvent(new Event("DOMContentLoaded"));
  return { window, history, location, target, document };
}

it("consumes old section links without creating a history step or losing query parameters", () => {
  const { history, location, target } = page("#historyOfCreation");
  expect(location.href).toBe("https://example.org/?lang=de");
  expect(history.state).toEqual({ existing: true, destination: { id: "historyOfCreation" } });
  expect(history.pushState).not.toHaveBeenCalled();
  expect(target.scrollIntoView).toHaveBeenCalledOnce();
});

it("keeps distinct views in history and restores them without overriding native scroll restoration", () => {
  const { window, history, location, document, target } = page();
  const show = vi.fn();
  document.addEventListener("mirokit:navigate", (event) => show(event.detail.destination));
  window.mirokitNavigate("contact", "extra-contact");
  const previous = history.state;
  window.mirokitNavigate("contact", "main-contact");
  window.mirokitNavigate("contact", "main-contact");
  history.state = previous;
  window.dispatchEvent(new Event("popstate"));
  expect(show).toHaveBeenLastCalledWith({ id: "contact", contact: "extra-contact" });
  expect(history.pushState).toHaveBeenCalledTimes(2);
  expect(target.scrollIntoView).toHaveBeenCalledTimes(3);
  expect(location.href).toBe("https://example.org/?lang=de");
});
