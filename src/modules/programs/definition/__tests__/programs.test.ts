// Mevzuat testleri: prisma/data/programs/*.json tanımlarını DB'ye yazmadan doğrudan motora verir.
// Bir JSON'u değiştirdiğinizde bu testler, beklenen firma senaryolarının hâlâ doğru sonuç verdiğini doğrular.

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildFacts, evaluateProgram, type CompanyInput, type EvalContext, type FactReferences } from "@/modules/eligibility";
import { INVESTMENT_REGIONS, PROVINCES, SME_THRESHOLDS } from "../../../../../prisma/seed/reference";
import { definitionToRuleSetDTO, ruleSetHash } from "../normalize";
import { formatIssues, programDefinitionSchema, type ProgramDefinition } from "../schema";

const DATA = path.join(process.cwd(), "prisma/data");
const readJson = (f: string) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const NOW = new Date("2026-12-21T12:00:00Z");

// Gerçek referans verilerden motor bağlamı
const codeByName = new Map(PROVINCES.map(([c, n]) => [n, c]));
const REFS: FactReferences = {
  regionByProvince: Object.fromEntries(
    Object.entries(INVESTMENT_REGIONS).flatMap(([r, names]) => names.map((n) => [codeByName.get(n)!, Number(r)])),
  ),
  smeThresholds: SME_THRESHOLDS.rows.map((t) => ({ ...t })),
};
const CTX: EvalContext = {
  lists: Object.fromEntries(
    (readJson("reference-lists.json").lists as { code: string; items: { value: string }[] }[]).map((l) => [l.code, l.items.map((i) => i.value)]),
  ),
  factTypes: Object.fromEntries((readJson("facts.json").facts as { key: string; dataType: string }[]).map((f) => [f.key, f.dataType])),
};

function load(file: string): ProgramDefinition {
  const r = programDefinitionSchema.safeParse(readJson(`programs/${file}`));
  if (!r.success) throw new Error(formatIssues(r.error).join("\n"));
  return r.data;
}

const base: CompanyInput = {
  legalForm: "LIMITED",
  provinceCode: "22", // Edirne → 2. bölge
  primaryNaceCode: "C.25.62.01",
  foundedAt: new Date("2024-04-10"),
  employeeCount: 18,
  annualRevenue: 42_000_000,
  balanceSheetTotal: null,
  isExporter: false,
  exportRevenue: null,
  hasWomanFounder: true,
  hasYoungFounder: false,
  plannedInvestmentAmount: 2_400_000,
  extraFacts: {},
};

const run = (def: ProgramDefinition, c: Partial<CompanyInput>) =>
  evaluateProgram(definitionToRuleSetDTO(def), buildFacts({ ...base, ...c }, REFS, NOW), CTX, {}, NOW);
const failing = (r: ReturnType<typeof run>) => r.checks.filter((c) => c.severity !== "SCORING" && c.outcome !== "PASS").map((c) => c.label);

describe("tanım dosyaları", () => {
  const files = fs.readdirSync(path.join(DATA, "programs")).filter((f) => f.endsWith(".json"));

  it.each(files)("%s şemaya uygun", (f) => {
    expect(() => load(f)).not.toThrow();
  });

  it("kurallarda kullanılan her alan sözlükte tanımlı", () => {
    const known = new Set(Object.keys(CTX.factTypes!));
    for (const f of files) {
      const used = JSON.stringify(readJson(`programs/${f}`)).match(/"fact":\s*"([^"]+)"/g) ?? [];
      for (const u of used) expect(known, `${f}: ${u}`).toContain(u.split('"')[3]);
    }
  });
});

