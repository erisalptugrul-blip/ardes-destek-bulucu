// 66 yeni program: her biri şartını sağlayana çıkar, ayırt edici şartı bozulunca çıkmaz
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluateProgramMatch, type CompanyProfile } from "@/modules/matching/evaluate-program-match";
import { followUpQuestions, INITIAL_STATE, toCountPayload, type ExtraFieldDef, type WizardState } from "@/modules/match-wizard/state";
import { isPossible } from "@/modules/matching/possible";
import { callInfo, callText } from "@/modules/programs/public";
import type { MatchResultItem } from "@/modules/matching/schemas";
import { loadProgram, realContext } from "@/test-utils/real-data";

const ctx = realContext(new Date("2026-12-22T12:00:00+03:00"));
const base: CompanyProfile = {
  legalForm: "LIMITED", provinceCode: "16", primaryNaceCode: "C.29.32.01", foundedAt: new Date("2015-01-01"), employeeCount: 60, annualRevenue: 200_000_000,
  balanceSheetTotal: null, isExporter: true, exportRevenue: 50_000_000, hasWomanFounder: false, hasYoungFounder: false, plannedInvestmentAmount: 40_000_000, extraFacts: {},
};
type C = Partial<CompanyProfile>;
const run = (file: string, c: C = {}, e: Record<string, unknown> = {}) =>
  evaluateProgramMatch({ ...base, ...c, extraFacts: { need_investment_loan: true, no_public_debt: true, kosgeb_registered: true, founder_share_pct: 100, ...e } as CompanyProfile["extraFacts"] }, loadProgram(`${file}.json`), ctx);

