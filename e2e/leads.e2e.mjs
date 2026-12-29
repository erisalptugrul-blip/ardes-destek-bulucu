// "Beni arayın" formu + yönetimdeki başvuru ekranı. .env: ADMIN_SECRET ve KVKK_* dolu olmalı.
// Önce: npm run db:sifirla (BÜTÜN VERİYİ SİLER, yalnızca test veritabanında) ve npm run dev → npm run test:leads
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(DIR, "ekran-goruntuleri");
fs.mkdirSync(SHOTS, { recursive: true });
const B = process.env.BASE_URL ?? "http://localhost:3000";
const env = fs.existsSync(path.join(DIR, "../.env")) ? fs.readFileSync(path.join(DIR, "../.env"), "utf8") : "";
const SECRET = process.env.ADMIN_SECRET ?? /ADMIN_SECRET="?([^"\n]+)"?/.exec(env)?.[1];
const browser = await chromium.launch({ channel: "chrome", headless: process.env.HEADLESS !== "0" });
let ok = 0, all = 0;
const check = (name, pass, detail = "") => { all++; if (pass) ok++; console.log(`${pass ? "✓" : "✗"} ${name}${detail ? " — " + detail : ""}`); };
const post = (body) => fetch(B + "/api/leads", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.9" }, body: JSON.stringify(body) });

for (const [tag, viewport] of [["1280", { width: 1280, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(B + "/");
  // Faaliyet alanı: sözcükle arama, klavyeyle seçme
  await page.locator("label:has-text('Limited')").first().click();
  await page.selectOption("#provinceCode", "22");
  await page.fill("#foundedAt", "2020-01-10");
  await page.fill("#primaryNaceCode", "torna");
  await page.waitForSelector("[role=option]");
  check(`${tag} arama: "torna" ilk sırada metal işleme`, (await page.locator("[role=option]").first().getAttribute("data-code")) === "C.25.62");
  check(`${tag} arama: liste ekrana sığıyor`, !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  await page.screenshot({ path: path.join(SHOTS, `faaliyet-arama-${tag}.png`) });
  await page.keyboard.press("Enter");
  check(`${tag} arama: Enter seçti, form gönderilmedi`, (await page.inputValue("#primaryNaceCode")).includes("25.62") && page.url() === B + "/");
  await page.fill("#primaryNaceCode", "qwerty");
  check(`${tag} arama: sonuç yoksa yol gösterir`, await page.locator("text=Sonuç yok").isVisible());
  await page.locator("#foundedAt").focus();
  await page.getByRole("button", { name: "Devam et" }).click();
  check(`${tag} arama: seçim yapılmadan ilerlenmez`, await page.locator("text=listeden seçin").isVisible());
  await page.fill("#primaryNaceCode", "25.62.01");
  await page.locator("#foundedAt").focus();
  await page.getByRole("button", { name: "Devam et" }).click();
  await page.fill("#employeeCount", "18");
  await page.fill("#annualRevenue", "42.000.000");
  await page.getByRole("button", { name: /Devam et/ }).click();
  await page.locator("label:has-text('Yurt dışında fuara katılmak')").click();
  await page.fill("#plannedInvestmentAmount", "15.000.000");
  await page.getByRole("button", { name: /hazırla/ }).click();
  await page.waitForSelector("h1:text-is('Size özel sorular')");
  await page.locator("label:has-text('SGK ve vergi borcu yok')").click();
  await page.getByRole("button", { name: /hazırla/ }).click();
  await page.waitForSelector("#basvuru-formu");
  check(`${tag} sonuç: teşvik belgesi listede`, (await page.locator("main h3").allTextContents()).some((t) => t.includes("Yatırım Teşvik Belgesi")));

  await page.getByRole("button", { name: "Danışman beni arasın" }).click();
  await page.waitForTimeout(700);
  check(`${tag} form: düğme forma götürdü`, await page.locator("#lead-contactName").evaluate((e) => e === document.activeElement && e.getBoundingClientRect().top < innerHeight));
  await page.getByRole("button", { name: "Beni arayın" }).click();
  check(`${tag} form: ad, telefon ve onay uyarısı`, (await page.locator("#basvuru-formu [role=alert]").count()) === 3);
  check(`${tag} form: onay kutusu boş geliyor`, !(await page.locator("#lead-consent").isChecked()));
  await page.fill("#lead-contactName", `Deneme Kişi ${tag}`);
  await page.fill("#lead-phone", "0555 000 11 22");
  await page.fill("#lead-message", "Öğleden sonra arayın");
  await page.check("#lead-consent");
  await page.locator("#basvuru-formu").screenshot({ path: path.join(SHOTS, `basvuru-formu-${tag}.png`) });
  await page.getByRole("button", { name: "Beni arayın" }).click();
  await page.waitForSelector("text=Talebiniz alındı");
  check(`${tag} form: gönderildi, taşma ve hata yok`, errors.length === 0 && !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), errors.join(" | "));
  if (tag === "1280") {
    const pdf = await page.pdf({ path: path.join(SHOTS, "sonuc.pdf"), format: "A4", printBackground: true });
    check("PDF oluştu", pdf.length > 10_000);
  }
  await page.close();
}

const company = { legalForm: "LIMITED", provinceCode: "22" };
const good = { contactName: "Test", phone: "05550001122", consent: true, company };
check("API: onaysız başvuru reddedilir", (await post({ ...good, consent: false })).status === 400);
check("API: hatalı telefon reddedilir", (await post({ ...good, phone: "123" })).status === 400);
check("API: otomatik doldurulan kaydedilmez", (await post({ ...good, website: "http://x" })).status === 200);
const codes = [];
for (let i = 0; i < 6; i++) codes.push((await post(good)).status);
check("API: 5 başvurudan sonra sınır", codes.join() === "201,201,201,201,201,429", codes.join());

const r = await fetch(B + "/admin/basvurular", { redirect: "manual" });
check("Başvurular oturumsuz açılmaz", r.status === 307);
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(B + "/admin/basvurular");
await page.fill("#secret", SECRET);
await page.click("button[type=submit]");
await page.waitForSelector("h2:has-text('Deneme Kişi 1280')");
const card = page.locator("li:has(h2:has-text('Deneme Kişi 1280'))");
const text = await card.innerText();
check("Yönetim: şirket bilgisi, telefon ve mesaj görünüyor", ["Edirne", "18 çalışan", "0555 000 11 22", "Öğleden sonra arayın"].every((t) => text.includes(t)), text.slice(0, 200));
await card.locator("summary", { hasText: "uygun destek" }).click();
check("Yönetim: uygun destekler sunucuda hesaplandı", (await card.locator("details li").count()) > 0);
await page.screenshot({ path: path.join(SHOTS, "basvurular.png") });
await card.locator("select").selectOption("CONTACTED");
await card.locator("input[name=adminNote]").fill("Pazartesi aranacak");
await card.getByRole("button", { name: "Kaydet" }).click();
await card.locator("text=Arandı").first().waitFor();
await page.waitForTimeout(500);
await page.reload();
check("Yönetim: durum ve not kaydedildi", (await card.locator("input[name=adminNote]").inputValue()) === "Pazartesi aranacak" && (await card.locator("select").inputValue()) === "CONTACTED");
await card.locator("summary", { hasText: "Kaydı sil" }).click();
await card.getByRole("button", { name: "Evet, sil" }).click();
await card.waitFor({ state: "detached" });
check("Yönetim: kayıt silindi", true);
await page.goto(B + "/kvkk");
check("KVKK metninde veri sorumlusu yazıyor", (await page.locator("main").innerText()).includes("Veri sorumlusu"));
const sm = await (await fetch(B + "/sitemap.xml")).text();
check("Site haritasında bütün destekler var", (sm.match(/<loc>/g) ?? []).length === 199, String((sm.match(/<loc>/g) ?? []).length));
await browser.close();
console.log(`\n${ok}/${all} başvuru kontrolü geçti`);
process.exit(ok === all ? 0 : 1);
