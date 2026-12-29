import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Tarayıcı testi — çalıştırmadan önce: npm run db:sifirla (BÜTÜN VERİYİ SİLER, yalnızca test veritabanında)  ve ayrı bir pencerede: npm run dev
// Bilgisayarınızda kurulu Google Chrome kullanılır (Windows / Mac / Linux).
const DIR = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(DIR, "ekran-goruntuleri");
fs.mkdirSync(SHOTS, { recursive: true });
const B = process.env.BASE_URL ?? "http://localhost:3000";
const expected = JSON.parse(fs.readFileSync(path.join(DIR, "expected.json"), "utf8"));
const browser = await chromium.launch({ channel: "chrome", headless: process.env.HEADLESS !== "0" });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? " — " + detail : ""}`); };

// Kayıtlı firmaları yalnızca yönetici görür; önce giriş yapılır
const env = fs.existsSync(path.join(DIR, "../.env")) ? fs.readFileSync(path.join(DIR, "../.env"), "utf8") : "";
const SECRET = process.env.ADMIN_SECRET ?? /ADMIN_SECRET="?([^"\n]+)"?/.exec(env)?.[1];
if (!SECRET) throw new Error(".env içinde ADMIN_SECRET yok");
{
  const r = await fetch(B + "/firmalar", { redirect: "manual" });
  check("Oturumsuz /firmalar → giriş sayfasına yönlendirme", r.status === 307 && r.headers.get("location")?.includes("/admin/login"), String(r.status));
}
await page.goto(B + "/firmalar");
await page.waitForURL(/admin\/login/);
await page.fill("#secret", SECRET);
await page.click("button[type=submit]");
await page.waitForURL(/\/firmalar$/);
check("Giriş sonrası istenen sayfaya dönüldü", true);

const SCEN = {
  s1: { legalName: "Edirne Yazılım A.Ş. Test", taxNumber: "1111111111", legalForm: "LIMITED", provinceCode: "22", primaryNaceCode: "J.62.01", foundedAt: "2025-06-01", employeeCount: "6", annualRevenue: "4.500.000", isExporter: "true", exportRevenue: "900.000", hasWomanFounder: "true", hasYoungFounder: "true", plannedInvestmentAmount: "2.000.000",
        extra: { need_foreign_fair: "true", founder_share_pct: "100", advanced_entrepreneur_training: "true", founder_sole_representative: "true", kosgeb_registered: "true", kosgeb_gdp_used: "false", exporter_association_member: "true" } },
  s2: { legalName: "Urfa Tekstil A.Ş. Test", taxNumber: "2222222222", legalForm: "ANONIM", provinceCode: "63", primaryNaceCode: "C.13.20", foundedAt: "2017-09-15", employeeCount: "120", annualRevenue: "380.000.000", balanceSheetTotal: "290.000.000", isExporter: "true", exportRevenue: "95.000.000", hasWomanFounder: "false", hasYoungFounder: "false", plannedInvestmentAmount: "9.000.000",
        extra: { need_foreign_fair: "true", founder_share_pct: "35", kosgeb_registered: "true", exporter_association_member: "false" } },
  s3: { legalName: "İstanbul Market (Şahıs) Test", legalForm: "SAHIS", provinceCode: "34", primaryNaceCode: "G.47.11", employeeCount: "3", extra: { need_foreign_fair: "true" } },
};
const SELECTS = new Set(["legalForm", "provinceCode", "primaryNaceCode", "isExporter", "hasWomanFounder", "hasYoungFounder"]);

async function fillForm(d) {
  for (const [k, v] of Object.entries(d)) {
    if (k === "extra") continue;
    if (SELECTS.has(k)) await page.selectOption(`#${k}`, v); else await page.fill(`#${k}`, v);
  }
  for (const [k, v] of Object.entries(d.extra ?? {})) {
    const el = page.locator(`[name='extra.${k}']`);
    if ((await el.evaluate((e) => e.tagName)) === "SELECT") await el.selectOption(v); else await el.fill(v);
  }
}
const STATUS = { "Ön değerlendirmede uygun": "ELIGIBLE", "Kısmen uygun": "PARTIAL", "Uygun değil": "NOT_ELIGIBLE" };

async function readResults() {
  const cards = page.locator("main div.rounded-xl:has(h3)");
  const n = await cards.count();
  const out = {};
  for (let i = 0; i < n; i++) {
    const c = cards.nth(i);
    const name = (await c.locator("h3").textContent()).trim();
    const badges = await c.locator("span.rounded-full").allTextContents();
    const status = STATUS[badges.find((b) => STATUS[b])];
    const score = Number(await c.locator("span.tabular-nums").first().textContent());
    const failed = await c.locator("ul.bg-slate-50 > li").count();
    const docsTxt = (await c.locator("dt:has-text('Eksik zorunlu belge') + dd").textContent()).trim();
    out[name] = { status, score, failed, missingMandatoryDocs: docsTxt === "Yok" ? 0 : parseInt(docsTxt) };
  }
  return out;
}

