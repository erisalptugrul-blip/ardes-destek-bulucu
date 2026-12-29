// Sihirbaz + sonuç paneli tarayıcı testi.  Önce: npm run db:sifirla (BÜTÜN VERİYİ SİLER, yalnızca test veritabanında)  ve  npm run dev   →   npm run test:wizard
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(DIR, "ekran-goruntuleri");
fs.mkdirSync(SHOTS, { recursive: true });
const B = process.env.BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome", headless: process.env.HEADLESS !== "0" });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? " — " + detail : ""}`); };
const shot = (page, name, full = false) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full });

async function newPage(viewport) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && page.errors.push(m.text()));
  return page;
}
const next = (page) => page.getByRole("button", { name: /Devam et|Bana özel destekleri hazırla/ }).click();
const radio = (page, group, label) => page.locator(`fieldset:has(legend:text-is("${group}")) label:has-text("${label}")`).first().click();
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
const cards = (page) => page.locator("button[aria-haspopup=dialog] h3").allTextContents();
const step1 = async (page, { form, province, nace, founded }) => {
  await page.waitForSelector("#provinceCode");
  await page.locator(`label:has-text('${form}')`).first().click();
  await page.selectOption("#provinceCode", province);
  // Vergi levhasındaki 6 haneli kod yazılır, tek sonuç kalınca alan terk edilince seçilir
  await page.fill("#primaryNaceCode", nace.slice(2));
  await page.locator("#primaryNaceCode").blur();
  await page.fill("#foundedAt", founded);
  await next(page);
};
const step2 = async (page, emp, rev) => { await page.fill("#employeeCount", emp); await page.fill("#annualRevenue", rev); await next(page); };

// ═══ ANA SAYFA ═══
let page = await newPage({ width: 1280, height: 860 });
await page.goto(B + "/");
await page.waitForSelector("h1:has-text('Şirketinize uygun devlet desteklerini öğrenin')");
await page.waitForSelector("#provinceCode");
check("Ana sayfada yalnızca slogan ve form var", (await page.locator("main form").count()) === 1 && (await page.locator("main h2, main nav, main a").count()) === 0 && !(await page.locator("header .header-cta").isVisible()));
check("Form ekranın içinde: gönder düğmesi kaydırmadan görünüyor", await page.getByRole("button", { name: "Devam et" }).evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight));
const home = await page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll("select,script,style").forEach((x) => x.remove()); return c.textContent; }); // NACE listesindeki "reklam ajansları" sayılmasın
check("AR Danışmanlık yönlendirmesi ve iş ortaklığı bilgisi var", home.includes("iş ortağımız AR Danışmanlık"));
check("'Reklam' ve 'kendiniz başvurabilirsiniz' yok; geliştiren SATT logosu yükleniyor", !/reklam|kendiniz|SATT YAZILIM/i.test(home) && home.includes("Geliştiren") && await page.locator("footer img[alt=SATT]").evaluate(async (e) => { e.scrollIntoView(); await e.decode(); scrollTo(0, 0); return e.naturalWidth > 0; }));
check("'Destek bul' ifadesi kalmadı", !(await page.locator("body").innerText()).includes("Destek bul"));
await shot(page, "ana-sayfa", true);

