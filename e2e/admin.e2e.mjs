// Admin paneli testi. Önce: .env'de ADMIN_SECRET, npm run db:sifirla (BÜTÜN VERİYİ SİLER, yalnızca test veritabanında) ve npm run dev  →  npm run test:admin
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(DIR, "ekran-goruntuleri");
fs.mkdirSync(SHOTS, { recursive: true });
const B = process.env.BASE_URL ?? "http://localhost:3000";
const env = fs.readFileSync(path.join(DIR, "..", ".env"), "utf8");
const SECRET = process.env.ADMIN_SECRET ?? /ADMIN_SECRET="?([^"\n]+)"?/.exec(env)?.[1];
if (!SECRET) throw new Error(".env içinde ADMIN_SECRET yok");

const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? " — " + detail : ""}`); };
const shot = (page, name, full = true) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full });
const api = async (p, body) => (await fetch(B + p, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined)).json();

// ═══ 1) Erişim koruması ═══
let r = await fetch(B + "/admin/programs", { redirect: "manual" });
check("Oturumsuz /admin/programs → giriş sayfasına yönlendirme", r.status === 307 && r.headers.get("location")?.includes("/admin/login?next=%2Fadmin%2Fprograms"), `${r.status} ${r.headers.get("location")}`);
r = await fetch(B + "/admin/programs", { redirect: "manual", headers: { cookie: "admin_session=9999999999.sahteimza" } });
check("Sahte çerezle erişim engellendi", r.status === 307);
r = await fetch(B + "/admin/programs/new", { redirect: "manual", headers: { cookie: "admin_session=" } });
check("Boş çerezle erişim engellendi", r.status === 307);

const browser = await chromium.launch({ channel: "chrome", headless: process.env.HEADLESS !== "0" });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`${new URL(page.url()).pathname}: ${String(e).slice(0, 60)}`));

await page.goto(B + "/admin/programs");
await page.waitForURL(/\/admin\/login/);
await page.fill("#secret", "yanlis-sifre");
await page.click("button:has-text('Giriş yap')");
check("Yanlış şifre reddedildi", await page.waitForSelector("text=Şifre hatalı.", { timeout: 5000 }).then(() => true).catch(() => false));
await shot(page, "admin-giris", false);
await page.fill("#secret", SECRET);
await page.click("button:has-text('Giriş yap')");
await page.waitForURL(B + "/admin/programs");
await page.waitForSelector("table tbody tr");
check("Doğru şifre → program listesi (192 program)", (await page.locator("table tbody tr").count()) === 192);
const cookie = (await ctx.cookies()).find((c) => c.name === "admin_session");
check("Oturum çerezi httpOnly + SameSite=Strict, şifreyi içermiyor", cookie?.httpOnly && cookie.sameSite === "Strict" && !cookie.value.includes(SECRET));
check("Son başvuru tarihi gün kaymadan gösteriliyor (31 Ekim 2026)", (await page.locator('tr:has(code:text-is("KOSGEB-GDP-IG"))').innerText()).includes("31 Ekim 2026"));
await shot(page, "admin-liste");

const rowLink = (code) => page.locator(`tr:has(code:text-is("${code}")) a`).first();

// ═══ 2) Aktif / pasif ═══
await rowLink("TB-YDF").click();
await page.waitForSelector("h2:text-is('Durum')");
const fuarUrl = page.url();
let captured = null;
page.on("request", (req) => { if (req.method() === "POST" && req.headers()["next-action"] && !captured) captured = { url: req.url(), headers: req.headers(), body: req.postData() }; });
await page.getByRole("button", { name: "Pasif yap" }).click();
await page.waitForSelector("button:has-text('Aktif yap')");
let list = await api("/api/programs?pageSize=200");
check("Pasif yapılan program API listesinden düştü", list.meta.total === 191 && !list.data.some((p) => p.code === "TB-YDF"));
const m = await api("/api/match", { company: { provinceCode: "22", primaryNaceCode: "C.25.62.01" } });
check("Pasif program eşleştirmede değerlendirilmiyor", m.data.summary.evaluated === 191);
r = await fetch(B + "/destekler/ticaret-bakanligi-yurt-disi-fuar-destegi");
check("Pasif programın herkese açık sayfası 404", (await r.text()).includes("Sayfa bulunamadı"));
check("JSON düzenleyicide durum güncel: \"archived\"", (await page.inputValue("#definition")).includes('"status": "archived"'));

// Ele geçirilmiş eylem isteğini çerezsiz tekrar gönder → etkisiz olmalı
if (captured) {
  const h = { ...captured.headers }; delete h.cookie;
  const before = (await api("/api/programs?pageSize=200")).meta.total;
  const rr = await fetch(captured.url, { method: "POST", headers: h, body: captured.body, redirect: "manual" });
  const after = (await api("/api/programs?pageSize=200")).meta.total;
  check("Çerezsiz tekrarlanan sunucu eylemi reddedildi, veri değişmedi", rr.status === 307 && before === after, `HTTP ${rr.status}`);
} else check("Sunucu eylemi isteği yakalandı", false);

// Kaydedilmemiş JSON düzenlemesi varken durum değişirse düzenleme silinmemeli
const userEdit = (await page.inputValue("#definition")).replace('"name": "Ticaret', '"name": "DÜZENLENİYOR Ticaret');
await page.fill("#definition", userEdit);
await page.getByRole("button", { name: "Aktif yap" }).click();
await page.waitForSelector("button:has-text('Pasif yap')");
check("Tekrar aktif yapıldı", (await api("/api/programs?pageSize=200")).meta.total === 192);
const notice = page.getByRole("button", { name: /başka yerden güncellendi/ });
check("Kaydedilmemiş düzenleme korundu + 'güncel hali yükle' uyarısı", (await page.inputValue("#definition")).includes("DÜZENLENİYOR") && await notice.isVisible());
await notice.click();
check("Güncel hali yüklenince durum \"active\"", (await page.inputValue("#definition")).includes('"status": "active"') && !(await page.inputValue("#definition")).includes("DÜZENLENİYOR"));

// ═══ 3) Son başvuru tarihi ═══
await page.goto(B + "/admin/programs");
await rowLink("KOSGEB-GDP-IG").click();
await page.waitForSelector("h2:text-is('Başvuru dönemleri ve son başvuru tarihi')");
const kosgebUrl = page.url();
await page.getByRole("button", { name: "+ Dönem ekle" }).click();
const last = page.locator("form:has(input[name=rowCount]) fieldset").last();
await last.locator("input[name$='.title']").fill("2027 1. dönem");
await last.locator("input[name$='.opensAt']").fill("2027-02-01");
await last.locator("input[name$='.closesAt']").fill("2027-01-15");
await page.getByRole("button", { name: "Dönemleri kaydet" }).click();
check("Son başvuru açılıştan önce → hata", await page.waitForSelector("text=Son başvuru tarihi açılış tarihinden önce olamaz", { timeout: 5000 }).then(() => true).catch(() => false));
check("Hatadan sonra girilen değerler korundu", (await last.locator("input[name$='.title']").inputValue()) === "2027 1. dönem");
await last.locator("input[name$='.closesAt']").fill("2027-02-26");
await page.getByRole("button", { name: "Dönemleri kaydet" }).click();
await page.waitForSelector("text=Başvuru dönemleri kaydedildi (2 dönem).");
const det = await api("/api/programs/kosgeb-girisimci-destek-programi-is-gelistirme");
const newCall = det.data.calls.find((c) => c.title === "2027 1. dönem");
check("Yeni son başvuru tarihi API'de görünüyor", newCall?.closesAt?.startsWith("2027-02-26"), newCall?.closesAt);
check("Kayıttan sonra form güncel değerleri gösteriyor (açılış da gün kaymadan)", (await page.locator("input[name$='.closesAt']").last().inputValue()) === "2027-02-26" && (await page.locator("input[name$='.opensAt']").last().inputValue()) === "2027-02-01");
check("JSON düzenleyiciye yeni dönem yansıdı", (await page.inputValue("#definition")).includes('"closesAt": "2027-02-26"'));

// ═══ 4) JSON kural seti ═══
const original = await page.inputValue("#definition");
const setJson = (t) => page.fill("#definition", t);
const submit = (name) => page.getByRole("button", { name }).click();
const feedback = () => page.locator("#definition-feedback").innerText();

await setJson(original.replace('"code": "KOSGEB-GDP-IG"', '"code": "BASKA-KOD"'));
await submit("Doğrula");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("değiştirilemez"));
check("Program kodu değiştirilemez", true);

await setJson(original.replace('"max": 2250000', '"max": 2250000,,'));
await submit("Doğrula");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("satır"));
check("JSON sözdizimi hatası satır/sütun ile bildirildi", (await feedback()).includes("JSON sözdizimi hatası: satır"), (await feedback()).split("\n")[1]);

// 1. aşama (şema): yanlış değer tipi
await setJson(original.replace('"operator": "nace_prefix_in"', '"operator": "gte"'));
await submit("Doğrula");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("için sayı gerekir"));
check("Şema hatası: operatöre uymayan değer tipi yoluyla bildirildi", (await feedback()).includes('eligibility.items.1.value: "gte" için sayı gerekir'));
// 2. aşama (veritabanı): şemaya uygun ama tanımsız alan + alanın tipine uymayan operatör
await setJson(original.replace('"fact": "extra.founder_share_pct"', '"fact": "extra.olmayan_alan"').replace('"operator": "is_true"', '"operator": "eq", "value": true'));
await submit("Doğrula");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("olmayan_alan"));
const fb = await feedback();
check("Anlam hataları yollarıyla listelendi (tanımsız alan + kalem koşulunda uymayan operatör)", fb.includes("extra.olmayan_alan") && fb.includes('"eq" operatörü "company.woman_founder"'), fb.split("\n").filter((l) => l.startsWith("•")).join(" / "));
await shot(page, "admin-json-hata", false);

const updated = original.replace('"max": 2250000', '"max": 2500000').replace(/"changeNote": "[^"]*"/, '"changeNote": "Test: üst limit 2.500.000 TL"');
await setJson(updated);
await submit("Doğrula");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("Tanım geçerli"));
check("Doğrula: 'yeni versiyon (v2)' önizlemesi, veri değişmedi", (await feedback()).includes("v2") && (await api("/api/programs/kosgeb-girisimci-destek-programi-is-gelistirme")).data.ruleSet.version === 1);
await submit("Kaydet ve yayınla");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("Kaydedildi"));
check("Kaydet: v2 yayınlandı", (await feedback()).includes("v2 yayınlandı"));
await page.reload();
await page.waitForSelector("text=Kural seti versiyonları");
check("Versiyon geçmişi: v2 Yayında, v1 Emekli", await page.locator("li:has(strong:text-is('v2')) >> text=Yayında").isVisible() && await page.locator("li:has(strong:text-is('v1')) >> text=Emekli").isVisible());
check("Düzenleyici mevzuat dayanaklarını koruyor (ref)", (await page.inputValue("#definition")).includes('"ref": "Yönerge m.5/6"'));
const big = await api("/api/match", { company: { provinceCode: "22", primaryNaceCode: "J.62.01.01", foundedAt: "2025-06-01", employeeCount: 6, annualRevenue: 4500000, hasWomanFounder: true, plannedInvestmentAmount: 5000000 }, programIds: [det.data.id] });
check("Eşleştirme yeni kuralı kullanıyor: üst limit 2.500.000 + 250.000", big.data.results[0].estimatedSupport.max === 2750000, String(big.data.results[0].estimatedSupport.max));
await submit("Kaydet ve yayınla");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("değişiklik yoktu"));
check("Değişmeden tekrar kaydet → yeni versiyon açılmadı", (await api("/api/programs/kosgeb-girisimci-destek-programi-is-gelistirme")).data.ruleSet.version === 2);
await shot(page, "admin-program-duzenle");

// ═══ 5) Yeni program ═══
await page.goto(B + "/admin/programs/new");
await page.waitForSelector("#definition");
await submit("Doğrula");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("Tanım geçerli"));
check("Yeni program şablonu doğrudan geçerli", (await feedback()).includes("yeni program"));
const tpl = await page.inputValue("#definition");
await setJson(tpl.replace('"code": "KURUM-PROGRAM"', '"code": "TEST-YENI"').replace('"slug": "kurum-program-adi"', '"slug": "test-yeni-program"').replace('"name": "Program adı"', '"name": "Test Yeni Destek Programı"'));
await submit("Programı oluştur");
await page.waitForURL(/\/admin\/programs\/[0-9a-f-]{36}\?kaydedildi=yeni/);
check("Program oluşturuldu ve düzenleme sayfasına yönlendirildi", await page.waitForSelector("text=Program oluşturuldu.", { timeout: 8000 }).then(() => true).catch(() => false));
check("Yeni program taslak: herkese açık listede yok", !(await api("/api/programs?pageSize=200")).data.some((p) => p.code === "TEST-YENI"));
await page.getByRole("button", { name: "Aktif yap" }).click();
await page.waitForSelector("button:has-text('Pasif yap')");
check("Aktif yapılınca listede ve eşleştirmede", (await api("/api/programs?pageSize=200")).data.some((p) => p.code === "TEST-YENI"));
await page.goto(B + "/admin/programs/new");
await page.waitForSelector("#definition");
await setJson(tpl.replace('"code": "KURUM-PROGRAM"', '"code": "TEST-YENI"'));
await submit("Programı oluştur");
await page.waitForFunction(() => document.querySelector("#definition-feedback")?.textContent?.includes("zaten var"));
check("Aynı kodla ikinci program engellendi", true);

// ═══ 6) Kayıt ve çıkış ═══
await page.goto(kosgebUrl);
await page.waitForSelector("text=Değişiklik kaydı");
const logs = await page.locator("h2:text-is('Değişiklik kaydı') + ul li").allInnerTexts();
check("Değişiklik kaydı tutuldu", logs.some((l) => l.includes("Yeni kural seti yayınlandı")) && logs.some((l) => l.includes("Başvuru dönemleri güncellendi")), `${logs.length} kayıt`);
await page.goto(fuarUrl);
await page.waitForSelector("text=Değişiklik kaydı");
check("Durum değişiklikleri kayıtlı", (await page.locator("text=Durum değiştirildi").count()) === 2);

await page.setViewportSize({ width: 390, height: 844 });
await page.goto(B + "/admin/programs");
await page.waitForSelector("table");
await page.waitForTimeout(400); // görünüm boyutu değişikliğinin yerleşmesini bekle
check("Mobil: tablo kendi içinde kayıyor, sayfa taşmıyor", !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
await page.setViewportSize({ width: 1280, height: 900 });

await page.getByRole("button", { name: "Çıkış yap" }).click();
await page.waitForURL(/\/admin\/login/);
await page.goto(B + "/admin/programs");
check("Çıkıştan sonra panel kapalı", page.url().includes("/admin/login"));
check("Konsol hatası yok", errors.length === 0, errors.slice(0, 2).join(" | "));

await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} admin kontrolü geçti`);
if (passed !== results.length) process.exit(1);
