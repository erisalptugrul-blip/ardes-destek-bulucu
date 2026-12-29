// 2026 destek paketi: her programın ayırt edici şartları ve sınır değerleri
import { describe, expect, it } from "vitest";
import { evaluateProgramMatch, type CompanyProfile } from "@/modules/matching/evaluate-program-match";
import { followUpQuestions, INITIAL_STATE, toCompanyPayload, type ExtraFieldDef } from "@/modules/match-wizard/state";
import type { MatchResultItem } from "@/modules/matching/schemas";
import { callInfo, callText } from "@/modules/programs/public";
import { trEndOfDay, trStartOfDay } from "@/shared/utils/dates";
import { loadProgram, realContext } from "@/test-utils/real-data";

const ctx = realContext(new Date("2026-12-22T12:00:00+03:00"));
const base: CompanyProfile = {
  legalForm: "LIMITED", provinceCode: "22", primaryNaceCode: "C.28.29.02", foundedAt: new Date("2015-01-01"), employeeCount: 60, annualRevenue: 200_000_000,
  balanceSheetTotal: null, isExporter: true, exportRevenue: 50_000_000, hasWomanFounder: false, hasYoungFounder: false, plannedInvestmentAmount: 40_000_000,
  extraFacts: {
    need_investment_loan: true, need_rd_project: true, need_foreign_fair: true, need_market_entry_cert: true, need_foreign_trademark: true, need_market_research: true,
    need_market_project: true, need_foreign_unit: true, need_hire_youth_women: true, need_hire_disabled: true,
    no_public_debt: true, fast_growth: true, export_growth: true, digital_maturity_report: true, healthy_financials: true, turkish_trademark: true, kosgeb_registered: true,
  },
};
const run = (file: string, over: Partial<CompanyProfile> = {}, extra: Record<string, unknown> = {}) =>
  evaluateProgramMatch({ ...base, ...over, extraFacts: { ...base.extraFacts, ...extra } as CompanyProfile["extraFacts"] }, loadProgram(`${file}.json`), ctx);

describe("Yeni destekler: tam profil uygundur, planı olmayana çıkmaz", () => {
  it.each([
    ["kosgeb-kapasite-gelistirme", "need_investment_loan"], ["kosgeb-dijital-donusum", "need_investment_loan"], ["kosgeb-kuresel-rekabetcilik", "need_investment_loan"],
    ["kosgeb-istihdami-koruma", "need_investment_loan"], ["tubitak-1507", "need_rd_project"], ["tubitak-1501", "need_rd_project"],
    ["ticaret-pazara-giris-belgesi", "need_market_entry_cert"], ["ticaret-marka-tescil", "need_foreign_trademark"], ["ticaret-pazara-giris-projesi", "need_market_project"],
    ["ticaret-pazar-arastirmasi", "need_market_research"], ["ticaret-birim-kira", "need_foreign_unit"], ["ticaret-yurt-disi-fuar", "need_foreign_fair"],
    ["sgk-genc-kadin-istihdam", "need_hire_youth_women"], ["sgk-engelli-istihdam", "need_hire_disabled"],
  ])("%s", (file, need) => {
    expect(run(file).status).toBe("ELIGIBLE");
    expect(run(file, {}, { [need]: false }).status).toBe("NOT_ELIGIBLE");
  });
});

describe("Ayırt edici şartlar", () => {
  it("mikro işletme Kapasite ve Dijital Dönüşüm'e giremez", () => {
    const mikro = { employeeCount: 5, annualRevenue: 4_000_000 };
    expect(run("kosgeb-kapasite-gelistirme", mikro).status).toBe("NOT_ELIGIBLE");
    expect(run("kosgeb-dijital-donusum", mikro).status).toBe("NOT_ELIGIBLE");
  });
  it("Küresel Rekabetçilik alt sınırı 30 milyon TL", () => {
    expect(run("kosgeb-kuresel-rekabetcilik", { plannedInvestmentAmount: 29_999_999 }).status).toBe("NOT_ELIGIBLE");
    expect(run("kosgeb-kuresel-rekabetcilik", { plannedInvestmentAmount: 30_000_000 }).status).toBe("ELIGIBLE");
  });
  it("Kapasite: büyüme yoksa teknogirişim rozeti yeter", () => {
    expect(run("kosgeb-kapasite-gelistirme", {}, { fast_growth: false, teknogirisim_badge: false }).status).toBe("NOT_ELIGIBLE");
    expect(run("kosgeb-kapasite-gelistirme", {}, { fast_growth: false, teknogirisim_badge: true }).status).toBe("ELIGIBLE");
  });
  it("TÜBİTAK şahıs işletmesine ve büyük işletmeye kapalı", () => {
    expect(run("tubitak-1507", { legalForm: "SAHIS" }).status).toBe("NOT_ELIGIBLE");
    expect(run("tubitak-1501", { employeeCount: 400 }).status).toBe("NOT_ELIGIBLE");
    expect(run("tubitak-1507").estimatedSupport.max).toBe(2_625_000);
  });
  it("SGK indirimi: imalatta yalnız 5 puan, diğerinde yalnız 2 puan kalemi", () => {
    expect(run("sgk-prim-indirimi").benefits.map((b) => b.name)).toEqual(["İmalatta 5 puan indirim"]);
    expect(run("sgk-prim-indirimi", { primaryNaceCode: "G.47.11.02" }).benefits.map((b) => b.name)).toEqual(["2 puan indirim"]);
  });
  it("6111 teşviki 31 Aralık 2028'de kapanır", () => {
    expect(run("sgk-genc-kadin-istihdam").callStatus).toBe("OPEN");
    const later = { ...ctx, asOf: new Date("2029-01-01T00:01:00+03:00") };
    expect(evaluateProgramMatch(base, loadProgram("sgk-genc-kadin-istihdam.json"), later).callStatus).toBe("CLOSED");
  });
});

