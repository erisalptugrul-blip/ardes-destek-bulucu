// node preview/build.mjs          → preview/dist/index.html (tek dosyalık önizleme)
// node preview/build.mjs --site   → docs/ (sunucusuz site: GitHub Pages ya da herhangi bir web alanı)
import { build } from "esbuild";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const SITE = process.argv.includes("--site");
// İsteğe bağlı, depoya girmez: önizlemenin adresi ve ek <head> satırları
const local = { url: "", head: "", ...(fs.existsSync("preview/local.json") ? JSON.parse(fs.readFileSync("preview/local.json", "utf8")) : {}) };
const r = (p) => path.resolve("preview", p);
fs.mkdirSync(r("dist"), { recursive: true });
const js = await build({ entryPoints: [r("main.tsx")], bundle: true, minify: true, write: false, format: "iife", jsx: "automatic", plugins: [{ name: "programs", setup(b) {
    b.onResolve({ filter: /^virtual:programs$/ }, () => ({ path: "p", namespace: "programs" }));
    b.onLoad({ filter: /.*/, namespace: "programs" }, () => { const d = "prisma/data/programs"; return { loader: "json", contents: `[${fs.readdirSync(d).sort().map((f) => fs.readFileSync(`${d}/${f}`, "utf8")).join(",")}]` }; });
  } }], target: "es2022", charset: "utf8",
  define: { STATIC_SITE: String(SITE), PREVIEW_URL: JSON.stringify(local.url), "process.env.NODE_ENV": '"production"' }, alias: { "@": path.resolve("src"), "next/link": r("stubs/link.tsx"), "next/navigation": r("stubs/navigation.ts"), "node:crypto": r("stubs/crypto.ts") } });
execSync(`npx --yes @tailwindcss/cli@4 -i src/app/globals.css -o ${r("dist/app.css")} --minify`, { stdio: "pipe" });
const rawCss = fs.readFileSync(r("dist/app.css"), "utf8").replace(/@font-face\s*\{[^}]*\}/g, "");
fs.rmSync(r("dist/app.css"));
const app = js.outputFiles[0].text;

if (SITE) {
  // SITE_URL paylaşım görseli için tam adrestir; site başka yere taşınırsa değiştirilip yeniden derlenir
  const url = (process.env.SITE_URL || "https://erisalptugrul-blip.github.io/ardes-destek-bulucu").replace(/\/+$/, "");
  const out = path.resolve("docs");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out);
  const face = (file, range) => `@font-face{font-family:"Schibsted Grotesk Variable";font-weight:400 900;font-display:swap;src:url(${file}) format("woff2");unicode-range:${range}}`;
  const fonts = [["latin", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"], ["latin-ext", "U+0100-0130,U+0132-0151,U+0154-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0"]];
  for (const [n] of fonts) fs.copyFileSync(`node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-${n}-wght-normal.woff2`, path.join(out, `font-${n}.woff2`));
  fs.writeFileSync(path.join(out, "app.css"), fonts.map(([n, range]) => face(`font-${n}.woff2`, range)).join("") + rawCss);
  fs.writeFileSync(path.join(out, "app.js"), app.replaceAll('"/satt-logo.webp"', '"satt-logo.webp"'));
  for (const f of ["satt-logo.webp", "og.png"]) fs.copyFileSync(`public/${f}`, path.join(out, f));
  fs.copyFileSync("src/app/icon.svg", path.join(out, "icon.svg"));
  fs.writeFileSync(path.join(out, ".nojekyll"), "");
  const v = Date.now().toString(36); // güncellemede tarayıcı eski dosyayı kullanmasın
  const desc = "Formu doldurun, şirketinize uyan devlet desteklerini, hibeleri ve teşvikleri görün.";
  fs.writeFileSync(path.join(out, "index.html"), `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ARDES Destek Bulucu</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}/">
<meta property="og:type" content="website"><meta property="og:locale" content="tr_TR"><meta property="og:url" content="${url}/">
<meta property="og:title" content="ARDES Destek Bulucu"><meta property="og:description" content="${desc}"><meta property="og:image" content="${url}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="app.css?v=${v}">
</head>
<body><div id="root" class="flex min-h-screen flex-col"></div>
<noscript>Bu sitenin çalışması için tarayıcınızda JavaScript açık olmalı.</noscript>
<script src="app.js?v=${v}"></script></body>
</html>
`);
  console.log("docs/ hazır:", fs.readdirSync(out).join(", "));
  process.exit(0);
}

const css = rawCss; // önizlemede yazı tipi Google Fonts'tan gelir
fs.writeFileSync(r("dist/index.html"), `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>ARDES Destek Bulucu</title>
${local.head}
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400..900&display=swap"><style>${css}</style></head>
<body><div id="root" class="flex min-h-screen flex-col"></div><script>${app.replaceAll("/satt-logo.webp", () => "data:image/webp;base64," + fs.readFileSync("public/satt-logo.webp", "base64")).replace(/<\/script/gi, "<\\/script")}</script></body></html>`);
console.log("ok", fs.statSync(r("dist/index.html")).size);
