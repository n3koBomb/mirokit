// Real Firefox, isolated profile, static build and deliberately unavailable APIs.
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2",
  ".avif": "image/avif", ".webp": "image/webp", ".png": "image/png" };
const server = createServer((request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  const file = path === "/" ? "/index.html" : path;
  try {
    const data = readFileSync("build/site" + file);
    response.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" }).end(data);
  } catch { response.writeHead(404).end(); }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const profile = mkdtempSync(join(tmpdir(), "mirokit-"));
// Make the animation checks independent of the host desktop preference.
writeFileSync(join(profile, "user.js"), 'user_pref("ui.prefersReducedMotion", 0);');
const browser = spawn(process.env.FIREFOX || "firefox", ["--headless", "--no-remote",
  "--profile", profile, "--remote-debugging-port", "0", "about:blank"]);
const timeout = setTimeout(() => browser.kill(), 30000);
try {
  const endpoint = await new Promise((resolve, reject) => {
    browser.on("error", reject);
    browser.on("exit", () => reject(Error("Firefox exited before startup")));
    browser.stderr.on("data", data => {
      const match = String(data).match(/WebDriver BiDi listening on (ws:\/\/[^\s]+)/);
      if (match) resolve(match[1]);
    });
  });
  const socket = new WebSocket(endpoint + "/session");
  await once(socket, "open");
  let id = 0;
  async function send(method, params = {}) {
    socket.send(JSON.stringify({ id: ++id, method, params }));
    while (true) {
      const [event] = await once(socket, "message", { signal: AbortSignal.timeout(8000) });
      const reply = JSON.parse(event.data);
      if (reply.id !== id) continue;
      assert(!reply.error, reply.message);
      return reply.result;
    }
  }
  await send("session.new", { capabilities: {} });
  await send("network.setCacheBehavior", { cacheBehavior: "bypass" });
  const { context } = await send("browsingContext.create", { type: "tab" });
  async function evaluate(expression) {
    const result = await send("script.evaluate", { expression, target: { context }, awaitPromise: true });
    assert.equal(result.type, "success", result.exceptionDetails?.text);
    return result.result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 80; i++) {
      if (await evaluate(expression)) return;
      await delay(50);
    }
    assert.fail(expression);
  }
  const welcomed = 'localStorage.getItem("mirokitWelcomed")';
  const introRequests = 'performance.getEntriesByType("resource").filter(e=>e.name.endsWith("/miroKit_introLoading_logo.svg")).length';
  for (const [width, height, lang] of [[1440, 900, "de"], [390, 844, "en"], [320, 760, "ru"]]) {
    await send("browsingContext.setViewport", { context, viewport: { width, height } });
    await send("browsingContext.navigate", { context, url: url + "/?lang=" + lang, wait: "complete" });
    if (width === 1440) {
      await until('document.querySelector(".welcome-globe")?.getAnimations().length === 1');
      assert(await evaluate('getComputedStyle(document.querySelector(".welcome-globe")).pointerEvents === "none"'));
      assert.equal(await evaluate(introRequests), 1);
    }
    await evaluate("window.mirokitLanguageReady");
    await evaluate("document.fonts.ready.then(() => true)");
    await delay(300);
    assert.equal(await evaluate(welcomed), "1");
    if (width !== 1440) assert.equal(await evaluate(introRequests), 0);
    assert.equal(await evaluate("document.documentElement.lang"), lang);
    assert.equal(await evaluate("document.documentElement.scrollWidth"), width);
    assert(await evaluate('document.title.length > 0 && document.querySelector("h1").textContent.trim().length > 0'));
    assert(await evaluate('document.querySelector("[data-key=consent_required] a")?.pathname === "/page/privacyPolicy/"'));
    assert(await evaluate('document.querySelector("[data-key=intro_scroll]").firstChild.nodeType === Node.TEXT_NODE'));
    assert(await evaluate('document.querySelector(".hero-image-frame img").naturalWidth > 0'));
    assert(await evaluate('!document.querySelector("#introLoader")'));
    await evaluate('document.querySelector(".theme-toggle").click()');
    assert(await evaluate('document.body.classList.contains("theme-dark")'));
    await evaluate('document.querySelector(".theme-toggle").click()');
    const resources = JSON.parse(await evaluate('JSON.stringify(performance.getEntriesByType("resource").map(e=>[e.name,e.encodedBodySize]))'));
    assert.equal(resources.filter(([path]) => path.endsWith(".css")).length, 2);
    assert.equal(resources.filter(([path]) => path.endsWith(".json")).length, 1);
    assert(!resources.some(([path]) => /\/api\/|partner-|home-news-|contact-mail-|\.googleapis\./.test(path)));
    const bytes = resources.reduce((sum, [, size]) => sum + size, 0);
    console.log(width, lang, resources.length, "resources,", bytes, "bytes excluding HTML");
    assert(bytes < 1000000);
    if (width === 1440) {
      await until('!document.querySelector(".welcome-globe")');
      await send("browsingContext.reload", { context, wait: "complete" });
      assert.equal(await evaluate(introRequests), 0);
      assert.equal(await evaluate(welcomed), "1");
    }
    await evaluate('document.querySelector(".landing-deck").scrollIntoView({behavior:"instant"})');
    await until('document.querySelector(".news-slide:not([hidden]) img")?.naturalWidth > 0');
    assert.equal(await evaluate('[...document.querySelectorAll(".news-slide")].filter(s=>s.offsetHeight).length'), 1);
    assert.equal(await evaluate('document.querySelectorAll(".news-slide img[src]").length'), 1);
    await evaluate('document.querySelector("[data-news-step=\'1\']").click()');
    await until('document.querySelector("[data-news-slide=\'1\']:not([hidden]) img")?.naturalWidth > 0');
    await evaluate('document.querySelector(".partner-showcase").scrollIntoView({behavior:"instant"})');
    await until('[...document.querySelectorAll(".partner-showcase img")].every(i=>i.naturalWidth && i.src.endsWith(".webp"))');
    await evaluate('chooseLanguage("de")');
    assert.equal(await evaluate("document.documentElement.lang"), "de");
  }
  await evaluate('localStorage.removeItem("mirokitWelcomed")');
  await send("browsingContext.navigate", { context, url: url + "/?lang=en#projects", wait: "complete" });
  await until('performance.getEntriesByType("resource").some(e=>e.name.endsWith("/api/v1/projects"))');
  assert.equal(await evaluate("history.state.destination.id"), "projects");
  await until('Math.abs(document.querySelector("#projects").getBoundingClientRect().top) < 120');
  assert.equal(await evaluate(introRequests), 0);
  assert.equal(await evaluate(welcomed), undefined);
  await send("browsingContext.navigate", { context, url: url + "/?lang=de#hero", wait: "complete" });
  await until('localStorage.getItem("mirokitWelcomed") === "1"');
  assert.equal(await evaluate(introRequests), 1);
  socket.close();
} finally {
  clearTimeout(timeout);
  if (browser.pid && browser.exitCode === null && !browser.signalCode) {
    browser.kill();
    await once(browser, "exit");
  }
  server.close();
  rmSync(profile, { recursive: true, force: true });
}
