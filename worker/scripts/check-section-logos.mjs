// Optional Firefox regression check. Install puppeteer-core separately, then set
// MIROKIT_PUPPETEER_MODULE to its entrypoint if it is outside this package.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CSP_REPORT_ONLY } from "../src/security-headers.js";

const require = createRequire(import.meta.url);
const puppeteer = require(process.env.MIROKIT_PUPPETEER_MODULE || "puppeteer-core");
const root = fileURLToPath(new URL("../../site/", import.meta.url));
const output = fileURLToPath(new URL("../.wrangler/section-logos-check/", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon" };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end('{"success":false}');
    return;
  }
  const target = path.resolve(root, `.${url.pathname === "/" ? "/index.html" : url.pathname}`);
  if (!target.startsWith(root)) { res.writeHead(404); res.end(); return; }
  try {
    const data = await readFile(target);
    res.writeHead(200, { "Content-Type": types[path.extname(target)] || "application/octet-stream", "Content-Security-Policy-Report-Only": CSP_REPORT_ONLY });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const sections = ["aboutUs", "historyOfCreation", "team", "world", "partners", "gamePrinciple", "programs", "ageGroups", "projects", "threeBears", "gallery", "main-contact", "extra-contact"];
const expected = {
  de: ["Was ist MIRoKIT", "Geschichte des Spiels", "Unser Team", "MIRoKIT weltweit", "Unsere Partner", "Spielprinzip", "So funktioniert's", "Altersgruppen", "Aktuelle Projekte", "Drei Bären", "Galerie", "Kontaktformular", "Liga-Beitritt"],
  en: ["What is MIRoKIT", "History of the Game", "Our Team", "MIRoKIT Worldwide", "Our Partners", "Game Principle", "How to Participate", "Age Groups", "Current Projects", "Three Bears", "Gallery", "Contact Form", "League Admission"],
  ru: ["Что такое МИРоКИТ", "История игры", "Наша команда", "МИРоКИТ в мире", "Наши партнёры", "Принцип игры", "Как участвовать", "Возрастные группы", "Текущие проекты", "Три медведя", "Галерея", "Контактная форма", "Вступление в Лигу"],
};
const pastLabels = { de: "Vergangene Projekte", en: "Past Projects", ru: "Завершённые проекты" };
let browser;
try {
  browser = await puppeteer.launch({ browser: "firefox", executablePath: process.env.MIROKIT_BROWSER_PATH || "/usr/bin/firefox", headless: true });
  const page = await browser.newPage();
  const errors = [], violations = [], requests = [], expectedNetworkErrors = [];
  const blockedMapUrls = ["https://cdn.jsdelivr.net/npm/d3-geo@3.1.1/+esm", "https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/+esm", "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json"];
  page.on("pageerror", (error) => {
    if (error.message.startsWith("Cross-Origin Request Blocked:") && blockedMapUrls.some((url) => error.message.includes(url))) expectedNetworkErrors.push(error.message);
    else errors.push(error.message);
  });
  await page.exposeFunction("recordCspViolation", (violation) => violations.push(violation));
  await page.evaluateOnNewDocument(() => document.addEventListener("securitypolicyviolation", (event) => window.recordCspViolation({ directive: event.effectiveDirective, blocked: event.blockedURI })));
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    requests.push(request.url());
    if (!request.url().startsWith(`${origin}/`) || /\.(?:mp4|webm|mov)(?:$|\?)/i.test(request.url())) return request.abort();
    return request.continue();
  });
  await mkdir(output, { recursive: true });
  for (const width of [1440, 390]) {
    await page.setViewport({ width, height: 1000 });
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelectorAll(".section-logo > svg").length === 13);
    await page.waitForFunction(() => !document.getElementById("introLoader") || getComputedStyle(document.getElementById("introLoader")).opacity === "0");
    for (const language of ["de", "en", "ru"]) {
      await page.evaluate((lang) => { setLang(lang); document.querySelector('[data-projects-link][data-link-key="current_projects"]').click(); }, language);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const logos = await page.$$eval(".section-logo", (elements) => elements.map((container) => {
        const svg = container.querySelector("svg"), artwork = svg.querySelector("use").getBBox(), rect = svg.getBoundingClientRect();
        return { section: container.closest("[data-contact-view]")?.dataset.contactView || container.closest("section").id, label: svg.querySelector("textPath").textContent, accessibleName: svg.getAttribute("aria-label"), hidden: Boolean(container.closest("[hidden]")), width: rect.width, height: rect.height, artworkWidth: artwork.width, artworkHeight: artwork.height };
      }));
      assert.deepEqual(logos.map((logo) => logo.section), sections);
      assert.deepEqual(logos.map((logo) => logo.label), expected[language]);
      for (const logo of logos) {
        if (!logo.hidden) assert.ok(logo.width > 0 && logo.height > 0 && logo.artworkWidth > 0 && logo.artworkHeight > 0, `visible artwork: ${logo.section}`);
        assert.equal(logo.accessibleName, `MIRoKIT — ${logo.label}`);
      }
      await page.evaluate(() => document.querySelector('.projects-switch-btn[data-link-key="pas_projects"]').click());
      assert.equal(await page.$eval('#projects .section-logo textPath', (element) => element.textContent), pastLabels[language]);
      await page.evaluate(() => document.querySelector('.projects-switch-btn[data-link-key="current_projects"]').click());
      assert.equal(await page.$eval('#projects .section-logo textPath', (element) => element.textContent), expected[language][8]);
      for (const view of ["main-contact", "extra-contact"]) {
        await page.evaluate((key) => document.querySelector(`a[data-nav-link][data-link-key="${key}"]`).click(), view);
        assert.equal(await page.$eval(`[data-contact-view="${view}"] .section-logo svg`, (svg) => {
          const rect = svg.getBoundingClientRect(), artwork = svg.querySelector("use").getBBox();
          return rect.width > 0 && rect.height > 0 && artwork.width > 0 && artwork.height > 0;
        }), true, `${view} logo is visible when selected`);
      }
      console.log(`PASS all 13 logos, labels and project tabs: ${width}px ${language}`);
    }
    // Reinitialization must not duplicate artwork or listeners.
    await page.evaluate(async () => { const module = await import("/source/scripts/section-logos.js"); await module.initializeSectionLogos(); });
    assert.equal(await page.$$eval("#mirokit-section-logo-symbol", (elements) => elements.length), 1);
    assert.equal(await page.$$eval(".section-logo > svg", (elements) => elements.length), 13);
    // Capture every real section header, not just the first viewport.
    for (const section of sections) {
      if (section.endsWith("-contact")) await page.evaluate((key) => document.querySelector(`a[data-nav-link][data-link-key="${key}"]`).click(), section);
      const selector = section.endsWith("-contact") ? `[data-contact-view="${section}"] .section-header` : `#${section} .section-header`;
      const header = await page.$(selector);
      await header.scrollIntoView();
      await header.screenshot({ path: path.join(output, `${width}-${section}.png`) });
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(violations, []);
  assert.equal(requests.some((url) => url.includes("multilingual-logo_without_below_text.svg")), true);
  assert.equal(await page.$("object"), null);
  console.log(`Expected blocked map-network diagnostics: ${expectedNetworkErrors.length}`);
  console.log("PASS 78 localized logo checks, both project tabs, 26 section screenshots, no CSP violations or uncaught errors");
} finally { await browser?.close(); server.close(); }