const yeni = { foundedAt: new Date("2025-06-01") };
const cift = { primaryNaceCode: "A.01.41", legalForm: "SAHIS" as const };
const coop = { legalForm: "KOOPERATIF" as const };
const w = { hasWomanFounder: true }, y = { hasYoungFounder: true };
const loanNo = { need_investment_loan: false };
// [dosya, uygun profil, uygun ek yanıtlar, bozan profil, bozan ek yanıtlar, beklenen üst sınır (null: tutar yok)]
const T: [string, C, Record<string, unknown>, C, Record<string, unknown>, number | null][] = [
  ["kgf-ozkaynak", {}, {}, { employeeCount: 400 }, {}, 5e6],
  ["kgf-nefes", {}, {}, {}, loanNo, 5e6],
  ["kgf-dijital", { legalForm: "SAHIS" }, {}, { employeeCount: 400 }, {}, 2.2e6],
  ["kgf-genel", {}, {}, {}, loanNo, null],
  ["kgf-tarim", cift, {}, { primaryNaceCode: "C.29.32.01" }, {}, 20e6],
  ["kgf-surdurulebilir-tarim", cift, {}, { primaryNaceCode: "C.29.32.01" }, {}, 10e6],
  ["kgf-kooperatif", coop, {}, { legalForm: "LIMITED" }, {}, null],
  ["kgf-kadin-kooperatif", coop, { women_coop: true }, {}, { women_coop: false }, 5e5],
  ["kgf-savunma", {}, { defence_supplier: true }, {}, { defence_supplier: false }, 20e6],
  ["kgf-turizm", { primaryNaceCode: "I.55.10.02" }, { tourism_certificate: true }, {}, { tourism_certificate: false }, 15e6],
  ["kgf-firat", { primaryNaceCode: "I.55.10.02", provinceCode: "44" }, {}, { provinceCode: "34" }, {}, 50e6],
  ["kgf-yatirim", {}, {}, { primaryNaceCode: "G.47.11.02" }, {}, null],
  ["kgf-ihracat", {}, {}, { isExporter: false, exportRevenue: null }, {}, null],
  ["kgf-turwib", w, {}, { hasWomanFounder: false }, {}, null],
  ["kgf-turyib", y, {}, { hasYoungFounder: false }, {}, 85e6],
  ["kgf-tkyb", { employeeCount: 400 }, {}, { plannedInvestmentAmount: 1e6 }, {}, 500e6],
  ["kgf-gdp", yeni, { gdp_approved: true }, {}, { gdp_approved: false }, 1e6],
  ["kgf-refinansman", {}, { bank_debt_restructure: true }, { primaryNaceCode: "G.47.11.02" }, {}, 24e6],
  ["kgf-kadin-isletme", w, {}, yeni, {}, 5e6],
  ["kgf-kadin-genc-yeni", { ...yeni, ...w }, {}, { foundedAt: new Date("2015-01-01") }, {}, 1e6],
  ["kgf-ziraat-kadin-genc", w, {}, {}, { founder_share_pct: 30 }, 4e6],
  ["kgf-kadin-istihdam", {}, { women_share_under_35: true }, { primaryNaceCode: "J.62.01.01" }, {}, 20e6],
  ["kgf-aile-kadin", w, {}, { hasWomanFounder: false }, {}, 1e5],
  ["kgf-genciz", y, { founder_under_30: true }, {}, { founder_under_30: false }, 1.2e6],
  ["kgf-ilk-adim", y, { founder_under_30: true }, {}, { founder_under_30: false }, 1e6],
  ["kgf-genc-isi", { ...yeni, ...y }, {}, { primaryNaceCode: "G.47.11.02" }, {}, 3e6],
  ["kgf-sahis", { legalForm: "SAHIS", employeeCount: 3, annualRevenue: 10_000_000 }, {}, { annualRevenue: 10_000_001 }, {}, 4e5],
  ["kgf-mesleki", {}, { vocational_staff: true }, { employeeCount: 0 }, {}, 6e6],
  ["kgf-bmz", {}, { mixed_hire: true }, { provinceCode: "22" }, {}, 1.6e6],
  ["kgf-osb-yesil", {}, { need_green_project: true, osb_located: true }, {}, { osb_located: false }, 60e6],
  ["kgf-sifir-atik", {}, { need_green_project: true }, {}, { need_green_project: false }, 50e6],
  ["kgf-medikal", { primaryNaceCode: "C.32.50.01" }, {}, { primaryNaceCode: "C.29.32.01" }, {}, 5e6],
  ["kgf-meslek-sahibi", { primaryNaceCode: "G.47.73" }, {}, { primaryNaceCode: "G.47.11.02" }, {}, null],
  ["kgf-yesil-ihracat", {}, { net_exporter_green: true }, {}, { net_exporter_green: false }, 40e6],
  ["eximbank-reeskont", {}, {}, { isExporter: false, exportRevenue: null }, {}, null],
  ["eximbank-hazirlik", {}, {}, {}, loanNo, null],
  ["eximbank-e-ihracat", {}, { need_ecommerce_export: true }, {}, { need_ecommerce_export: false }, 5e5],
  ["eximbank-isletme", {}, {}, { isExporter: false, exportRevenue: null }, {}, null],
  ["eximbank-yatirim", {}, {}, { primaryNaceCode: "G.46.66.01" }, {}, null],
  ["eximbank-marka", {}, { need_foreign_promotion: true, need_brand_acquisition: false }, {}, { need_foreign_promotion: false }, null],
  ["eximbank-yesil", {}, { need_green_project: true, cbam_product: true }, {}, { cbam_product: false }, null],
  ["eximbank-ayb", { employeeCount: 3000 }, { need_green_project: true }, { employeeCount: 249 }, {}, null],
  ["eximbank-wings", w, { woman_entrepreneur_cert: true }, {}, { woman_entrepreneur_cert: false }, null],
  ["eximbank-sigorta", {}, loanNo, { isExporter: false, exportRevenue: null }, {}, null],
  ["tubitak-1505", {}, { need_rd_project: true, university_partner: true }, { legalForm: "SAHIS" }, {}, null],
  ["tubitak-1509", {}, { need_rd_project: true, foreign_rd_partner: true }, {}, { foreign_rd_partner: false }, null],
  ["tubitak-1702", {}, { need_patent_license: true }, { legalForm: "SAHIS" }, {}, 3e6],
  ["tubitak-1831", {}, { need_green_project: true }, { employeeCount: 400 }, {}, 279_000],
  ["kosgeb-yonde", {}, { need_consulting: true }, { employeeCount: 400 }, {}, 280_000],
  ["iskur-kipap", {}, { need_hire_youth_women: true }, { employeeCount: 1 }, {}, 97_500],
  ["iskur-mesleki-egitim-kursu", {}, { need_trainee: true }, { employeeCount: 4 }, {}, null],
  ["iskur-calisan-egitimi", {}, { need_trainee: true }, { employeeCount: 0 }, {}, null],
  ["ajans-oka-teknik-destek", { provinceCode: "55" }, { need_consulting: true }, { provinceCode: "16" }, {}, null],
  ["ajans-mevka-teknik-destek", { provinceCode: "42", primaryNaceCode: "J.62.01.01", ...yeni }, { need_consulting: true }, { foundedAt: new Date("2020-06-01") }, {}, null],
  ["ajans-ankaraka-kirsal", { provinceCode: "06", primaryNaceCode: "C.10.51" }, { need_consulting: true, ankara_outer_district: true }, {}, { ankara_outer_district: false }, null],
  ["enerji-vap", {}, { need_green_project: true, iso50001: true }, {}, { iso50001: false }, 12e6],
  ["sanayi-teknopark", { primaryNaceCode: "J.62.01.01" }, { need_rd_project: true, technopark: true }, {}, { technopark: false }, null],
  ["sanayi-ytak", { plannedInvestmentAmount: 200e6 }, { priority_product: true }, { plannedInvestmentAmount: 99e6 }, {}, 100e6],
  ["tarim-faiz-destekli-kredi", cift, {}, { primaryNaceCode: "C.29.32.01" }, {}, null],
  ["ticaret-ticaret-heyeti", {}, { need_market_research: true }, { primaryNaceCode: "J.62.01.01" }, {}, null],
  ["ticaret-ur-ge", {}, { need_market_project: true }, { legalForm: "SAHIS" }, {}, null],
  ["ticaret-tasarimci-sirket", { primaryNaceCode: "M.74.10" }, { designer_owned: true }, {}, { designer_owned: false }, 24_656_061],
  ["ticaret-dahilde-isleme", {}, { imports_inputs: true }, {}, { imports_inputs: false }, null],
  ["kultur-sponsorluk", {}, { need_sponsorship: true }, {}, { need_sponsorship: false }, null],
  ["ticaret-sirket-marka-alim", {}, { need_brand_acquisition: true }, { legalForm: "SAHIS" }, {}, 22.5e6],
  ["tubitak-1602", {}, { need_foreign_patent: true }, {}, { need_foreign_patent: false }, 295_000],
];