// ═══ MASAÜSTÜ FORM ═══
const count = async (p = page) => { await p.waitForTimeout(700); return Number(await p.locator("[data-count]:visible").first().getAttribute("data-count")); };
check("Sayaç 192 ile başlıyor", (await count()) === 192);
await next(page);
check("Ana sayfa formu: 4 zorunlu alan uyarısı", (await page.locator("form [role=alert]").count()) === 4);
await step1(page, { form: "Limited", province: "22", nace: "J.62.01.01", founded: "2025-06-01" });
await page.waitForSelector("h1:text-is('Büyüklük ve ciro')");
check("Ana sayfadan 2. adıma geçildi, adres /eslestir", page.url().endsWith("/eslestir"));
await page.goto(B + "/");
await page.waitForSelector("#provinceCode");
const afterBasics = await count();
check("Ana sayfaya dönünce yanıtlar duruyor, sayaç düşmüş", (await page.inputValue("#provinceCode")) === "22" && afterBasics > 0 && afterBasics < 192, `${afterBasics}`);
await shot(page, "ana-sayfa-dolu");
await next(page);
await page.getByRole("button", { name: /Geri/ }).click();
await page.waitForSelector("h1:text-is('Şirketiniz')");
check("Form açıldı: Adım 1 / 4", await page.locator("text=Adım 1 / 4").isVisible() && await page.locator("ol[aria-label='İlerleme'] li").count() === 4);
await page.fill("#legalName", "Edirne Yazılım Ltd. Şti.");
await next(page);
await page.waitForSelector("h1:text-is('Büyüklük ve ciro')");
await next(page);
check("Adım 2: çalışan sayısı ve ciro zorunlu", await page.locator("#employeeCount-error").isVisible() && await page.locator("#annualRevenue-error").isVisible());
await page.waitForTimeout(200);
await page.fill("#annualRevenue", "abc");
await next(page);
check("Harf girilen tutar reddedildi", (await page.locator("#annualRevenue-error").textContent())?.includes("yalnızca rakam"));
await page.waitForTimeout(200); // hatalı alana odak geçişi bitsin
await step2(page, "6", "4.500.000");
await page.waitForSelector("h1:text-is('Planlarınız')");
check("Adım 3: önce sık yapılan planlar görünür", (await page.locator("form input[type=checkbox]").count()) === 13);
while (await page.getByRole("button", { name: /seçenek daha$/ }).count()) await page.getByRole("button", { name: /seçenek daha$/ }).first().click();
check("Adım 3: açılınca 26 plan seçeneği", (await page.locator("form input[type=checkbox]").count()) === 26);
await page.check("[id='extra.need_rd_project']");
await page.check("[id='extra.need_foreign_trademark']");
await page.fill("#plannedInvestmentAmount", "2.000.000");
await radio(page, "Kadın girişimci", "Evet");
const withTwoPlans = await count();
await page.check("[id='extra.need_consulting']");
const withThree = await count();
check("Plan işaretlenince sayaç artıyor", withThree > withTwoPlans, `${withTwoPlans} → ${withThree}`);
await page.uncheck("[id='extra.need_consulting']");
await page.evaluate(() => scrollTo(0, 500)); await page.waitForTimeout(700);
check("Sayaç kaydırınca üstte kalıyor", (await page.locator("[data-count]:visible").first().boundingBox()).y < 90);
await shot(page, "form-planlar");
await next(page);

await page.waitForSelector("h1:text-is('Size özel sorular')");
const qs = await page.locator("form label:has([id^='extra.']), form label[for^='extra.']").allTextContents();
check("Adım 4: yalnızca ilgili sorular soruldu", qs.some((q) => q.includes("tescilli markası")) && qs.some((q) => q.includes("SGK ve vergi borcu")) && !qs.some((q) => /Teknogirişim|dijital|Ar-Ge harcaması/.test(q)), `${qs.length} soru`);
await page.fill("[id='extra.founder_share_pct']", "150");
await next(page);
check("%150 pay reddedildi", (await page.locator("[id='extra.founder_share_pct-error']").textContent())?.includes("0 ile 100"));
await page.fill("[id='extra.founder_share_pct']", "100");
for (const q of ["advanced_entrepreneur_training", "founder_sole_representative", "kosgeb_registered", "no_public_debt"]) await page.check(`[id='extra.${q}']`); // işletme kredisi ve marka boş bırakılır
await shot(page, "form-size-ozel", true);
await page.route("**/api/match", async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.continue(); });
await next(page);
await page.waitForSelector("[aria-busy=true]");
check("Yükleniyor ekranı gösterildi", true);
await page.waitForSelector("h1:has-text('Size uygun')");
await page.unrouteAll({ behavior: "ignoreErrors" });