describe("şema doğrulaması hatalı tanımları reddeder", () => {
  const minimal = (eligibilityItems: unknown[]) => ({
    code: "TEST-1", slug: "test", name: "Test programı", institution: "KOSGEB", summary: "Test amaçlı program tanımı",
    supportTypes: ["HIBE"], eligibility: { type: "group", logic: "all", items: eligibilityItems },
  });
  const errors = (raw: unknown) => {
    const r = programDefinitionSchema.safeParse(raw);
    return r.success ? [] : formatIssues(r.error);
  };

  it("between için sayı çifti ister", () => {
    const e = errors(minimal([{ type: "rule", fact: "company.employee_count", operator: "between", value: ["a", 5], label: "Çalışan", messages: { fail: "Hatalı aralık" } }]));
    expect(e.join()).toContain("[alt, üst]");
  });
  it("eleyici kuralda kullanıcı mesajı ister", () => {
    const e = errors(minimal([{ type: "rule", fact: "company.is_sme", operator: "is_true", label: "KOBİ" }]));
    expect(e.join()).toContain("mesaj zorunlu");
  });
  it("değer almayan operatöre değer verilmesini reddeder", () => {
    const e = errors(minimal([{ type: "rule", fact: "company.is_sme", operator: "is_true", value: true, label: "KOBİ", messages: { fail: "KOBİ değil" } }]));
    expect(e.join()).toContain("değer almaz");
  });
  it("VEYA grubunda grup mesajı ister", () => {
    const e = errors(minimal([{ type: "group", logic: "any", items: [{ type: "rule", fact: "company.is_sme", operator: "is_true", label: "KOBİ", messages: { fail: "x y z" } }] }]));
    expect(e.join()).toContain("grup mesajı zorunlu");
  });
  it("bilinmeyen operatörü reddeder", () => {
    const e = errors(minimal([{ type: "rule", fact: "company.is_sme", operator: "equals", label: "KOBİ", messages: { fail: "KOBİ değil" } }]));
    expect(e.length).toBeGreaterThan(0);
  });
});

describe("KOSGEB GDP – İş Geliştirme Desteği", () => {
  const def = load("kosgeb-gdp-is-gelistirme.json");
  const complete = { founder_share_pct: 60, kosgeb_registered: true, kosgeb_gdp_used: false, advanced_entrepreneur_training: true, founder_sole_representative: true };

  it("tüm şartları sağlayan imalat firması uygun", () => {
    expect(run(def, { extraFacts: complete }).status).toBe("ELIGIBLE");
  });

  it("eğitim ve yetki bilgisi eksikse kısmen uygun", () => {
    const r = run(def, { extraFacts: { founder_share_pct: 60, kosgeb_registered: true, kosgeb_gdp_used: false } });
    expect(r.status).toBe("PARTIAL");
    expect(failing(r)).toEqual(["İleri girişimcilik eğitimi", "Girişimci işletmenin tek yetkilisi"]);
  });

  it("3 yaşını geçen firma uygun değil", () => {
    const r = run(def, { foundedAt: new Date("2023-11-01"), extraFacts: complete });
    expect(r.status).toBe("INELIGIBLE");
    expect(failing(r)).toContain("Kuruluştan itibaren en fazla 3 yıl");
  });

  it("perakende sektörü uygun değil, yazılım uygun", () => {
    expect(run(def, { primaryNaceCode: "G.47.91.14", extraFacts: complete }).status).toBe("INELIGIBLE");
    expect(run(def, { primaryNaceCode: "J.62.01.01", extraFacts: complete }).status).toBe("ELIGIBLE");
  });

  it("girişimci payı %50 altındaysa uygun değil", () => {
    expect(run(def, { extraFacts: { ...complete, founder_share_pct: 40 } }).status).toBe("INELIGIBLE");
  });

  it("destek: %80 oran, kadın girişimcide üst limit 2,5 milyon", () => {
    const small = run(def, { plannedInvestmentAmount: 2_400_000, extraFacts: complete }).benefit.lines[0];
    expect(small).toMatchObject({ min: 1_920_000, max: 1_920_000 });
    const big = run(def, { plannedInvestmentAmount: 5_000_000, extraFacts: complete }).benefit.lines[0];
    expect(big).toMatchObject({ min: 2_500_000, max: 2_500_000 });
  });

  it("öncelikli grup değilse üst limit 2,25 milyon ve faiz desteği gösterilmez", () => {
    const r = run(def, { hasWomanFounder: false, hasYoungFounder: false, plannedInvestmentAmount: 5_000_000, extraFacts: { ...complete, disabled_or_veteran_founder: false } });
    expect(r.benefit.lines.map((l) => [l.name, l.max])).toEqual([["İş Geliştirme Desteği", 2_250_000]]);
  });

  it("çağrı Ekim 2026'da kapandı", () => {
    expect(run(def, { extraFacts: complete }).callStatus).toBe("CLOSED");
  });
});