describe("Size özel sorular", () => {
  const fields: ExtraFieldDef[] = ["need_rd_project", "fast_growth", "teknogirisim_badge", "turkish_trademark"].map((name) => ({ name, label: name, dataType: "BOOLEAN", unit: null, description: null }));
  const item = (r: ReturnType<typeof run>) => r as unknown as MatchResultItem;
  it("yalnızca tek engeli bilgi eksiği olan desteğin sorusu sorulur", () => {
    const open = item(run("ticaret-marka-tescil", {}, { turkish_trademark: null }));
    const eliminated = item(run("kosgeb-kapasite-gelistirme", { employeeCount: 5, annualRevenue: 4_000_000 }, { fast_growth: null, teknogirisim_badge: null }));
    expect(followUpQuestions([open, eliminated], fields, INITIAL_STATE).map((f) => f.name)).toEqual(["turkish_trademark"]);
  });
  it("işaretlenmeyen plan 'hayır' gönderilir, yanıtsız soru gönderilmez", () => {
    expect(toCompanyPayload(INITIAL_STATE, fields).extraFacts).toEqual({ need_rd_project: false });
  });
});

describe("Yeşil dönüşüm, IPARD ve asgari ücret", () => {
  const green = { need_green_project: true, industry_registry: true };
  it("1832: açık, ölçeğe göre tek kalem; şahıs işletmesi giremez", () => {
    const r = run("tubitak-1832", {}, green);
    expect([r.status, r.callStatus, r.estimatedSupport.max]).toEqual(["ELIGIBLE", "OPEN", 20_800_000]);
    expect(run("tubitak-1832", { legalForm: "SAHIS" }, green).status).toBe("NOT_ELIGIBLE");
  });
  it("Yeşil Sanayi: %70, en fazla 7 milyon TL; 2 yaşından küçük işletme giremez", () => {
    expect(run("kosgeb-yesil-sanayi", { plannedInvestmentAmount: 5_000_000 }, green).estimatedSupport.max).toBe(3_500_000);
    expect(run("kosgeb-yesil-sanayi", {}, green).estimatedSupport.max).toBe(7_000_000);
    expect(run("kosgeb-yesil-sanayi", { foundedAt: new Date("2025-06-01") }, green).status).toBe("NOT_ELIGIBLE");
  });
  it("IPARD: genç girişimciye %70, orta ölçekli işletmeye kapalı", () => {
    const small = { employeeCount: 8, annualRevenue: 9_000_000, plannedInvestmentAmount: 1_000_000 };
    const rural = { need_rural_investment: true, rural_site: true };
    expect(run("tkdk-ipard-is-gelistirme", small, rural).estimatedSupport.max).toBe(600_000);
    expect(run("tkdk-ipard-is-gelistirme", { ...small, hasYoungFounder: true }, rural).estimatedSupport.max).toBe(700_000);
    expect(run("tkdk-ipard-is-gelistirme", {}, rural).status).toBe("NOT_ELIGIBLE");
  });
});

describe("Trakya gıda desteği", () => {
  const food = { provinceCode: "39", primaryNaceCode: "C.10.51" };
  const plan = { need_consulting: true };
  it("Trakya'daki gıda üreticisine açık, 500 bin TL", () => {
    const r = run("ajans-trakyaka-gida", food, plan);
    expect([r.status, r.callStatus, r.estimatedSupport.max]).toEqual(["ELIGIBLE", "OPEN", 500_000]);
  });
  it.each([[{ provinceCode: "34" }], [{ primaryNaceCode: "C.11.05" }], [{ legalForm: "SAHIS" as const }]])("%o → uygun değil", (over) => {
    expect(run("ajans-trakyaka-gida", { ...food, ...over }, plan).status).toBe("NOT_ELIGIBLE");
  });
});

