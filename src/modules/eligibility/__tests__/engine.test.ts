import { describe, expect, it } from "vitest";
import {
  ageInYears,
  buildFacts,
  callStatus,
  computeSmeScale,
  estimateBenefit,
  evaluateCondition,
  evaluateProgram,
  FACT_KEYS,
  rankEvaluations,
  type CompanyInput,
  type FactReferences,
  type RuleSetDTO,
} from "../index";

const NOW = new Date("2026-12-21T12:00:00Z");

const REFS: FactReferences = {
  regionByProvince: { "34": 1, "22": 2, "63": 6 },
  smeThresholds: [
    { scale: "MIKRO", maxEmployees: 9, maxRevenue: 10_000_000, maxBalance: 10_000_000 },
    { scale: "KUCUK", maxEmployees: 49, maxRevenue: 100_000_000, maxBalance: 100_000_000 },
    { scale: "ORTA", maxEmployees: 249, maxRevenue: 1_000_000_000, maxBalance: 1_000_000_000 },
  ],
};

const CTX = { lists: { DESTEKLENMEYEN: ["K", "L.68", "G.47.30"] }, factTypes: { "company.nace": "NACE" } };

function company(overrides: Partial<CompanyInput> = {}): CompanyInput {
  return {
    legalForm: "LIMITED",
    provinceCode: "22",
    primaryNaceCode: "C.25.62.01",
    foundedAt: new Date("2023-03-15"),
    employeeCount: 12,
    annualRevenue: 30_000_000,
    balanceSheetTotal: null,
    isExporter: false,
    exportRevenue: null,
    hasWomanFounder: true,
    hasYoungFounder: false,
    plannedInvestmentAmount: 2_000_000,
    ...overrides,
  };
}

/** Örnek program: KOBİ olmalı (eleyici), en az 1 yaşında (eleyici),
 *  destek dışı sektörde olmamalı (eleyici), VEYA grubu: ihracatçı ya da kadın girişimci (tamamlanabilir),
 *  puan: 2. bölge ve üzeri. */
function sampleRuleSet(): RuleSetDTO {
  return {
    id: "rs1",
    programId: "p1",
    groups: [
      { id: "root", parentGroupId: null, logic: "ALL", severity: "BLOCKING" },
      {
        id: "any1",
        parentGroupId: "root",
        logic: "ANY",
        severity: "FIXABLE",
        label: "İhracatçı veya kadın girişimci",
        messageFail: "Firma ihracatçı ya da kadın girişimci olmalı.",
      },
    ],
    rules: [
      {
        id: "r1", groupId: "root", factKey: FACT_KEYS.isSme, operator: "IS_TRUE",
        severity: "BLOCKING", weight: 2, label: "KOBİ olmak", messageFail: "KOBİ değil.",
      },
      {
        id: "r2", groupId: "root", factKey: FACT_KEYS.ageYears, operator: "GTE", value: 1,
        severity: "BLOCKING", weight: 1, label: "En az 1 yıllık firma", messageFail: "Firma 1 yaşından küçük.",
      },
      {
        id: "r3", groupId: "root", factKey: FACT_KEYS.nace, operator: "NOT_IN_LIST", value: "DESTEKLENMEYEN",
        severity: "BLOCKING", weight: 1, label: "Desteklenen sektör", messageFail: "Sektör destek dışı.",
      },
      {
        id: "r4", groupId: "any1", factKey: FACT_KEYS.isExporter, operator: "IS_TRUE",
        severity: "FIXABLE", weight: 1, label: "İhracatçı", messageFail: "-",
      },
      {
        id: "r5", groupId: "any1", factKey: FACT_KEYS.womanFounder, operator: "IS_TRUE",
        severity: "FIXABLE", weight: 1, label: "Kadın girişimci", messageFail: "-",
      },
      {
        id: "r6", groupId: "root", factKey: FACT_KEYS.region, operator: "GTE", value: 2,
        severity: "SCORING", weight: 1, label: "Gelişmekte olan bölge", messageFail: "1. bölgede.",
      },
    ],
    benefits: [
      {
        id: "b1", name: "Makine desteği", kind: "HIBE", calcType: "RATE_CAPPED",
        baseFactKey: FACT_KEYS.investmentAmount, rate: 0.5, maxAmount: 1_500_000, countsInTotal: true,
        modifiers: [
          {
            label: "Kadın girişimci +%10",
            condition: { factKey: FACT_KEYS.womanFounder, operator: "IS_TRUE" },
            rateDelta: 0.1, maxDelta: 300_000,
          },
        ],
      },
      {
        id: "b2", name: "Danışmanlık", kind: "HIBE", calcType: "FIXED", maxAmount: 100_000,
        countsInTotal: true, modifiers: [],
      },
      {
        id: "b3", name: "Vergi indirimi", kind: "VERGI", calcType: "INFO_ONLY",
        countsInTotal: true, modifiers: [],
      },
    ],
    documents: [
      { documentId: "d1", code: "VERGI_LEVHASI", name: "Vergi levhası", isMandatory: true, stage: "BASVURU" },
      {
        documentId: "d2", code: "ESNAF_SICIL", name: "Esnaf sicil kaydı", isMandatory: true, stage: "BASVURU",
        condition: { factKey: FACT_KEYS.legalForm, operator: "EQ", value: "SAHIS" },
      },
      { documentId: "d3", code: "SGK_BORCU_YOK", name: "SGK borcu yoktur yazısı", isMandatory: true, stage: "ODEME" },
    ],
    calls: [{ opensAt: null, closesAt: null, isContinuous: true }],
  };
}