const companyUrls = {};
const firstRun = {};
// ── A) 3 senaryo: oluştur → eşleştir → karşılaştır
for (const [key, data] of Object.entries(SCEN)) {
  await page.goto(B + "/firmalar/yeni");
  await page.waitForSelector("#legalName");
  await fillForm(data);
  await page.click("button[type=submit]:has-text('Firmayı kaydet')");
  await page.waitForURL(/\/firmalar\/[0-9a-f-]{36}$/, { timeout: 15000 });
  companyUrls[key] = page.url();
  const t0 = Date.now();
  await page.getByRole("button", { name: "Eşleştirmeyi çalıştır" }).click();
  await page.waitForURL(/eslesmeler/);
  await page.waitForSelector("text=Eşleştirme sonuçları");
  await page.waitForSelector("main h3");
  firstRun[key] = page.url();
  const dt = Date.now() - t0;
  const ui = await readResults();
  await page.screenshot({ path: path.join(SHOTS, `sonuc-${key}.png`), fullPage: true });
  for (const [prog, exp] of Object.entries(expected[key])) {
    const got = ui[prog];
    const same = got && JSON.stringify(got) === JSON.stringify(exp);
    check(`${key} · ${prog.slice(0, 38)}…`, same, same ? `${exp.status}, skor ${exp.score}` : `beklenen ${JSON.stringify(exp)} / ekranda ${JSON.stringify(got)}`);
  }
  check(`${key} eşleştirme süresi`, dt < 3000, `${dt} ms`);
}

// ── B) Belgeler: s1'de Vergi levhası + işletme beyanı VAR → eksik belge sayısı düşmeli
await page.goto(companyUrls.s1);
await page.selectOption("select[aria-label='Vergi levhası durumu']", "VAR");
await page.selectOption("select[aria-label='KOSGEB işletme beyanı (KOBİ bilgi beyannamesi) durumu']", "VAR");
await page.click("button:has-text('Belgeleri kaydet')");
await page.waitForTimeout(800);
await page.reload();
check("Belge durumu kaydedildi", (await page.inputValue("select[aria-label='Vergi levhası durumu']")) === "VAR");
await page.getByRole("button", { name: "Eşleştirmeyi çalıştır" }).click();
await page.waitForURL((u) => /eslesmeler/.test(u.href) && u.href !== firstRun.s1);
await page.waitForSelector("main h3");
const afterDocs = await readResults();
const kosgebName = Object.keys(expected.s1)[0];
check("Belge eklenince KOSGEB eksik belge 5 → 3", afterDocs[kosgebName].missingMandatoryDocs === 3, `şimdi ${afterDocs[kosgebName].missingMandatoryDocs}`);

// ── C) Profil güncelleme: s3'e eksik bilgileri gir → sonuçlar değişmeli, eski sonuç sayfası değişmemeli
await page.goto(companyUrls.s3 + "/duzenle");
await page.waitForSelector("#foundedAt");
await page.fill("#foundedAt", "2023-02-01");
await page.fill("#annualRevenue", "3.000.000");
await page.fill("#plannedInvestmentAmount", "1.500.000,50");
await page.selectOption("[name='extra.exporter_association_member']", "true");
await page.click("button[type=submit]:has-text('Değişiklikleri kaydet')");
await page.waitForURL(companyUrls.s3);
await page.waitForSelector("text=Firma profili");
const inv = (await page.locator("dt:has-text('Planlanan yatırım') + dd").first().textContent()).trim();
check("Ondalıklı Türkçe tutar kaydı (1.500.000,50)", inv?.replace(/\u00a0/g, " ") === "1.500.000,5 TL", inv);
await page.getByRole("button", { name: "Eşleştirmeyi çalıştır" }).click();
await page.waitForURL((u) => /eslesmeler/.test(u.href) && u.href !== firstRun.s3);
await page.waitForSelector("main h3");
const s3b = await readResults();
const kos = s3b[kosgebName];
check("s3 KOSGEB: bilgi girilince 'bilgi eksik' sayısı azaldı", kos.failed < expected.s3[kosgebName].failed, `${expected.s3[kosgebName].failed} → ${kos.failed}`);
await page.goto(firstRun.s3);
await page.waitForSelector("main h3");
const s3old = await readResults();
check("Eski eşleştirme sonucu değişmeden saklanıyor (snapshot)", Object.entries(expected.s3).every(([k, v]) => JSON.stringify(s3old[k]) === JSON.stringify(v)));
await page.goto(companyUrls.s3);
await page.waitForSelector("text=Eşleştirme geçmişi");
check("Eşleştirme geçmişinde 2 kayıt", (await page.locator("text=uygun").filter({ hasText: /^\d+ uygun$/ }).count()) === 2);