describe("Takvim durumu Türkiye saatine göre", () => {
  const call = (opensAt: string, closesAt: string) => [{ title: null, note: null, isContinuous: false, opensAt: trStartOfDay(opensAt).toISOString(), closesAt: trEndOfDay(closesAt).toISOString() }];
  it("son gün gece 23.30'da hâlâ açık ve 0 gün kaldı", () => {
    const i = callInfo(call("2026-11-09", "2027-01-04"), Date.parse("2027-01-04T23:30:00+03:00"));
    expect([i.state, i.days, callText(i)]).toEqual(["open", 0, "Bugün son gün"]);
  });
  it("gelecekteki dönem 'açılış' olarak görünür", () => {
    const i = callInfo(call("2027-01-12", "2027-02-12"), Date.parse("2026-12-22T01:00:00+03:00"));
    expect([i.state, i.days, callText(i)]).toEqual(["upcoming", 21, "Açılış 12 Ocak 2027"]);
  });
});

describe("Üçüncü paket", () => {
  it("Yapay Zekâ Kredisi: rozetsiz kapalı, 31 Aralık 2026'ya kadar açık", () => {
    const r = run("kosgeb-yapay-zeka", {}, { need_ai: true, teknogirisim_badge: true });
    expect([r.status, r.callStatus, r.estimatedSupport.max]).toEqual(["ELIGIBLE", "OPEN", 5_000_000]);
    expect(run("kosgeb-yapay-zeka", {}, { need_ai: true, teknogirisim_badge: false }).status).toBe("NOT_ELIGIBLE");
  });
  it("İş Kurma: ilk yılda ve öncelikli grupta", () => {
    const e = { founder_share_pct: 100, founder_sole_representative: true, disabled_or_veteran_founder: false };
    const yeni = { foundedAt: new Date("2026-06-01") };
    expect(run("kosgeb-is-kurma", { ...yeni, hasWomanFounder: true }, e).status).toBe("ELIGIBLE");
    expect(run("kosgeb-is-kurma", yeni, e).status).toBe("NOT_ELIGIBLE");
    expect(run("kosgeb-is-kurma", { hasWomanFounder: true }, e).status).toBe("NOT_ELIGIBLE");
  });
  it("İŞKUR: 5 çalışan, imalatta 2 çalışan yeter", () => {
    const e = { need_trainee: true };
    expect(run("iskur-isbasi-egitim", { employeeCount: 2 }, e).status).toBe("ELIGIBLE");
    expect(run("iskur-isbasi-egitim", { employeeCount: 4, primaryNaceCode: "G.47.11.02" }, e).status).toBe("NOT_ELIGIBLE");
    expect(run("iskur-isbasi-egitim", { employeeCount: 5, primaryNaceCode: "G.47.11.02" }, e).status).toBe("ELIGIBLE");
  });
  it("Genç girişimci istisnası yalnızca şahıs işletmesine", () => {
    const e = { founder_first_under_29: true };
    const yeni = { foundedAt: new Date("2025-01-01") };
    expect(run("gib-genc-girisimci", { ...yeni, legalForm: "SAHIS" }, e).status).toBe("ELIGIBLE");
    expect(run("gib-genc-girisimci", yeni, e).status).toBe("NOT_ELIGIBLE");
  });
  it("TURQUALITY 5 milyon dolar ihracat ister, tanıtım desteği istemez", () => {
    const e = { need_foreign_promotion: true, export_5m_usd: false };
    expect(run("ticaret-marka-turquality", {}, e).status).toBe("NOT_ELIGIBLE");
    expect(run("ticaret-tanitim", {}, e).status).toBe("ELIGIBLE");
  });
  it("e-ihracat, tedarik zinciri, 1707 ve Ar-Ge merkezi tam profilde uygun", () => {
    const e = { need_ecommerce_export: true, need_global_supplier: true, rd_customer_order: true, rd_center_staff: true };
    for (const f of ["ticaret-e-ihracat", "ticaret-kuresel-tedarik", "tubitak-1707", "sanayi-arge-merkezi"]) expect(run(f, {}, e).status).toBe("ELIGIBLE");
  });
});