const run = (c: CompanyInput, docs: Record<string, "VAR" | "YOK" | "SURESI_DOLMUS"> = {}) =>
  evaluateProgram(sampleRuleSet(), buildFacts(c, REFS, NOW), CTX, docs, NOW);

describe("türetilmiş alanlar", () => {
  it("firma yaşını gün hassasiyetiyle hesaplar", () => {
    const age = (d: string, now = NOW) => ageInYears(new Date(d), now);
    expect(age("2023-12-22")).toBeLessThan(3); // 3. yıldönümüne 1 gün var
    expect(age("2023-12-21")).toBe(3); // yıldönümü günü
    expect(age("2023-12-20")).toBeGreaterThan(3); // 1 gün geçmiş: "en fazla 3 yıl" aşılır
    expect(age("2026-12-21")).toBe(0);
    expect(age("2026-12-22")).toBeNull(); // gelecekteki tarih geçersiz
    expect(age("2024-02-29", new Date("2025-02-28T12:00:00Z"))).toBeLessThan(1);
    expect(age("2024-02-29", new Date("2025-03-01T12:00:00Z"))).toBe(1);
    expect(ageInYears(null, NOW)).toBeNull();
  });

  it("firma yaşında Türkiye takvim gününü esas alır", () => {
    // UTC'de 20 Aralık 22:30, Türkiye'de 21 Aralık 01:30
    expect(ageInYears(new Date("2023-12-21"), new Date("2026-12-20T22:30:00Z"))).toBe(3);
  });

  it("KOBİ ölçeğini ciro VEYA bilançoya göre belirler", () => {
    expect(computeSmeScale(company({ employeeCount: 5, annualRevenue: 8e6 }), REFS.smeThresholds).scale).toBe("MIKRO");
    expect(computeSmeScale(company({ employeeCount: 30, annualRevenue: 80e6 }), REFS.smeThresholds).scale).toBe("KUCUK");
    // Ciro küçük ölçek sınırını aşıyor ama bilanço altında → yine küçük
    expect(
      computeSmeScale(company({ employeeCount: 30, annualRevenue: 150e6, balanceSheetTotal: 90e6 }), REFS.smeThresholds).scale,
    ).toBe("KUCUK");
    expect(computeSmeScale(company({ employeeCount: 400 }), REFS.smeThresholds)).toEqual({ scale: "BUYUK", isSme: false });
  });

  it("ölçek belirsizse null döner ama KOBİ olduğu kesinse isSme=true", () => {
    // Ciro küçük sınırını aşıyor, bilanço bilinmiyor → küçük mü orta mı belirsiz; KOBİ olduğu kesin
    const r = computeSmeScale(company({ employeeCount: 30, annualRevenue: 150e6, balanceSheetTotal: null }), REFS.smeThresholds);
    expect(r).toEqual({ scale: null, isSme: true });
  });

  it("çalışan sayısı yoksa ölçek bilinmez", () => {
    expect(computeSmeScale(company({ employeeCount: null }), REFS.smeThresholds)).toEqual({ scale: null, isSme: null });
  });

  it("ili teşvik bölgesine çevirir", () => {
    expect(buildFacts(company({ provinceCode: "63" }), REFS, NOW)[FACT_KEYS.region]).toBe(6);
    expect(buildFacts(company({ provinceCode: "99" }), REFS, NOW)[FACT_KEYS.region]).toBeNull();
  });
});