// ═══ SONUÇLAR ═══
const list = await cards(page);
check("Yalnızca uygun destekler: GDP, 1501, 1507, SGK indirimi, asgari ücret", list.length === 5 && ["Girişimci", "1501", "1507", "Prim İndirimi", "Asgari Ücret"].every((k) => list.some((n) => n.includes(k))), list.join(" | "));
check("Türk markası olmadığı için marka desteği gizli", !(await page.locator("main").innerText()).includes("Marka Tescil"));
check("Açık ve dönemi beklenen destekler ayrı", (await page.locator("section[aria-labelledby=simdi] h3").count()) === 2 && (await page.locator("section[aria-labelledby=sonra] h3").count()) === 3);
check("Sayfada 'uygun değil' ya da 'eksik şart' yok", !/uygun değil|eksik şart|uygun olmadığınız/i.test(await page.locator("main").innerText()));
check("Kartta % uyum skoru", await page.locator("[role=img][aria-label^='Uyum skoru yüzde']").first().isVisible());
await shot(page, "sonuclar-masaustu", true);
await page.locator("button[aria-haspopup=dialog]:has-text('1507')").click();
const dialog = page.locator("dialog[open]");
await dialog.waitFor();
check("Detay: ne alırsınız, danışmanlık ve belgeler", await dialog.locator("text=Ne alırsınız?").isVisible() && await dialog.locator("text=Bu başvuruyu uzmana hazırlatın").count() === 1 && await dialog.locator("section[aria-labelledby=belgeler] li").count() === 3);
await page.waitForTimeout(300);
await shot(page, "detay-masaustu");
await page.keyboard.press("Escape");
await page.waitForTimeout(150);
check("Esc ile kapandı", !(await page.locator("dialog[open]").count()));
await page.reload();
await page.waitForSelector("h1:has-text('Size uygun')");
check("Sayfa yenilenince sonuçlar korunuyor", true);
await page.getByRole("button", { name: "Bilgilerimi düzenle" }).click();
await page.waitForSelector("h1:text-is('Şirketiniz')");
check("Düzenlemede değerler korunmuş", (await page.inputValue("#legalName")) === "Edirne Yazılım Ltd. Şti.");
check("Masaüstü: konsol hatası yok", page.errors.length === 0, page.errors.slice(0, 2).join(" | "));

// ═══ DURUMLAR ═══
{
  const p = await newPage({ width: 1280, height: 860 });
  await p.goto(B + "/eslestir");
  await step1(p, { form: "Şahıs", province: "34", nace: "G.47.11.02", founded: "2010-01-01" });
  await step2(p, "3", "2.000.000");
  await next(p);
  await p.waitForSelector("h1:text-is('Size özel sorular')");
  await next(p); // yanıtsız bırak
  await p.waitForSelector("h1:has-text('Şu an size tam uyan')");
  check("Boş durum: hiçbir destek gösterilmedi, eksik bilgi adıyla söylendi", (await cards(p)).length === 0 && await p.getByText(/SGK ve vergi borcu yok/).first().isVisible());
  await shot(p, "durum-bos");
  await p.locator("section[aria-label='Eksik bilgiler'] li", { hasText: "SGK ve vergi borcu yok" }).getByRole("button", { name: "Evet" }).click();
  await p.waitForSelector("h1:has-text('Size uygun')");
  check("Eksik bilgi sonuç sayfasında yanıtlanınca liste yerinde genişliyor", (await cards(p)).length > 0 && !(await p.locator("section[aria-label='Eksik bilgiler'] li", { hasText: "SGK ve vergi borcu yok" }).count()));
  await p.getByRole("button", { name: "Bilgilerimi düzenle" }).click();
  await next(p); await next(p);
  await p.route("**/api/match", (route) => route.fulfill({ status: 503, json: { error: { code: "SERVICE_UNAVAILABLE", message: "Veritabanına şu an ulaşılamıyor.", requestId: "abc-123" } } }));
  await next(p);
  check("Hata durumu (503)", await p.waitForSelector("text=Listeniz şu an hazırlanamadı", { timeout: 8000 }).then(() => true).catch(() => false));
  await p.getByRole("button", { name: "Forma dön" }).click();
  await p.unrouteAll({ behavior: "ignoreErrors" });
  await p.route("**/api/match", (route) => route.fulfill({ status: 400, json: { error: { code: "VALIDATION_ERROR", message: "x", requestId: "r", details: [{ path: "company.employeeCount", message: "Sunucu: çalışan sayısı uyumsuz" }] } } }));
  await next(p);
  await p.waitForSelector("h1:text-is('Büyüklük ve ciro')");
  check("Sunucu alan hatası ilgili adımda gösterildi", (await p.locator("#employeeCount-error").textContent()) === "Sunucu: çalışan sayısı uyumsuz");
  await p.context().close();
}