describe("Dördüncü paket: 30 destek", () => {
  const it62 = { primaryNaceCode: "J.62.01.01" };
  it.each([
    ["sgk-issizlik-odenegi", {}, { need_hire_benefit: true }], ["sgk-sosyal-yardim", {}, { need_hire_benefit: true }], ["sgk-sosyal-hizmet", {}, { need_hire_benefit: true }],
    ["sgk-cok-tehlikeli", {}, { hazard_no_accident: true }], ["sgk-kultur", { primaryNaceCode: "R.90.01" }, { culture_certificate: true }],
    ["sgk-isg", { employeeCount: 9 }, { hazard_small: true }], ["sgk-turizm-ucret", { primaryNaceCode: "I.55.10.02" }, { tourism_certificate: true }],
    ["sgk-yurt-disi-isci", {}, { need_workers_abroad: true }], ["sgk-bagkur", { legalForm: "SAHIS" }, {}],
    ["gib-ihracat-indirimi", {}, {}], ["gib-uretim-indirimi", {}, { industry_registry: true }], ["gib-hizmet-ihracati", it62, {}],
    ["kosgeb-teknoyatirim", {}, { rd_product_ready: true }], ["tubitak-1812-tohum", {}, { bigg_alumni: true }], ["ticaret-yesil-mutabakat", {}, { need_green_project: true }],
    ["hizmet-birim-kira", it62, {}], ["hizmet-tanitim", it62, { need_foreign_promotion: true }], ["hizmet-etkinlik", it62, {}], ["hizmet-belge", it62, {}],
    ["hizmet-dijital-tanitim", it62, { need_foreign_promotion: true }], ["hizmet-platform", it62, { need_ecommerce_export: true }],
    ["hizmet-saglik-turizmi", { primaryNaceCode: "Q.86.10" }, { health_tourism: true }], ["hizmet-markalasma", it62, { need_foreign_promotion: true }],
    ["hizmet-surdurulebilirlik", it62, { need_green_project: true }], ["hizmet-lojistik", { primaryNaceCode: "H.52.10" }, { logistics_capacity: true }],
    ["ige-ihracat-kalkani", {}, {}], ["halkbank-esnaf", { legalForm: "SAHIS" }, { artisan_registry: true }], ["tarim-kirsal-kalkinma", {}, { need_rural_investment: true }],
    ["tkdk-101-hayvancilik", { primaryNaceCode: "A.01.41" }, { need_rural_investment: true }], ["tkdk-103-gida-isleme", { primaryNaceCode: "C.10.51" }, { need_rural_investment: true }],
  ] as [string, Partial<CompanyProfile>, Record<string, unknown>][])("%s doğru profilde uygun", (f, over, extra) => {
    expect(run(f, over, extra).status).toBe("ELIGIBLE");
  });
  it("şartı tutmayana çıkmaz", () => {
    const no = (f: string, o: Partial<CompanyProfile>, e: Record<string, unknown> = {}) => expect(run(f, o, e).status, f).toBe("NOT_ELIGIBLE");
    no("sgk-isg", { employeeCount: 10 }, { hazard_small: true });
    no("sgk-cok-tehlikeli", { employeeCount: 10 }, { hazard_no_accident: true });
    no("sgk-turizm-ucret", {}, { tourism_certificate: true });
    no("sgk-bagkur", {});
    no("gib-ihracat-indirimi", { isExporter: false });
    no("gib-hizmet-ihracati", {});
    no("halkbank-esnaf", {}, { artisan_registry: true });
    no("tkdk-103-gida-isleme", { primaryNaceCode: "C.13.20.13" }, { need_rural_investment: true });
  });
  it("mal ve hizmet ihracatı destekleri birbirine karışmaz", () => {
    for (const [mal, hizmet, e] of [["ticaret-birim-kira", "hizmet-birim-kira", {}], ["ticaret-yurt-disi-fuar", "hizmet-etkinlik", {}], ["ticaret-tanitim", "hizmet-tanitim", { need_foreign_promotion: true }]] as const) {
      expect([run(mal, {}, e).status, run(hizmet, {}, e).status]).toEqual(["ELIGIBLE", "NOT_ELIGIBLE"]);
      expect([run(mal, it62, e).status, run(hizmet, it62, e).status]).toEqual(["NOT_ELIGIBLE", "ELIGIBLE"]);
    }
  });
  it("İGE kefaleti ölçeğe göre 30 veya 50 milyon; kırsal hibe %50, kadın girişimcide %60", () => {
    expect(run("ige-ihracat-kalkani").estimatedSupport.max).toBe(30_000_000);
    expect(run("ige-ihracat-kalkani", { employeeCount: 900, annualRevenue: 9_000_000_000 }).estimatedSupport.max).toBe(50_000_000);
    const k = (o: Partial<CompanyProfile>) => run("tarim-kirsal-kalkinma", { plannedInvestmentAmount: 10_000_000, ...o }, { need_rural_investment: true, rural_site: false }).estimatedSupport.max;
    expect([k({}), k({ hasWomanFounder: true })]).toEqual([5_000_000, 6_000_000]);
  });
});