describe("operatörler", () => {
  const facts = buildFacts(company(), REFS, NOW);
  it("eksik veri her operatörde UNKNOWN döner", () => {
    expect(evaluateCondition({ factKey: FACT_KEYS.exportRevenue, operator: "GTE", value: 1 }, facts, CTX)).toBe("UNKNOWN");
    expect(evaluateCondition({ factKey: FACT_KEYS.exportRevenue, operator: "EXISTS" }, facts, CTX)).toBe("UNKNOWN");
    expect(evaluateCondition({ factKey: FACT_KEYS.employeeCount, operator: "EXISTS" }, facts, CTX)).toBe("PASS");
  });
  it("tipi yanlış veri firmayı elemez, UNKNOWN döner", () => {
    const bad = { a: "true", n: "abc", x: NaN, b: true };
    expect(evaluateCondition({ factKey: "a", operator: "IS_TRUE" }, bad, CTX)).toBe("UNKNOWN");
    expect(evaluateCondition({ factKey: "a", operator: "IS_FALSE" }, bad, CTX)).toBe("UNKNOWN");
    expect(evaluateCondition({ factKey: "n", operator: "GTE", value: 1 }, bad, CTX)).toBe("UNKNOWN");
    expect(evaluateCondition({ factKey: "x", operator: "LTE", value: 1 }, bad, CTX)).toBe("UNKNOWN");
    expect(evaluateCondition({ factKey: "b", operator: "BETWEEN", value: [0, 2] }, bad, CTX)).toBe("UNKNOWN");
  });
  it("NACE kodu önekten kısaysa karar vermez", () => {
    const check = (code: string, operator: "NACE_PREFIX_IN" | "NACE_PREFIX_NOT_IN" | "NOT_IN_LIST", value: unknown) =>
      evaluateCondition({ factKey: FACT_KEYS.nace, operator, value }, { [FACT_KEYS.nace]: code }, CTX);
    expect(check("L", "NOT_IN_LIST", "DESTEKLENMEYEN")).toBe("UNKNOWN");
    expect(check("L.68", "NOT_IN_LIST", "DESTEKLENMEYEN")).toBe("FAIL");
    expect(check("C.30", "NACE_PREFIX_IN", ["C.30.1"])).toBe("UNKNOWN");
    expect(check("C.30", "NACE_PREFIX_NOT_IN", ["C.30.1"])).toBe("UNKNOWN");
    expect(check("C.31", "NACE_PREFIX_IN", ["C.30.1"])).toBe("FAIL");
    expect(check("C.31", "NACE_PREFIX_IN", [""])).toBe("FAIL"); // boş önek hiçbir şeyle eşleşmez
  });
  it("NACE önek eşleşmesi noktalı/noktasız yazımdan bağımsızdır", () => {
    expect(evaluateCondition({ factKey: FACT_KEYS.nace, operator: "NACE_PREFIX_IN", value: ["C.25"] }, facts, CTX)).toBe("PASS");
    expect(evaluateCondition({ factKey: FACT_KEYS.nace, operator: "NACE_PREFIX_IN", value: ["C26"] }, facts, CTX)).toBe("FAIL");
  });
  it("adlandırılmış listeye bakar, liste yoksa UNKNOWN", () => {
    const retail = buildFacts(company({ primaryNaceCode: "G.47.30.01" }), REFS, NOW);
    expect(evaluateCondition({ factKey: FACT_KEYS.nace, operator: "IN_LIST", value: "DESTEKLENMEYEN" }, retail, CTX)).toBe("PASS");
    expect(evaluateCondition({ factKey: FACT_KEYS.nace, operator: "IN_LIST", value: "YOK_BOYLE" }, retail, CTX)).toBe("UNKNOWN");
  });
  it("BETWEEN sınırları dahildir", () => {
    expect(evaluateCondition({ factKey: FACT_KEYS.employeeCount, operator: "BETWEEN", value: [12, 20] }, facts, CTX)).toBe("PASS");
  });
});

