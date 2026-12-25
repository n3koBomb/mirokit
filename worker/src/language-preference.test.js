import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const script = readFileSync(new URL("../../site/source/scripts/language.js", import.meta.url), "utf8");

function page({ saved, search = "", hostname = "localhost", blocked = false } = {}) {
  const location = new URL("https://" + hostname + "/page/gallery/" + search + "#photos");
  const document = {
    documentElement: {},
    querySelectorAll: () => [],
    dispatchEvent() {},
  };
  const localStorage = {
    getItem: () => {
      if (blocked) throw Error("Storage blocked");
      return saved;
    },
    setItem: (key, value) => {
      if (blocked) throw Error("Storage blocked");
      if (key === "mirokitLang") saved = value;
    },
  };
  const history = { replaceState: (_, __, url) => { location.href = url.href; } };
  const context = {
    document, location, window: { location, navigator: { language: "de" } },
    localStorage, history, URL, URLSearchParams, CustomEvent,
  };
  runInNewContext(script, context);
  return { root: document.documentElement, location, choose: context.chooseLanguage, saved: () => saved };
}

describe("MIRoKIT language selection", () => {
  it("uses a manual selection after reload even on a different default locale", () => {
    const first = page({ hostname: "mirokit.ru" });
    expect(first.root.lang).toBe("ru");
    first.choose("en");
    expect(page({ hostname: "mirokit.ru", saved: first.saved() }).root.lang).toBe("en");
  });

  it("honours a shared link without replacing the preference and updates it on manual selection", () => {
    const view = page({ saved: "de", search: "?folder=summer&lang=ru" });
    expect(view.root.lang).toBe("ru");
    expect(view.saved()).toBe("de");
    view.choose("en");
    expect(view.location.search).toBe("?folder=summer&lang=en");
    expect(view.location.hash).toBe("#photos");
    expect(view.saved()).toBe("en");
  });

  it("ignores unsupported values and lets the visitor switch with blocked storage", () => {
    expect(page({ saved: "fr", search: "?lang=other" }).root.lang).toBe("de");
    const view = page({ blocked: true });
    view.choose("ru");
    expect(view.root.lang).toBe("ru");
  });
});