describe("Yeni programlar", () => {
  it("66 programın hepsi sınanıyor", () => {
    expect(new Set(T.map((t) => t[0])).size).toBe(66);
  });
  it.each(T)("%s", (file, ok, okE, bad, badE, max) => {
    const r = run(file, ok, okE);
    expect([r.status, r.estimatedSupport.max]).toEqual(["ELIGIBLE", max]);
    expect(r.callStatus).not.toBe("CLOSED");
    expect(run(file, { ...ok, ...bad }, { ...okE, ...badE }).status).toBe("NOT_ELIGIBLE");
  });
});

describe("Ölçeğe ve tutara göre tek kalem", () => {
  it("TKYB: KOBİ 150 milyon, büyük işletme 500 milyon", () => expect(run("kgf-tkyb").estimatedSupport.max).toBe(150e6));
  it("1702: büyük şirkette 2,4 milyon", () => expect(run("tubitak-1702", { employeeCount: 400 }, { need_patent_license: true }).estimatedSupport.max).toBe(2.4e6));
  it("VAP üst sınırı 27.092.663 TL", () => expect(run("enerji-vap", { plannedInvestmentAmount: 200e6 }, { need_green_project: true, iso50001: true }).estimatedSupport.max).toBe(27_092_663));
  it("YTAK: 1 milyar TL'den itibaren 5 milyar TL sınırı", () => {
    const b = run("sanayi-ytak", { plannedInvestmentAmount: 1e9 }, { priority_product: true });
    expect([b.benefits.length, b.estimatedSupport.max]).toEqual([1, 5e9]);
  });
  it("Genç erkek girişimciye yalnız 500 bin TL kalemi", () => expect(run("kgf-kadin-genc-yeni", { ...yeni, ...y }).estimatedSupport.max).toBe(5e5));
});