// ═══ MOBİL: dokuma atölyesi ═══
page = await newPage({ width: 390, height: 844 });
await page.goto(B + "/");
await page.waitForSelector("h1:visible");
check("Mobil ana sayfa: taşma yok", !(await overflow(page)));
await page.waitForSelector("#provinceCode");
await page.locator("label:has-text('Anonim')").first().click(); await page.selectOption("#provinceCode", "63"); await page.waitForTimeout(800);
await page.evaluate(() => scrollTo(0, 600)); check("Mobil ana sayfa: sayaç kaydırınca üstte kalıyor", (await count()) < 192 && (await page.locator("[data-count]:visible").first().boundingBox()).y < 90);
await shot(page, "ana-sayfa-mobil-kaydirilmis"); await page.evaluate(() => scrollTo(0, 0));
await shot(page, "ana-sayfa-mobil");
await page.evaluate(() => sessionStorage.clear());
await page.goto(B + "/eslestir");
await step1(page, { form: "Anonim", province: "63", nace: "C.13.20.13", founded: "2017-09-15" });
check("Mobil form: taşma yok", !(await overflow(page)));
await step2(page, "120", "380.000.000");
await page.fill("#plannedInvestmentAmount", "9.000.000");
await page.check("[id='extra.need_foreign_fair']");
await shot(page, "form-planlar-mobil");
await next(page);
await page.check("[id='extra.no_public_debt']");
await next(page);
await page.waitForSelector("h1:has-text('Size uygun 4 destek var')");
const m = await cards(page);
check("Dokuma atölyesi: 4 destek", m.length === 4 && ["Asgari Ücret", "Yatırım Teşvik", "Fuar", "Prim İndirimi"].every((k) => m.some((n) => n.includes(k))), m.join(" | "));
check("Mobil sonuçlar: taşma yok", !(await overflow(page)));
await shot(page, "sonuclar-mobil", true);
await page.locator("button[aria-haspopup=dialog]").first().click();
await page.locator("dialog[open]").waitFor();
await page.waitForTimeout(300);
const box = await page.locator(".drawer-panel").boundingBox();
check("Mobil detay alttan açılıyor", box && Math.round(box.y + box.height) === 844 && box.width === 390);
await shot(page, "detay-mobil");
check("Mobil: konsol hatası yok", page.errors.length === 0, page.errors.slice(0, 2).join(" | "));