describe("sınıflandırma", () => {
  it("tüm koşulları sağlayan firma Uygun", () => {
    const r = run(company());
    expect(r.status).toBe("ELIGIBLE");
    expect(r.score).toBe(100);
  });

  it("eleyici kural kalırsa Uygun Değil", () => {
    const r = run(company({ employeeCount: 400 }));
    expect(r.status).toBe("INELIGIBLE");
    expect(r.checks.find((c) => c.id === "r1")?.message).toBe("KOBİ değil.");
  });

  it("destek dışı sektör eler", () => {
    expect(run(company({ primaryNaceCode: "K.64.19" })).status).toBe("INELIGIBLE");
  });

  it("eleyici kuralda bilgi eksikse Kısmen Uygun (Uygun Değil değil)", () => {
    const r = run(company({ foundedAt: null }));
    expect(r.status).toBe("PARTIAL");
    const age = r.checks.find((c) => c.id === "r2");
    expect(age?.outcome).toBe("UNKNOWN");
    expect(age?.message).toContain("bilgi eksik");
  });

  it("VEYA grubunun bir dalı yeterli", () => {
    expect(run(company({ hasWomanFounder: false, isExporter: true })).status).toBe("ELIGIBLE");
  });

  it("tamamlanabilir VEYA grubu kalırsa Kısmen Uygun ve grup mesajı döner", () => {
    const r = run(company({ hasWomanFounder: false, isExporter: false }));
    expect(r.status).toBe("PARTIAL");
    expect(r.checks.find((c) => c.id === "any1")?.message).toBe("Firma ihracatçı ya da kadın girişimci olmalı.");
  });

  it("puan kuralı statüyü değiştirmez, sadece skoru düşürür", () => {
    const r = run(company({ provinceCode: "34" }));
    expect(r.status).toBe("ELIGIBLE");
    expect(r.score).toBe(80);
  });

  it("tek kök grup yoksa hata verir", () => {
    const rs = sampleRuleSet();
    rs.groups.push({ id: "root2", parentGroupId: null, logic: "ALL", severity: "BLOCKING" });
    expect(() => evaluateProgram(rs, buildFacts(company(), REFS, NOW), CTX, {}, NOW)).toThrow(/kök grup/);
  });

  it("var olmayan gruba bağlı kural sessizce atlanmaz", () => {
    const rs = sampleRuleSet();
    rs.rules[0].groupId = "yok";
    expect(() => evaluateProgram(rs, buildFacts(company(), REFS, NOW), CTX, {}, NOW)).toThrow(/KOBİ olmak/);
  });

  it("VEYA grubunda yalnızca kararı bekleten alanları eksik sayar", () => {
    const rs = sampleRuleSet();
    // Bölge şartı kaldığı için bu dal kapanmıştır; içindeki genç girişimci bilgisi artık istenmez
    rs.groups.push({ id: "all1", parentGroupId: "any1", logic: "ALL", severity: "BLOCKING" });
    rs.rules.push(
      { id: "r7", groupId: "all1", factKey: FACT_KEYS.region, operator: "EQ", value: 6, severity: "BLOCKING", weight: 1, label: "6. bölge", messageFail: "-" },
      { id: "r8", groupId: "all1", factKey: FACT_KEYS.youngFounder, operator: "IS_TRUE", severity: "BLOCKING", weight: 1, label: "Genç", messageFail: "-" },
    );
    const facts = buildFacts(company({ hasWomanFounder: null, hasYoungFounder: null }), REFS, NOW);
    const group = evaluateProgram(rs, facts, CTX, {}, NOW).checks.find((c) => c.id === "any1")!;
    expect(group.outcome).toBe("UNKNOWN");
    expect(group.unknownFacts).toEqual([FACT_KEYS.womanFounder]);
  });

  it("puan şartlarından oluşan VEYA grubu gerçekten hesaplanır", () => {
    const rs = sampleRuleSet();
    rs.groups[1].severity = "SCORING";
    rs.rules.filter((r) => r.groupId === "any1").forEach((r) => (r.severity = "SCORING"));
    const group = (o: Partial<CompanyInput>) => evaluateProgram(rs, buildFacts(company(o), REFS, NOW), CTX, {}, NOW).checks.find((c) => c.id === "any1")!.outcome;
    expect(group({ hasWomanFounder: false, isExporter: false })).toBe("FAIL");
    expect(group({ hasWomanFounder: true })).toBe("PASS");
  });
});

