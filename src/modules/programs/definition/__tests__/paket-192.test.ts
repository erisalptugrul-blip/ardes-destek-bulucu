// 22.12.2026 paketi (64 program): şartını sağlayana çıkar, ayırt edici şartı bozulunca çıkmaz
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluateProgramMatch, type CompanyProfile } from "@/modules/matching/evaluate-program-match";
import { closeQuestions, groupQuestions, INITIAL_STATE, type ExtraFieldDef } from "@/modules/match-wizard/state";
import { loadProgram, realContext } from "@/test-utils/real-data";

const ctx = realContext(new Date("2026-12-22T12:00:00+03:00"));
const base: CompanyProfile = {
  legalForm: "LIMITED", provinceCode: "16", primaryNaceCode: "C.29.32.01", foundedAt: new Date("2015-01-01"), employeeCount: 60, annualRevenue: 200_000_000,
  balanceSheetTotal: null, isExporter: true, exportRevenue: 50_000_000, hasWomanFounder: false, hasYoungFounder: false, plannedInvestmentAmount: 40_000_000, extraFacts: {},
};
type C = Partial<CompanyProfile>;
type E = Record<string, unknown>;
const run = (file: string, c: C = {}, e: E = {}) =>
  evaluateProgramMatch({ ...base, ...c, extraFacts: { need_investment_loan: true, no_public_debt: true, kosgeb_registered: true, exporter_association_member: true, turkish_trademark: true, ...e } as CompanyProfile["extraFacts"] }, loadProgram(`${file}.json`), ctx);

const nace = (primaryNaceCode: string): C => ({ primaryNaceCode });
const coop = (provinceCode: string): C => ({ legalForm: "KOOPERATIF", provinceCode, primaryNaceCode: "A.01.13" });
const big: C = { employeeCount: 900, annualRevenue: 5e9 };
const noExp: C = { isExporter: false, exportRevenue: null };
const film = nace("J.59.11"), veg = nace("A.01.13");
const rd = { need_rd_project: true };
/** Uygun yanıtlara ek olarak anahtar yanıt; aynı anahtar "hayır" olunca program elenmeli */
const k = (key: string, more: E = {}): [E, C, E] => [{ ...more, [key]: true }, {}, { [key]: false }];
// [dosya, uygun profil, [uygun yanıtlar, bozan profil, bozan yanıtlar], beklenen üst sınır (null: tutar yok), son çağrı kapalı mı]
const T: [string, C, [E, C, E], number | null, boolean?][] = [
  ["kgf-hukuk", { ...nace("M.69.10"), legalForm: "SAHIS" }, [{}, nace("M.71.12.01"), {}], 8e5],
  ["kgf-basin", nace("J.58.13"), k("official_ads"), 9e6],
  ["kgf-ziraat-katilim", big, k("participation_finance"), 6e6],
  ["kgf-kapasite", {}, k("kosgeb_capacity_approved"), 16e6],
  ["kgf-kuresel", {}, k("kosgeb_global_approved"), 40e6],
  ["kgf-istihdam-koruma", {}, k("kosgeb_employment_approved"), 45e6, true],
  ["kgf-dijital-donusum", {}, k("kosgeb_digital_approved"), null],
  ["eximbank-sevk-oncesi", {}, [{}, noExp, {}], null],
  ["eximbank-sevk-sonrasi", {}, [{}, noExp, {}], null],
  ["eximbank-sigortali-alacak", {}, k("insured_receivables"), null],
  ["eximbank-leasing", {}, [{}, noExp, {}], null],
  ["eximbank-teminat-mektubu", {}, [{}, noExp, {}], null],
  ["eximbank-katilim-yatirim", {}, k("participation_finance"), null],
  ["eximbank-katilim-sigorta", {}, k("participation_finance"), null],
  ["eximbank-keyas", noExp, k("participation_finance"), null],
  ["kosgeb-stratejik", {}, k("hamle_invited", rd), 10_050_000],
  ["kosgeb-segem", { ...nace("M.70.22.07"), legalForm: "ANONIM" }, [{ five_regions: true }, { employeeCount: 29 }, {}], 6_506_000],
  ["tubitak-1511", {}, k("hamle_invited", rd), 20e6],
  ["tubitak-1515", big, [{ ...rd, lab_thresholds: true }, { employeeCount: 60, annualRevenue: 1e8 }, {}], null],
  ["tubitak-1007", {}, k("public_rd_customer", rd), null],
  ["tubitak-1711", {}, k("university_partner", { need_ai: true }), null, true],
  ["tubitak-eurostars", {}, k("foreign_rd_partner", rd), null, true],
  ["ab-eic", {}, [{ ...rd, prototype_validated: true }, big, {}], null],
  ["ab-dijital", nace("J.62.01.01"), k("foreign_rd_partner", rd), null],
  ["tenmak-tugep", {}, k("tenmak_area", rd), null],
  ["iskur-niyep", {}, k("need_trainee"), null],
  ["iskur-uretim-hatay", { provinceCode: "31" }, [{ need_hire_youth_women: true }, { provinceCode: "01" }, {}], 97_500],
  ["iskur-korumali", {}, k("sheltered_workplace", { need_hire_disabled: true }), 1_013_600],
  ["sanayi-proje-bazli", {}, k("project_incentive_invited", { priority_product: true }), null],
  ["sanayi-rip", {}, k("rd_joint_partner", rd), null],
  ["sanayi-tur", {}, k("rd_product_on_market"), null],
  ["sanayi-yerel", {}, k("local_topic"), 6e6, true],
  ["tb-gemi-yat", nace("C.30.12"), [{}, nace("C.29.32.01"), {}], 14_795_821],
  ["tb-konsorsiyum", {}, k("export_consortium", { need_foreign_promotion: true }), 62_054_400],
  ["tb-zincir", nace("G.47.11.02"), k("stores_100", { need_foreign_unit: true }), 317_524_608],
  ["tb-koopdes", coop("22"), k("women_coop"), null, true],
  ["gib-uyumlu", { legalForm: "SAHIS" }, [{ tax_compliant: true }, nace("K.64.19.01"), {}], null],
  ["gib-sermaye", {}, [{ need_capital: true }, { legalForm: "SAHIS" }, {}], null],
  ["gib-patent", {}, k("own_patent"), null],
  ["gib-okul-kres", { ...nace("Q.88.91"), foundedAt: new Date("2023-01-01") }, [{}, { foundedAt: new Date("2015-01-01") }, {}], null],
  ["gib-dijital-icerik", { ...nace("J.62.01.01"), legalForm: "SAHIS" }, [{ creator_income: true }, { legalForm: "LIMITED" }, {}], null],
  ["gib-transit", nace("G.46.66.01"), k("transit_trade"), null],
  ["gib-serbest-bolge", {}, k("free_zone"), null],
  ["gib-serbest-bolge-ucret", {}, k("free_zone_export85", { free_zone: true }), null],
  ["gib-kdv-iade", {}, [{}, noExp, {}], null],
  ["tarim-besicilik", nace("A.01.42"), [{}, nace("A.01.45"), {}], null],
  ["tarim-biyolojik", veg, k("bio_control"), null],
  ["tarim-depo", veg, k("licensed_warehouse"), null],
  ["tarim-sulama", veg, k("irrigation_project", { need_rural_investment: true }), 7e6, true],
  ["tarim-arge", nace("C.10.51"), k("university_partner", rd), 5e6, true],
  ["ogm-agaclandirma", nace("A.02.10"), k("forestry_project", { need_rural_investment: true }), null],
  ["cevre-atiksu", {}, k("wastewater_plant"), null],
  ["enerji-eka", {}, k("iso50001", { need_green_project: true }), 18_061_775, true],
  ["kfw-iklim", {}, k("need_green_project"), null],
  ["kultur-tasinmaz", {}, k("need_heritage"), null],
  ["sinema-yapim", film, [{}, nace("J.62.01.01"), {}], null],
  ["sinema-proje", film, [{}, nace("J.62.01.01"), {}], null],
  ["sinema-dizi", film, k("series_exported"), null],
  ["sinema-yabanci", film, k("foreign_production"), null],
  ["sinema-gosterim", nace("J.59.14"), [{}, film, {}], null],
  ["rtuk-odul", nace("J.60.20"), [{}, film, {}], null],
  ["ajans-ahika", coop("68"), [{ need_trainee: true }, { provinceCode: "42" }, {}], null],
  ["ajans-cka", coop("33"), [{ need_trainee: true }, { legalForm: "LIMITED" }, {}], null],
  ["ajans-oran", coop("38"), k("need_trainee"), null],
];

