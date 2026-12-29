// Sunucusuz site (docs/): npm run site, ardından docs/ klasörünü bir alt adreste sunup SITE_BASE ile çalıştırın
import { chromium } from "playwright-core";
const B = process.env.SITE_BASE ?? "http://localhost:4100/ardes-destek-bulucu/";
let bad = 0, n = 0;
const check = (name, ok, extra = "") => { n++; if (!ok) bad++; console.log(ok ? "✓" : "✗", name, ok ? "" : extra); };
const b = await chromium.launch({ channel: "chrome" });
for (const width of [1280, 390]) {
  const ctx = await b.newContext({ viewport: { width, height: 860 }, locale: "tr-TR" });
  const p = await ctx.newPage();
  const errors = [], outside = [], missing = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => !r.url().startsWith(new URL(B).origin) && !r.url().startsWith("data:") && outside.push(r.url()));
  p.on("response", (r) => r.status() >= 400 && missing.push(r.url()));
  await p.goto(B);
  check(`${width} ana sayfa ve logo`, (await p.locator("main form").count()) === 1 && (await p.locator("footer img").evaluate((i) => i.complete && i.naturalWidth > 0)));
  check(`${width} yazı tipi yerelden`, await p.evaluate(() => document.fonts.ready.then(() => [...document.fonts].some((f) => f.status === "loaded"))));
  await p.locator("label:has-text('Limited')").first().click();
  await p.selectOption("#provinceCode", "22");
  await p.locator("#foundedAt").pressSequentially("10012020");
  await p.locator("#primaryNaceCode").click(); await p.keyboard.type("mobilya"); await p.waitForTimeout(400);
  await p.locator("[role=option]").nth(1).click();
  await p.getByRole("button", { name: "Devam et" }).click();
  await p.fill("#employeeCount", "18"); await p.fill("#annualRevenue", "42000000");
  await p.getByRole("button", { name: "Devam et" }).click();
  await p.fill("#plannedInvestmentAmount", "15000000");
  await p.getByRole("button", { name: /hazırla/ }).click();
  await p.waitForSelector("h1:text-is('Size özel sorular')");
  await p.locator("label:has-text('SGK ve vergi borcu yok')").click();
  await p.getByRole("button", { name: /hazırla/ }).click();
  await p.waitForSelector("h1:has-text('Size uygun')");
  check(`${width} form sonuç veriyor`, (await p.locator("button[aria-haspopup=dialog] h3").count()) > 0);
  await p.goto(`${B}#/destekler`); await p.waitForSelector("#ara");
  await p.fill("#ara", "destek");
  const count = await p.locator("text=/^\\d+ destek$/").innerText();
  await p.evaluate(() => window.scrollTo(0, 500)); await p.waitForTimeout(150);
  await p.locator("main ul strong:visible").nth(2).click();
  await p.waitForSelector("h2#sartlar");
  check(`${width} destek kendi adresinde, sayfa başından`, /#\/destekler\/.+/.test(p.url()) && (await p.evaluate(() => scrollY)) === 0 && (await p.title()).includes(" · ARDES"));
  const url = p.url(), h1 = await p.locator("h1:visible").innerText();
  await p.goBack(); await p.waitForSelector("#ara:visible");
  check(`${width} geri: arama ve yer duruyor`, (await p.locator("text=/^\\d+ destek$/").innerText()) === count && (await p.inputValue("#ara")) === "destek" && (await p.evaluate(() => scrollY)) > 200);
  const q = await ctx.newPage(); await q.goto(url); await q.waitForSelector("h2#sartlar");
  check(`${width} paylaşılan bağlantı doğrudan açılıyor`, (await q.locator("h1:visible").innerText()) === h1); await q.close();
  for (const [path, sel] of [["cagri-takvimi", "#acik"], ["iller", "path[data-il='22']"], ["hazirlik", "h1:visible"], ["kvkk", "h1:visible"]]) {
    await p.goto(`${B}#/${path}`); await p.waitForSelector(sel);
    check(`${width} /${path} açılıyor, taşma yok`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  }
  await p.selectOption("#il", "63").catch(() => {});
  check(`${width} hata, eksik dosya ve dışarıya istek yok`, !errors.length && !outside.length && !missing.length, JSON.stringify({ errors, outside, missing }));
  await ctx.close();
}
await b.close();
console.log(`${n - bad}/${n} sunucusuz site kontrolü geçti`);
process.exit(bad ? 1 : 0);