describe("tahmini tutar", () => {
  it("oran + koşullu artış + üst limit uygular", () => {
    const r = run(company({ plannedInvestmentAmount: 2_000_000 }));
    const line = r.benefit.lines.find((l) => l.id === "b1")!;
    // 2M × %60 = 1.2M, limit 1.8M → 1.2M
    expect(line.min).toBe(1_200_000);
    expect(line.max).toBe(1_200_000);
    expect(line.appliedModifiers).toEqual(["Kadın girişimci +%10"]);
    expect(r.benefit.totalMin).toBe(1_300_000); // + danışmanlık 100k, vergi bilgi amaçlı
  });

  it("üst limiti aşmaz", () => {
    const line = run(company({ plannedInvestmentAmount: 10_000_000 })).benefit.lines[0];
    expect(line.max).toBe(1_800_000);
  });

  it("bilinmeyen koşullu artış aralık üretir", () => {
    const line = run(company({ hasWomanFounder: null, isExporter: true })).benefit.lines[0];
    expect(line.min).toBe(1_000_000); // %50
    expect(line.max).toBe(1_200_000); // %60
    expect(line.possibleModifiers).toEqual(["Kadın girişimci +%10"]);
  });

  it("yatırım tutarı yoksa sadece üst limit gösterir ve toplam eksik işaretlenir", () => {
    const e = estimateBenefit(sampleRuleSet().benefits, buildFacts(company({ plannedInvestmentAmount: null }), REFS, NOW), CTX);
    expect(e.lines[0]).toMatchObject({ min: null, max: 1_800_000 });
    expect(e.complete).toBe(false);
    expect(e.totalMax).toBe(1_900_000);
  });
});

