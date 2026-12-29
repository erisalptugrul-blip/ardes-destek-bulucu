// API entegrasyon testi — çalışan sunucuya gerçek HTTP istekleri atar.
// Önce: npm run db:sifirla (BÜTÜN VERİYİ SİLER, yalnızca test veritabanında)  ve ayrı pencerede: npm run dev   →   npm run test:api
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const B = process.env.BASE_URL ?? "http://localhost:3000";
const expected = JSON.parse(fs.readFileSync(path.join(DIR, "expected.json"), "utf8"));
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "✓" : "✗"} ${name}${detail ? " — " + detail : ""}`); };

const get = async (p) => { const r = await fetch(B + p); return { status: r.status, headers: r.headers, body: await r.json().catch(() => null) }; };
const post = async (p, body, type = "application/json") => {
  const r = await fetch(B + p, { method: "POST", headers: { "content-type": type }, body: typeof body === "string" ? body : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const paths = (res) => (res.body?.error?.details ?? []).map((d) => d.path);

// ── GET /api/programs
const SGK = ["15921", "2828", "3294", "5225", "5510", "6111", "6486", "ASGARI", "BAGKUR", "COKTEHLIKELI", "ENGELLI", "ISG", "TURIZM"].map((c) => `SGK-${c}`);
let r = await get("/api/programs?pageSize=200");
check("GET /api/programs → 200, 192 program", r.status === 200 && r.body.data.length === 192 && r.body.meta.total === 192);
check("Yanıt başlıkları: x-request-id ve no-store", !!r.headers.get("x-request-id") && r.headers.get("cache-control") === "no-store");
const programs = r.body.data;
const bySlug = Object.fromEntries(programs.map((p) => [p.slug, p]));

for (const [label, q, expectCodes] of [
  ["kuruma göre", "institution=TUBITAK", ["1007", "1501", "1505", "1507", "1509", "1511", "1515", "1602", "1702", "1707", "1711", "1812", "1831", "1832", "EUROSTARS"].map((c) => `TUBITAK-${c}`)],
  ["çoklu kurum", "institution=SANAYI,SGK", ["SANAYI-ARGE", "SANAYI-PROJE-BAZLI", "SANAYI-RIP", "SANAYI-TGB", "SANAYI-TUR", "SANAYI-YEREL", "SANAYI-YTAK", ...SGK, "YTB-9903"]],
  ["metin araması (büyük/küçük harf)", "q=FUAR", ["TB-HIZMET-ETKINLIK", "TB-YDF"]],
  ["destek türü", "supportType=SGK_DESTEGI", ["ISKUR-IEP", "ISKUR-URETIM-HATAY", "SANAYI-PROJE-BAZLI", "SANAYI-RIP", "SANAYI-TGB", "SANAYI-YEREL", ...SGK, "YTB-9903"]],
  ["başvuru durumu", "callStatus=CLOSED&institution=TUBITAK", ["TUBITAK-1501", "TUBITAK-1507", "TUBITAK-1707", "TUBITAK-1711", "TUBITAK-1812", "TUBITAK-EUROSTARS"]],
  ["doğrulanmış", "verified=true", []],
]) {
  r = await get(`/api/programs?pageSize=200&${q}`);
  const codes = r.body.data.map((p) => p.code).sort();
  check(`Filtre: ${label}`, r.status === 200 && JSON.stringify(codes) === JSON.stringify(expectCodes.sort()), codes.join(", ") || "(boş)");
}
r = await get("/api/programs?pageSize=50&page=4");
check("Sayfalama: 4. sayfa 42 kayıt, toplam 4 sayfa", r.body.data.length === 42 && r.body.meta.totalPages === 4);
r = await get("/api/programs?pageSize=2000&callStatus=ACIK&bilinmeyen=1");
check("Geçersiz sorgu → 400 + alan ayrıntıları", r.status === 400 && r.body.error.code === "VALIDATION_ERROR" && paths(r).includes("query.pageSize"), paths(r).join(", "));

// ── POST /api/match/count
{
  const c = async (company) => (await post("/api/match/count", { company })).body;
  const all = await c({}), sahis = await c({ legalForm: "SAHIS" });
  check("Sayaç: boş profilde 192, şahısta daha az", all.data.possible === 192 && all.data.total === 192 && sahis.data.possible < 192, `${sahis.data.possible}`);
}

// ── GET /api/programs/[id]
const ytb = bySlug["yatirim-tesvik-belgesi-9903"];
const a = await get(`/api/programs/${ytb.slug}`);
const b = await get(`/api/programs/${ytb.id}`);
check("Detay: slug ve UUID ile aynı program", a.status === 200 && b.status === 200 && a.body.data.id === b.body.data.id);
const req = a.body.data.requirements;
check("Detay: şart ağacı (kök ALL, içinde VEYA grubu)", req.logic === "ALL" && req.children.some((c) => c.type === "group" && c.logic === "ANY"));
const rule = req.children.find((c) => c.type === "rule");
check("Detay: kuralda insan diliyle açıklama ve mesajlar", !!rule.description && !!rule.failMessage && !!rule.field.label, rule.description);
check("Detay: kaynaklar, belgeler, destek kalemleri", a.body.data.sources.length === 4 && a.body.data.documents.length === 5 && a.body.data.benefits.length > 0);
r = await get("/api/programs/olmayan-program");
check("Olmayan slug → 404", r.status === 404 && r.body.error.code === "NOT_FOUND");
r = await get("/api/programs/00000000-0000-4000-8000-000000000000");
check("Olmayan UUID → 404", r.status === 404);
r = await get("/api/programs/" + encodeURIComponent("'; DROP TABLE--"));
check("Geçersiz kimlik → 400", r.status === 400);

// ── POST /api/match — 3 senaryo, arayüzle tutarlılık
const S = {
  s1: { legalForm: "LIMITED", provinceCode: "22", primaryNaceCode: "J.62.01.01", foundedAt: "2025-06-01", employeeCount: 6, annualRevenue: 4500000, isExporter: true, exportRevenue: 900000, hasWomanFounder: true, hasYoungFounder: true, plannedInvestmentAmount: 2000000,
        extraFacts: { need_foreign_fair: true, founder_share_pct: 100, advanced_entrepreneur_training: true, founder_sole_representative: true, kosgeb_registered: true, kosgeb_gdp_used: false, exporter_association_member: true } },
  s2: { legalForm: "ANONIM", provinceCode: "63", primaryNaceCode: "C.13.20.13", foundedAt: "2017-09-15", employeeCount: 120, annualRevenue: 380000000, balanceSheetTotal: 290000000, isExporter: true, exportRevenue: 95000000, hasWomanFounder: false, hasYoungFounder: false, plannedInvestmentAmount: 9000000,
        extraFacts: { need_foreign_fair: true, founder_share_pct: 35, kosgeb_registered: true, exporter_association_member: false } },
  s3: { legalForm: "SAHIS", provinceCode: "34", primaryNaceCode: "G.47.11.02", employeeCount: 3, extraFacts: { need_foreign_fair: true } },
};
for (const [key, company] of Object.entries(S)) {
  r = await post("/api/match", { company });
  const got = Object.fromEntries(r.body.data.results.map((x) => [x.program.name, { status: x.status, score: x.matchScore, failed: x.failedRules.length, missingMandatoryDocs: x.missingDocuments.filter((d) => d.mandatory).length }]));
  const same = Object.entries(expected[key]).every(([k, v]) => JSON.stringify(got[k]) === JSON.stringify(v));
  check(`POST /api/match ${key}: arayüz ve motorla birebir aynı`, r.status === 200 && same, Object.values(got).map((g) => `${g.status}/${g.score}`).join(", "));
  // Uygun olmayanlar puanı yüksek olsa da en sondadır; iki grup kendi içinde puana göre sıralanır
  const order = r.body.data.results.map((x) => (x.status === "NOT_ELIGIBLE" ? -1000 : 0) + x.matchScore);
  check(`  ${key}: uygun olmayanlar sonda, skor azalan sırada`, order.every((s, i) => i === 0 || order[i - 1] >= s), `${order.length} program`);
  check(`  ${key}: her eksik şartta 'ne yapılmalı' açıklaması`, r.body.data.results.every((x) => x.failedRules.every((f) => f.howToFix.length > 10)));
}
r = await post("/api/match", { company: S.s2, sortBy: "status" });
const st = r.body.data.results.map((x) => x.status);
check("sortBy=status: önce uygunlar", st.indexOf("NOT_ELIGIBLE") > st.lastIndexOf("ELIGIBLE"), st.join(", "));
r = await post("/api/match", { company: S.s3, includeNotEligible: false });
check("includeNotEligible=false: uygun olmayanlar çıkarılır", r.body.data.results.every((x) => x.status !== "NOT_ELIGIBLE") && r.body.data.summary.evaluated === 192, `${r.body.data.results.length} sonuç`);
r = await post("/api/match", { company: S.s1, programIds: [ytb.id] });
check("programIds: sadece seçilen program", r.body.data.results.length === 1 && r.body.data.results[0].program.id === ytb.id);
r = await post("/api/match", { company: { ...S.s1, documents: { VERGI_LEVHASI: "VAR", KOSGEB_ISLETME_BEYANI: "VAR" } }, programIds: [bySlug["kosgeb-girisimci-destek-programi-is-gelistirme"].id] });
check("Belgeler: eldeki belge eksik listesinden düşer", !r.body.data.results[0].missingDocuments.some((d) => d.code === "VERGI_LEVHASI"));
r = await post("/api/match", { company: {} });
check("Boş profil: hata değil, 'bilgi eksik' sonuçları", r.status === 200 && r.body.data.results.every((x) => x.failedRules.some((f) => f.reason === "MISSING_INFO")));

// ── POST /api/match — hatalar
r = await post("/api/match", "{}", "text/plain");
check("Yanlış içerik tipi → 415", r.status === 415 && r.body.error.code === "UNSUPPORTED_MEDIA_TYPE");
r = await post("/api/match", "{company:");
check("Bozuk JSON → 400 INVALID_JSON", r.status === 400 && r.body.error.code === "INVALID_JSON");
r = await post("/api/match", { company: { provinceCode: "Edirne", employeeCount: -1, foundedAt: "21.12.2024", isExporter: false, exportRevenue: 5, fazla: 1 }, sortBy: "x" });
check("Şema hataları → 400 + tüm alan yolları", r.status === 400 && ["company.provinceCode", "company.employeeCount", "company.foundedAt", "sortBy"].every((p) => paths(r).includes(p)), paths(r).join(", "));
r = await post("/api/match", { company: { provinceCode: "99", extraFacts: { olmayan_alan: true, founder_share_pct: "yarım" }, documents: { OLMAYAN_BELGE: "VAR" } }, programIds: ["00000000-0000-4000-8000-000000000000"] });
check("Veriyle uyuşmayan değerler → 400 + ayrıntılar", r.status === 400 && ["company.provinceCode", "company.extraFacts.olmayan_alan", "company.extraFacts.founder_share_pct", "company.documents.OLMAYAN_BELGE", "programIds.0"].every((p) => paths(r).includes(p)), paths(r).join(", "));
r = await post("/api/match", { company: { legalForm: "x".repeat(70000) } });
check("64 KB üstü gövde → 413", r.status === 413);
r = await get("/api/match");
check("GET /api/match → 405", r.status === 405);

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} API kontrolü geçti`);
if (passed !== results.length) process.exit(1);