describe("64 yeni program", () => {
  it("hepsi sınanıyor, toplam 192", () => {
    expect(new Set(T.map((t) => t[0])).size).toBe(64);
    expect(fs.readdirSync("prisma/data/programs")).toHaveLength(192);
  });
  it.each(T)("%s", (file, ok, [okE, bad, badE], max, closed = false) => {
    const r = run(file, ok, okE);
    expect([r.status, r.estimatedSupport.max, r.callStatus === "CLOSED"]).toEqual(["ELIGIBLE", max, closed]);
    expect(run(file, { ...ok, ...bad }, { ...okE, ...badE }).status).toBe("NOT_ELIGIBLE");
  });
  it("her programın kaynağı ve notu var; krediler hibe gibi sunulmuyor", () => {
    for (const [file] of T) {
      const p = loadProgram(`${file}.json`);
      const raw = JSON.parse(fs.readFileSync(`prisma/data/programs/${file}.json`, "utf8"));
      expect(raw.sources.length, file).toBeGreaterThan(0);
      if (p.supportTypes.includes("KREDI")) for (const b of raw.benefits) expect(b.notes, file).toMatch(/geri ödenir|Prim ödenir/);
    }
  });
});

describe("4. adım listesi", () => {
  const f = (name: string): ExtraFieldDef => ({ name, label: name, dataType: "BOOLEAN", unit: null, description: null });
  it("alt soru, üst soru işaretlenince görünür", () => {
    const names = (extra: Record<string, string>) => groupQuestions([f("free_zone"), f("free_zone_export85"), f("no_public_debt")], extra).flatMap((g) => g.items.map((q) => q.name));
    expect(names({})).toEqual(["no_public_debt", "free_zone"]);
    expect(names({ free_zone: "true" })).toEqual(["no_public_debt", "free_zone", "free_zone_export85"]);
  });
  it("boş kutu hayır sayılır; SGK borcu ve KOSGEB kaydı hatırlatma için boş kalır", () => {
    expect(closeQuestions(INITIAL_STATE, [f("kosgeb_gdp_used"), f("technopark"), f("no_public_debt")]).extra).toEqual({ kosgeb_gdp_used: "false", technopark: "false" });
  });
});