describe("tutarın kesinliği ve birbirini dışlayan kalemler", () => {
  const isSme = (operator: "IS_TRUE" | "IS_FALSE") => ({ factKey: FACT_KEYS.isSme, operator });
  const fixed = (id: string, maxAmount: number, condition?: ReturnType<typeof isSme>) => ({ id, name: id, kind: "HIBE", calcType: "FIXED" as const, maxAmount, countsInTotal: true, modifiers: [], condition });

  it("ölçek bilinmiyorsa KOBİ ve büyük işletme limitleri toplanmaz", () => {
    const e = estimateBenefit([fixed("kobi", 38, isSme("IS_TRUE")), fixed("buyuk", 34, isSme("IS_FALSE")), fixed("ortak", 5)], { [FACT_KEYS.isSme]: null }, CTX);
    expect(e).toMatchObject({ totalMin: 39, totalMax: 43, complete: false });
  });

  it("toplama giren kalem yoksa ya da kalem koşula bağlıysa tutar kesin sayılmaz", () => {
    const info = { id: "v", name: "Vergi", kind: "VERGI", calcType: "INFO_ONLY" as const, countsInTotal: true, modifiers: [] };
    expect(estimateBenefit([info], {}, CTX).complete).toBe(false);
    expect(estimateBenefit([fixed("k", 10, isSme("IS_TRUE"))], {}, CTX).complete).toBe(false);
    expect(estimateBenefit([fixed("k", 10)], {}, CTX).complete).toBe(true);
  });

  it("azaltan koşul ve %100'ü aşan oran aralığı bozmaz", () => {
    const b = { ...fixed("b", 1000), calcType: "RATE_CAPPED" as const, baseFactKey: "t", rate: 0.9, modifiers: [
      { label: "eksi", condition: isSme("IS_FALSE"), rateDelta: -0.2 },
      { label: "artı", condition: { factKey: "x", operator: "IS_TRUE" as const }, rateDelta: 0.3 },
    ] };
    expect(estimateBenefit([b], { t: 100 }, CTX).lines[0]).toMatchObject({ min: 70, max: 100 });
  });

  it("aynı girdiyle aynı sonucu verir, girdiyi değiştirmez", () => {
    const rs = sampleRuleSet();
    const before = structuredClone(rs);
    const facts = buildFacts(company(), REFS, NOW);
    const [a, b] = [1, 2].map(() => evaluateProgram(rs, facts, CTX, {}, NOW));
    expect(a).toEqual(b);
    expect(rs).toEqual(before);
  });
});

describe("belge listesi", () => {
  it("koşulu sağlanmayan belgeyi çıkarır, eksikleri önce sıralar", () => {
    const docs = run(company(), { d1: "VAR" }).documents;
    expect(docs.map((d) => d.code)).toEqual(["SGK_BORCU_YOK", "VERGI_LEVHASI"]);
  });
  it("şahıs şirketinden esnaf sicil kaydı ister", () => {
    expect(run(company({ legalForm: "SAHIS" })).documents.map((d) => d.code)).toContain("ESNAF_SICIL");
  });
  it("hukuki yapı bilinmiyorsa belgeyi koşullu olarak gösterir", () => {
    const d = run(company({ legalForm: null })).documents.find((x) => x.code === "ESNAF_SICIL");
    expect(d?.conditional).toBe(true);
  });
});

describe("çağrı durumu ve sıralama", () => {
  it("çağrı dönemini değerlendirir", () => {
    expect(callStatus([], NOW)).toBe("UNKNOWN");
    expect(callStatus([{ opensAt: new Date("2026-01-01"), closesAt: new Date("2026-06-30"), isContinuous: false }], NOW)).toBe("CLOSED");
    expect(callStatus([{ opensAt: new Date("2026-12-01"), closesAt: null, isContinuous: false }], NOW)).toBe("OPEN");
    expect(callStatus([{ opensAt: null, closesAt: null, isContinuous: false }], NOW)).toBe("UNKNOWN");
  });

  it("statü → skor sırasıyla dizer", () => {
    const a = run(company({ employeeCount: 400 }));
    const b = run(company({ provinceCode: "34" }));
    const c = run(company());
    expect(rankEvaluations([a, b, c]).map((x) => [x.status, x.score])).toEqual([
      ["ELIGIBLE", 100],
      ["ELIGIBLE", 80],
      ["INELIGIBLE", expect.any(Number)],
    ]);
  });
});