it("Yalnız kredi programını ilgilendiren soru ayrı işaretlenir", () => {
  const f = (name: string): ExtraFieldDef => ({ name, label: name, dataType: "BOOLEAN", unit: null, description: null });
  const item = (file: string, e: Record<string, unknown>) => ({ ...run(file, {}, e), program: { supportTypes: loadProgram(`${file}.json`).supportTypes } }) as unknown as MatchResultItem;
  const qs = followUpQuestions([item("kgf-savunma", {}), item("enerji-vap", { need_green_project: true })], [f("defence_supplier"), f("iso50001")], INITIAL_STATE);
  expect(qs.map((q) => [q.name, !!q.creditOnly])).toEqual([["defence_supplier", true], ["iso50001", false]]);
});

it("Altı aydan uzak son günde yıl da yazar", () => {
  const call = (closesAt: string) => [{ title: null, note: null, isContinuous: false, opensAt: null, closesAt }];
  const now = Date.parse("2026-12-22T12:00:00+03:00");
  expect(callText(callInfo(call("2027-12-31T20:59:59Z"), now))).toBe("Son gün 31 Aralık 2027");
  expect(callText(callInfo(call("2026-12-31T20:59:59Z"), now))).toBe("Son gün 31 Aralık");
});

describe("Form sayacı", () => {
  const defs = (JSON.parse(fs.readFileSync("prisma/data/facts.json", "utf8")).facts as { key: string; dataType: string; label: string }[])
    .filter((f) => f.key.startsWith("extra."))
    .map((f): ExtraFieldDef => ({ name: f.key.slice(6), label: f.label, dataType: f.dataType, unit: null, description: null }));
  const programs = fs.readdirSync("prisma/data/programs").map(loadProgram);
  const count = (s: Partial<WizardState>, step: number) => {
    const c = toCountPayload({ ...INITIAL_STATE, ...s }, step, defs);
    const profile = { ...c, foundedAt: c.foundedAt ? new Date(`${c.foundedAt}T00:00:00Z`) : null } as CompanyProfile;
    return programs.filter((p) => isPossible(evaluateProgramMatch(profile, p, ctx))).length;
  };
  const basics = { legalForm: "LIMITED", provinceCode: "22", primaryNaceCode: "J.62.01.01", foundedAt: "2025-06-01" };
  it("boş formda tüm programlar, her yanıtta aynı kalır ya da azalır", () => {
    const seq = [count({}, 1), count({ legalForm: "LIMITED" }, 1), count({ legalForm: "LIMITED", provinceCode: "22" }, 1), count(basics, 1), count({ ...basics, employeeCount: "6", annualRevenue: "4500000" }, 2)];
    expect(seq[0]).toBe(programs.length);
    expect(seq).toEqual([...seq].sort((a, b) => b - a));
    expect(seq.at(-1)).toBeLessThan(seq[0]);
  });
  it("planlarda işaretledikçe artar", () => {
    const f = { ...basics, employeeCount: "6", annualRevenue: "4500000" };
    expect(count({ ...f, extra: { need_rd_project: "true" } }, 3)).toBeGreaterThan(count(f, 3));
  });
});
