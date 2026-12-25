import { createHash } from "node:crypto";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, statSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { runInNewContext } from "node:vm";
import { gzipSync } from "node:zlib";
import { build, transformSync } from "esbuild";
import { transform } from "lightningcss";
import subsetFont from "subset-font";

const site = "../site";
mkdirSync("build", { recursive: true });
const output = mkdtempSync("build/stage-");
process.once("exit", () => rmSync(output, { recursive: true, force: true }));
const dist = output + "/dist";
const read = path => readFileSync(path, "utf8");
const script = name => read(site + "/source/scripts/" + name + ".js");
const gzip = value => gzipSync(value).length;
function publish(name, type, data) {
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 16);
  const url = `/dist/${name}-${hash}.${type}`;
  writeFileSync(output + url, data);
  return url;
}

cpSync(site, output, { recursive: true });
mkdirSync(dist, { recursive: true });
let html = read(site + "/index.html");

// Keep one editable translation source for the synchronous subpages and the homepage.
const [data, runtime] = script("language").split("// Homepage runtime");
if (!runtime) throw Error("Missing homepage translation runtime");
const dictionaries = runInNewContext(data + "\nT", {}, { timeout: 1000 });
const locales = {};
for (const lang of ["de", "en", "ru"]) {
  const dictionary = dictionaries[lang];
  if (!dictionary.hero_h1 || !dictionary.home_news_title) throw Error("Incomplete locale " + lang);
  locales[lang] = publish(lang, "json", JSON.stringify(dictionary));
}
const bootstrap = `window.mirokitLocales = ${JSON.stringify(locales)}; const T = {};\n${runtime}\n${script("navigation")}`;
const core = transformSync(bootstrap, { minify: true }).code;
const coreURL = publish("core", "js", core);
html = html.replace(/\s*<script src="\/?source\/scripts\/(navigation|language)\.js"><\/script>/g, "")
  .replace("<!-- PRECONNECT -->", `<script defer src="${coreURL}"></script>`);

const result = await build({
  entryPoints: { home: site + "/source/scripts/main.js" },
  format: "esm", bundle: true, splitting: true, minify: true, metafile: true,
  target: "es2022", outdir: dist, entryNames: "[name]-[hash]", chunkNames: "[name]-[hash]",
});
const home = Object.keys(result.metafile.outputs).find(file => result.metafile.outputs[file].entryPoint === site + "/source/scripts/main.js");
html = html.replace("source/scripts/main.js", "/dist/" + basename(home));

// Retain the upstream unicode ranges, including Latin Extended and Cyrillic.
let fonts = "";
for (const family of ["montserrat", "rubik", "caveat"]) {
  const dir = "node_modules/@fontsource-variable/" + family;
  copyFileSync(dir + "/LICENSE", output + "/" + family + "-LICENSE.txt");
  for (const face of read(dir + "/index.css").match(/@font-face\s*\{[^}]+\}/g)) {
    const file = face.match(/url\(\.\/files\/([^)]+)\)/)[1];
    if (!/-(latin|cyrillic)(-ext)?-wght/.test(file)) continue;
    const url = publish(file.split("-wght")[0], "woff2", readFileSync(dir + "/files/" + file));
    fonts += face.replace(" Variable'", "'").replace("./files/" + file, url);
  }
}

// Include names found in translated markup and dynamic templates as well as HTML.
const fa = "node_modules/@fortawesome/fontawesome-free";
copyFileSync(fa + "/LICENSE.txt", output + "/fontawesome-LICENSE.txt");
const used = new Set((html + readdirSync(site + "/source/scripts").filter(n => n.endsWith(".js"))
  .map(n => read(site + "/source/scripts/" + n)).join("\n")).match(/fa-[a-z0-9-]+/g));
const icons = read(fa + "/css/fontawesome.css");
fonts += icons.slice(0, icons.indexOf(".fa-1x"));
const points = new Set();
for (const [, name, code] of (icons + read(fa + "/css/brands.css")).matchAll(/\.(fa-[\w-]+)::?before\s*\{\s*content: "\\([\da-f]+)"/g)) {
  if (!used.has(name)) continue;
  points.add(String.fromCodePoint(parseInt(code, 16)));
  fonts += `.${name}::before{content:"\\${code}"}`;
}
for (const [style, short, weight] of [["solid", "fas", 900], ["regular", "far", 400], ["brands", "fab", 400]]) {
  const family = style === "brands" ? "Brands" : "Free";
  const original = readFileSync(fa + "/webfonts/fa-" + style + "-" + weight + ".ttf");
  const subset = await subsetFont(original, [...points].join(""), { targetFormat: "woff2" });
  const url = publish("icons-" + style, "woff2", subset);
  fonts += `@font-face{font-family:"Font Awesome 6 ${family}";font-weight:${weight};font-display:block;src:url(${url}) format("woff2")}
    .${short},.fa-${style}{font-weight:${weight}}`;
}
html = html.replace(/^.*(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com).*\n/gm, "");

// Maintain cascade order. Only the news module's styles can wait for its import.
const sheets = [...html.matchAll(/<link rel="stylesheet" href="\.\/source\/style\/([\w-]+)\.css" \/>/g)];
const css = sheets.map(([, name]) => read(site + "/source/style/" + name + ".css"));
const split = sheets.findIndex(([, name]) => name === "landing-hero");
const news = sheets.findIndex(([, name]) => name === "news-extra");
if (split < 1 || news < split || sheets[news + 1][1] !== "news-shared") throw Error("Check stylesheet order");
function stylesheet(name, source) {
  const { code } = transform({ filename: name + ".css", code: Buffer.from(source), minify: true });
  return publish(name, "css", code);
}
const base = stylesheet("core", fonts + ".translating [data-key]{visibility:hidden}" + css.slice(0, split).join("\n"));
const page = stylesheet("home", css.slice(split, news).join("\n") + css.slice(news + 2).join("\n"));
const extra = stylesheet("news", css.slice(news, news + 2).join("\n"));
for (const [tag] of sheets) html = html.replace(tag, "");
html = html.replace("</head>", `<link rel="stylesheet" href="${base}" />
      <link rel="stylesheet" href="${page}" />
      <meta name="news-styles" content="${extra}" />
   </head>`);
writeFileSync(output + "/index.html", html);

const initial = new Set();
function visit(file) {
  if (initial.has(file)) return;
  initial.add(file);
  for (const dep of result.metafile.outputs[file].imports) if (dep.kind === "import-statement") visit(dep.path);
}
visit(home);
const jsBytes = gzip(core) + [...initial].reduce((sum, file) => sum + gzip(read(file)), 0)
  + Math.max(...Object.values(locales).map(url => gzip(read(output + url))));
const cssBytes = gzip(read(output + base)) + gzip(read(output + page));
console.log("Initial gzip bytes (JS including largest locale, CSS including fonts CSS)", jsBytes, cssBytes);
for (const file of readdirSync(site + "/public/assets/optimized")) {
  const size = statSync(site + "/public/assets/optimized/" + file).size;
  if (/^(hero-|brand|touch|partner-)/.test(file) && size > 200000) throw Error(file + " exceeds the image budget");
}
if (jsBytes > 75000 || cssBytes > 50000) throw Error("Initial bundle budget exceeded");

// Publish a complete snapshot even when a dev watcher and CI are building together.
const previous = output + "-previous";
try { renameSync("build/site", previous); }
catch (error) { if (error.code !== "ENOENT") throw error; }
renameSync(output, "build/site");
rmSync(previous, { recursive: true, force: true });