// ═══ TAKVİM, LİSTE, İLLER, REHBER ═══
for (const [w, h] of [[1280, 860], [390, 844]]) {
  const p = await newPage({ width: w, height: h });
  const tag = w === 1280 ? "masaüstü" : "mobil";
  await p.goto(B + "/cagri-takvimi");
  await p.waitForSelector("section[aria-labelledby=acik] li");
  const acik = await p.locator("section[aria-labelledby=acik] li").allInnerTexts();
  check(`${tag} takvim: 1832 4 Ocak 2027 grubunda`, acik.some((t) => /^4\s+Ocak 2027/.test(t) && t.includes("1832")), `${acik.length} açık`);
  check(`${tag} takvim: IPARD yaklaşan (12 Ocak - 12 Şubat)`, (await p.locator("section[aria-labelledby=yaklasan] li:has-text('IPARD')").first().innerText()).includes("12 Ocak ile 12 Şubat 2027 arası"));
  const cal = await p.locator("section[aria-labelledby=acik] li:has-text('1832') a:text-is('Takvimime ekle')").first().getAttribute("href");
  check(`${tag} takvim: takvime ekle doğru günü veriyor`, cal.includes("20270104%2F20270105"), cal.slice(60, 200));
  const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Bütün tarihleri takvimime indir" }).click()]);
  const ics = (await import("node:fs")).readFileSync(await dl.path(), "utf8");
  check(`${tag} takvim: indirilen dosya geçerli`, ics.startsWith("BEGIN:VCALENDAR\r\n") && (ics.match(/BEGIN:VEVENT/g) ?? []).length > 10 && ics.includes("DTSTART;VALUE=DATE:20270104") && ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
  check(`${tag} takvim: taşma yok`, !(await overflow(p)));
  await shot(p, `takvim-${w}`, true);
  await p.goto(B + "/destekler");
  await p.waitForSelector("#ara");
  await p.fill("#ara", "FUAR");
  check(`${tag} liste: arama`, (await p.locator("ul a strong").allTextContents()).join().includes("Fuar") && await p.locator("text=/^2 destek$/").isVisible());
  await p.fill("#ara", ""); await p.selectOption("#kurum", "TÜBİTAK"); await p.getByRole("button", { name: "Şimdi açık" }).click();
  check(`${tag} liste: kurum + durum filtresi`, await p.locator("text=/^5 destek$/").isVisible());
  check(`${tag} liste: filtre adres satırında`, /kurum=T.*durum=now/.test(p.url()), p.url());
  await p.reload(); await p.waitForSelector("#ara");
  check(`${tag} liste: yenileyince filtre duruyor`, await p.locator("text=/^5 destek$/").isVisible());
  await p.selectOption("#kurum", ""); await p.getByRole("button", { name: "Hepsi" }).click();
  const rows = p.locator("ul > li:has(a[href^='/destekler/']):visible");
  check(`${tag} liste: 30'ar gösteriyor`, (await rows.count()) === 30);
  await p.getByRole("button", { name: "30 destek daha göster" }).click();
  check(`${tag} liste: devamı açılıyor`, (await rows.count()) === 60);
  await p.selectOption("#sirala", "tarih");
  check(`${tag} liste: tarihe göre sıralama`, (await rows.first().innerText()).includes("31 Aralık"));
  await p.selectOption("#sirala", "tutar");
  await rows.first().getByRole("button", { name: /kaydet$/ }).click();
  const savedName = await rows.first().locator("strong").innerText();
  await p.getByRole("button", { name: "Kaydettiklerim (1)" }).click();
  check(`${tag} liste: kaydedilen destek ayrı görünüyor`, (await rows.count()) === 1 && (await rows.first().innerText()).includes(savedName));
  await rows.first().locator("a").click();
  await p.waitForSelector("h2#sartlar");
  check(`${tag} detay: kayıtlı, paylaşım ve benzer destekler var`, await p.getByRole("button", { name: "Kaydedildi" }).isVisible() && await p.getByRole("link", { name: /WhatsApp'ta paylaş/ }).isVisible() && (await p.locator("section[aria-labelledby=benzer] li").count()) > 0);
  check(`${tag} detay: faaliyet kodu adıyla, taşma yok`, !(await overflow(p)));
  await p.goBack(); await p.waitForSelector("#ara");
  check(`${tag} liste: geri dönünce filtre duruyor`, (await rows.count()) === 1);
  await p.getByRole("button", { name: "Hepsi" }).click();
  await shot(p, `liste-${w}`);
  check(`${tag} liste: taşma yok`, !(await overflow(p)));
  await p.goto(B + "/iller");
  await p.waitForSelector("h2:text-is('Edirne')");
  if (w === 1280) await p.locator("path[data-il='63']").click(); else await p.selectOption("#il", "63");
  await p.waitForSelector("text=12 yıl");
  check(`${tag} iller: Şanlıurfa 6. bölge, 12 yıl, Karacadağ`, await p.locator("text=6. teşvik bölgesi").isVisible() && await p.locator("text=Karacadağ Kalkınma Ajansı").isVisible());
  await shot(p, `iller-${w}`, true);
  check(`${tag} iller: taşma yok`, !(await overflow(p)));
  await p.goto(B + "/hazirlik");
  await p.waitForSelector("ol h2");
  check(`${tag} rehber: 8 adım, taşma yok`, (await p.locator("ol h2").count()) === 8 && !(await overflow(p)));
  await shot(p, `rehber-${w}`, true);
  check(`${tag} yeni sayfalar: konsol hatası yok`, p.errors.length === 0, p.errors.slice(0, 2).join(" | "));
  await p.context().close();
}

// ═══ TARİH ALANI ═══
{
  const p = await newPage({ width: 390, height: 844 });
  await p.goto(B + "/");
  await p.locator("#foundedAt").pressSequentially("15032021");
  check("Tarih: rakamlar yazılınca noktalar kendiliğinden geliyor", (await p.inputValue("#foundedAt")) === "15.03.2021");
  await p.fill("#foundedAt", ""); await p.locator("#foundedAt").pressSequentially("31022021");
  await p.getByRole("button", { name: "Devam et" }).click();
  check("Tarih: takvimde olmayan gün reddediliyor", (await p.locator("#foundedAt-error").innerText()).includes("gün.ay.yıl"));
  await p.context().close();
}

// ═══ ÜST MENÜ: logoyla aynı satırda, en sağda ═══
for (const w of [1280, 700, 390]) {
  const p = await newPage({ width: w, height: 800 });
  await p.goto(B + "/");
  const menu = w > 640 ? p.locator("nav[aria-label='Ana menü']") : p.locator("summary:has-text('Menü')");
  const [m, l] = [await menu.boundingBox(), await p.locator("header a").first().boundingBox()];
  check(`${w}px: menü logoyla aynı satırda ve en sağda`, Math.abs(m.y + m.height / 2 - l.y - l.height / 2) < 6 && w - m.x - m.width <= 32 && !(await overflow(p)));
  if (w === 390) {
    await menu.click();
    await shot(p, "menu-mobil");
    await p.locator("nav[aria-label='Telefon menüsü'] a:text-is('Çağrı takvimi')").click();
    await p.waitForURL("**/cagri-takvimi");
    check("Telefon menüsü sayfayı açıp kapanıyor", !(await p.locator("details[open]").count()));
  }
  await shot(p, `menu-${w}`);
  await p.context().close();
}

// ═══ KREDİLER: hibelerden ayrı, geri ödeneceği yazılı ═══
for (const [w, h] of [[1280, 860], [390, 844]]) {
  const p = await newPage({ width: w, height: h });
  const tag = w === 1280 ? "masaüstü" : "mobil";
  await p.goto(B + "/eslestir");
  await step1(p, { form: "Limited", province: "16", nace: "C.29.32.01", founded: "2012-01-01" });
  await step2(p, "60", "200.000.000");
  await p.check("[id='extra.need_investment_loan']");
  await p.fill("#plannedInvestmentAmount", "40.000.000");
  await radio(p, "İhracat yapıyor musunuz?", "Evet");
  await radio(p, "Kadın girişimci", "Hayır"); await radio(p, "Genç girişimci (35 yaş altı)", "Hayır");
  await shot(p, `kredi-planlar-${w}`, true);
  await next(p);
  await p.waitForSelector("#kredi-sorulari");
  check(`${tag} kredi: krediye özel sorular ayrı bölümde`, await p.locator("section[aria-labelledby=kredi-sorulari] input").count() >= 3 && !(await p.locator("section[aria-labelledby=kredi-sorulari]").innerText()).includes("SGK borcu"));
  await shot(p, `kredi-sorular-${w}`, true);
  await p.check("[id='extra.no_public_debt']");
  await next(p);
  await p.waitForSelector("h1:has-text('Size uygun')");
  const kredi = await p.locator("section[aria-labelledby=krediler] h3").allTextContents();
  const hibe = await p.locator("section[aria-labelledby=simdi] h3").allTextContents();
  check(`${tag} kredi: ayrı bölüm, 'hibe değildir' notu, hibe listesinde kredi yok`, kredi.length >= 10 && await p.locator("text=Bunlar hibe değildir").isVisible() && !hibe.some((x) => /Kefalet|Reeskont|Nefes/.test(x)), `${hibe.length} destek, ${kredi.length} kredi`);
  check(`${tag} kredi: başlıktaki sayı yalnız destekleri sayıyor`, (await p.locator("h1").innerText()).includes(`Size uygun ${hibe.length + await p.locator("section[aria-labelledby=sonra] h3").count()} destek var`));
  await shot(p, `kredi-sonuc-${w}`, true);
  await p.locator("section[aria-labelledby=krediler] button").first().click();
  await p.locator("dialog[open]").waitFor();
  check(`${tag} kredi: detayda geri ödeneceği yazıyor`, /Hibe değildir/.test(await p.locator("dialog[open]").innerText()));
  await p.keyboard.press("Escape");
  check(`${tag} kredi: taşma ve konsol hatası yok`, !(await overflow(p)) && p.errors.length === 0, p.errors.slice(0, 2).join(" | "));
  await p.context().close();
}

await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} form/sonuç kontrolü geçti`);
if (passed !== results.length) process.exit(1);