describe("koşul ifadeleri ve koşullu kalemler", () => {
  it("any/all ifadelerini üç değerli mantıkla değerlendirir", async () => {
    const { evaluateExpr } = await import("../index");
    const f = buildFacts(company({ hasWomanFounder: false, hasYoungFounder: null }), REFS, NOW);
    const woman = { factKey: FACT_KEYS.womanFounder, operator: "IS_TRUE" as const };
    const young = { factKey: FACT_KEYS.youngFounder, operator: "IS_TRUE" as const };
    expect(evaluateExpr({ any: [woman, young] }, f, CTX)).toBe("UNKNOWN");
    expect(evaluateExpr({ all: [woman, young] }, f, CTX)).toBe("FAIL");
  });

  it("NACE liste eşleşmesi alan adına değil veri tipine bakar", () => {
    const f = buildFacts(company({ primaryNaceCode: "G.47.30.01" }), REFS, NOW);
    const cond = { factKey: FACT_KEYS.nace, operator: "IN_LIST" as const, value: "DESTEKLENMEYEN" };
    expect(evaluateCondition(cond, f, CTX)).toBe("PASS");
    // Tip bilgisi yoksa birebir eşleşme aranır (önek değil)
    expect(evaluateCondition(cond, f, { lists: CTX.lists })).toBe("FAIL");
  });

  it("koşulu sağlanmayan kalem çıkarılır, bilinmeyen kalem koşullu gösterilir", () => {
    const benefits = [
      { id: "s6", name: "6. bölge SGK", kind: "SGK", calcType: "INFO_ONLY" as const, countsInTotal: false, modifiers: [], condition: { factKey: FACT_KEYS.region, operator: "EQ" as const, value: 6 } },
      { id: "fx", name: "Sabit", kind: "HIBE", calcType: "FIXED" as const, maxAmount: 1000, countsInTotal: true, modifiers: [], condition: { factKey: FACT_KEYS.isExporter, operator: "IS_TRUE" as const } },
    ];
    const edirne = estimateBenefit(benefits, buildFacts(company({ provinceCode: "22", isExporter: null }), REFS, NOW), CTX);
    expect(edirne.lines.map((l) => l.id)).toEqual(["fx"]);
    expect(edirne.lines[0]).toMatchObject({ conditional: true, min: 0, max: 1000 });
    const urfa = estimateBenefit(benefits, buildFacts(company({ provinceCode: "63", isExporter: true }), REFS, NOW), CTX);
    expect(urfa.lines.map((l) => l.id)).toEqual(["s6", "fx"]);
    expect(urfa.totalMin).toBe(1000);
  });
});

describe("başvuru günleri Türkiye saatine göre", () => {
  it("son başvuru günü İstanbul'da gece yarısına kadar açık kalır", async () => {
    const { trEndOfDay, trStartOfDay, trDay } = await import("@/shared/utils/dates");
    const call = [{ opensAt: trStartOfDay("2026-10-12"), closesAt: trEndOfDay("2026-10-31"), isContinuous: false }];
    expect(callStatus(call, new Date("2026-10-31T23:30:00+03:00"))).toBe("OPEN");
    expect(callStatus(call, new Date("2026-11-01T00:01:00+03:00"))).toBe("CLOSED");
    expect(callStatus(call, new Date("2026-10-11T23:59:00+03:00"))).toBe("CLOSED");
    // Kaydedilen zaman damgası, ekranda yine aynı takvim gününe döner (gün kayması yok)
    expect(trDay(trEndOfDay("2026-10-31"))).toBe("2026-10-31");
    expect(trDay(trStartOfDay("2026-10-12"))).toBe("2026-10-12");
  });
});