// ── D) Form doğrulama
await page.goto(B + "/firmalar/yeni");
await page.waitForSelector("#legalName");
await page.fill("#legalName", "X");
await page.fill("#taxNumber", "12ab");
await page.fill("#employeeCount", "-5");
await page.selectOption("#isExporter", "false");
await page.fill("#exportRevenue", "100");
await page.fill("[name='extra.founder_share_pct']", "150");
await page.evaluate(() => document.querySelectorAll("[required],[min]").forEach((e) => { e.removeAttribute("required"); e.removeAttribute("min"); }));
await page.click("button[type=submit]:has-text('kaydet')");
await page.waitForSelector("form [role=alert]");
// Hata mesajlarının tamamı çizilene kadar bekle (zamanlamaya bağlı kırılganlığı önler)
await page.waitForFunction(() => document.querySelectorAll("main p.text-rose-700").length >= 5, null, { timeout: 5000 }).catch(() => {});
const errs = await page.locator("main p.text-rose-700").allTextContents();
check("Hatalı form: 5 alan hatası gösterildi", errs.length === 5, errs.join(" | "));
check("Hatalı formda girilen değerler korundu", (await page.inputValue("#taxNumber")) === "12ab");
// Mükerrer VKN
await page.fill("#legalName", "Mükerrer Firma");
await page.fill("#taxNumber", "1111111111");
await page.fill("#employeeCount", "5");
await page.fill("#exportRevenue", "");
await page.fill("[name='extra.founder_share_pct']", "");
await page.click("button[type=submit]:has-text('kaydet')");
await page.waitForSelector("text=Bu vergi numarasıyla kayıtlı bir firma zaten var");
check("Mükerrer vergi numarası engellendi", true);

// ── E) Güvenlik: HTML/script içeren unvan kaçışlanmalı
await page.fill("#taxNumber", "");
await page.fill("#legalName", "<img src=x onerror=alert(1)> Test");
let dialog = false; page.on("dialog", async (d) => { dialog = true; await d.dismiss(); });
await page.click("button[type=submit]:has-text('kaydet')");
await page.waitForURL(/\/firmalar\/[0-9a-f-]{36}$/);
await page.waitForTimeout(500);
check("Script içeren unvan çalıştırılmadı (XSS)", !dialog && (await page.locator("h1:visible").textContent()).includes("<img"));

// ── F) 404 ve yetki
for (const [label, url] of [
  ["Olmayan firma", "/firmalar/00000000-0000-0000-0000-000000000000"],
  ["Başka firmanın eşleştirmesi", companyUrls.s2.replace(B, "") + "/eslesmeler/" + firstRun.s1.split("/").pop()],
  ["Olmayan program", "/destekler/yok-boyle-program"],
]) {
  await page.goto(B + url);
  check(`404: ${label}`, await page.waitForSelector("text=Sayfa bulunamadı", { timeout: 8000 }).then(() => true).catch(() => false));
}

// ── G) Program sayfaları
for (const slug of ["kosgeb-girisimci-destek-programi-is-gelistirme", "yatirim-tesvik-belgesi-9903", "ticaret-bakanligi-yurt-disi-fuar-destegi"]) {
  await page.goto(B + "/destekler/" + slug);
  const ok = await page.waitForSelector("h2#sartlar", { timeout: 8000 }).then(() => true).catch(() => false);
  const src = await page.locator("h2#kaynaklar").isVisible().catch(() => false);
  check(`Program sayfası: ${slug}`, ok && src);
}

// ── H) Mobil
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(firstRun.s1);
await page.waitForSelector("main h3");
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
check("Mobilde yatay taşma yok (sonuç sayfası)", !overflow);
await page.screenshot({ path: path.join(SHOTS, "mobil.png"), fullPage: false });
await page.goto(B + "/firmalar/yeni");
await page.waitForSelector("#legalName");
check("Mobilde yatay taşma yok (form)", !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));

check("Tarayıcı konsolunda hata yok", errors.length === 0, errors.slice(0, 3).join(" | "));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} kontrol geçti — ekran görüntüleri: ${SHOTS}`);
await browser.close();
if (results.some((r) => !r.ok)) process.exit(1);