describe("Yatırım Teşvik Belgesi (9903)", () => {
  const def = load("ytb-9903-bolgesel.json");

  it("Edirne (2. bölge): 8 milyon yetmez, 12 milyon yeter", () => {
    expect(run(def, { plannedInvestmentAmount: 8_000_000 }).status).toBe("INELIGIBLE");
    expect(run(def, { plannedInvestmentAmount: 12_000_000 }).status).toBe("ELIGIBLE");
  });

  it("Kırklareli (3. bölge): 6 milyon yeter ve 2 yıl SGK desteği", () => {
    const r = run(def, { provinceCode: "39", plannedInvestmentAmount: 6_000_000 });
    expect(r.status).toBe("ELIGIBLE");
    expect(r.benefit.lines.map((l) => l.name)).toContain("Sigorta primi işveren hissesi desteği – 2 yıl");
  });

  it("Şanlıurfa (6. bölge): 12 yıl SGK ve işçi hissesi desteği", () => {
    const names = run(def, { provinceCode: "63", plannedInvestmentAmount: 6_000_000 }).benefit.lines.map((l) => l.name);
    expect(names).toContain("Sigorta primi işveren hissesi desteği – 12 yıl");
    expect(names).toContain("Sigorta primi (işçi hissesi) desteği");
    expect(names.filter((n) => n.startsWith("Sigorta primi işveren"))).toHaveLength(1);
  });

  it("perakende yatırımı teşvik dışı", () => {
    expect(run(def, { primaryNaceCode: "G.47.11.02", plannedInvestmentAmount: 20_000_000 }).status).toBe("INELIGIBLE");
  });

  it("yatırım tutarı bilinmiyorsa kısmen uygun (elenmez)", () => {
    const r = run(def, { plannedInvestmentAmount: null });
    expect(r.status).toBe("PARTIAL");
    expect(r.checks.find((c) => c.kind === "group")?.outcome).toBe("UNKNOWN");
  });
});

describe("Ticaret Bakanlığı – Yurt Dışı Fuar Desteği", () => {
  const def = load("ticaret-yurt-disi-fuar.json");

  it("ihracatçı birliğine üye limited şirket uygun", () => {
    expect(run(def, { primaryNaceCode: "G.46.66.01", extraFacts: { need_foreign_fair: true, exporter_association_member: true } }).status).toBe("ELIGIBLE");
  });

  it("imalatçı şahıs işletmesi üretici sıfatıyla uygun", () => {
    expect(run(def, { legalForm: "SAHIS", extraFacts: { need_foreign_fair: true } }).status).toBe("ELIGIBLE");
  });

  it("imalatçı olmayan şahıs işletmesi kısmen uygun (tamamlanabilir)", () => {
    const r = run(def, { legalForm: "SAHIS", primaryNaceCode: "G.46.66.01", extraFacts: { need_foreign_fair: true, exporter_association_member: true } });
    expect(r.status).toBe("PARTIAL");
    expect(r.checks.find((c) => c.kind === "group")?.message).toContain("ihracatçı birliğine üye şirketler");
  });

  it("toplam tahmin yalnızca sektörel fuar limitini içerir", () => {
    const r = run(def, { extraFacts: { need_foreign_fair: true, exporter_association_member: true } });
    expect(r.benefit.totalMax).toBe(1_231_848);
  });
});

describe("versiyonlama özeti", () => {
  it("içerik değişmezse aynı, kural değişirse farklı", () => {
    const def = load("ytb-9903-bolgesel.json");
    const copy = structuredClone(def);
    expect(ruleSetHash(copy)).toBe(ruleSetHash(def));
    copy.name = "Sadece isim değişti";
    expect(ruleSetHash(copy)).toBe(ruleSetHash(def));
    (copy.eligibility.items[1] as { value: unknown }).value = "BASKA_LISTE";
    expect(ruleSetHash(copy)).not.toBe(ruleSetHash(def));
  });
});
