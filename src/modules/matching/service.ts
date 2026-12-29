// Eşleştirme orkestrasyonu: DB'den veriyi yükle → saf motoru çalıştır → sonucu kaydet.
// Motor (modules/eligibility) DB'yi bilmez; bu katman köprüdür.

import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { effectiveRuleSet } from "@/modules/programs/effective";
import { db } from "@/shared/lib/db";
import { trDay } from "@/shared/utils/dates";
import {
  buildFacts,
  ENGINE_VERSION,
  evaluateProgram,
  rankEvaluations,
  type BenefitDTO,
  type CompanyInput,
  type ConditionExpr,
  type EvalContext,
  type FactReferences,
  type RuleSetDTO,
  type SmeThreshold,
} from "@/modules/eligibility";

type Dec = { toNumber(): number } | null;
const num = (d: Dec) => (d == null ? null : d.toNumber());

/** validFrom / validTo saatsiz gün alanlarıdır; Türkiye'deki bugünle karşılaştırılır (son gün dahil). */
const today = (now: Date) => new Date(`${trDay(now)}T00:00:00Z`);
const validAt = (now: Date) => ({
  validFrom: { lte: today(now) },
  OR: [{ validTo: null }, { validTo: { gte: today(now) } }],
});

type Derivation = { type: string; scheme?: string; thresholdCode?: string };

/** Türetilmiş alanların ayarı (hangi bölge şeması, hangi KOBİ eşik seti) fact_definitions.derivation'dan okunur. */
async function loadDerivations() {
  const defs = await db.factDefinition.findMany({ where: { source: "DERIVED" }, select: { key: true, derivation: true } });
  const byType = (type: string) =>
    defs.map((d) => d.derivation as Derivation | null).find((d): d is Derivation => d?.type === type) ?? null;
  return { region: byType("province_region"), sme: byType("sme_scale") };
}

export async function loadFactReferences(now: Date): Promise<FactReferences> {
  const { region, sme } = await loadDerivations();
  const [regions, thresholds] = await Promise.all([
    region?.scheme ? db.provinceRegion.findMany({ where: { scheme: region.scheme, ...validAt(now) } }) : [],
    sme?.thresholdCode ? db.thresholdSet.findMany({ where: { code: sme.thresholdCode, ...validAt(now) } }) : [],
  ]);
  return {
    regionByProvince: Object.fromEntries(regions.map((r) => [r.provinceCode, r.region])),
    smeThresholds: thresholds.map(
      (t): SmeThreshold => ({
        scale: t.scale as SmeThreshold["scale"],
        maxEmployees: t.maxEmployees,
        maxRevenue: t.maxRevenue.toNumber(),
        maxBalance: t.maxBalance.toNumber(),
      }),
    ),
  };
}

export async function loadEvalContext(now: Date): Promise<EvalContext> {
  const facts = await db.factDefinition.findMany({ select: { key: true, dataType: true } });
  const lists = await db.referenceList.findMany({
    include: {
      items: {
        where: {
          AND: [
            { OR: [{ validFrom: null }, { validFrom: { lte: today(now) } }] },
            { OR: [{ validTo: null }, { validTo: { gte: today(now) } }] },
          ],
        },
      },
    },
  });
  return {
    lists: Object.fromEntries(lists.map((l) => [l.code, l.items.map((i) => i.value)])),
    factTypes: Object.fromEntries(facts.map((f) => [f.key, f.dataType])),
  };
}

/** Aktif programların yürürlükteki yayınlanmış kural setleri */
export async function loadActiveRuleSets(now: Date): Promise<RuleSetDTO[]> {
  const sets = await db.ruleSet.findMany({
    where: {
      ...effectiveRuleSet(now),
      program: { status: "ACTIVE" },
    },
    include: {
      groups: true,
      rules: true,
      benefitComponents: { orderBy: { sortOrder: "asc" } },
      programDocuments: { include: { document: true } },
      program: { include: { calls: true } },
    },
  });

  return sets.map((s) => ({
    id: s.id,
    programId: s.programId,
    groups: s.groups.map((g) => ({
      id: g.id,
      parentGroupId: g.parentGroupId,
      logic: g.logic,
      severity: g.severity,
      label: g.label,
      messageFail: g.messageFail,
      messageUnknown: g.messageUnknown,
      ref: g.ref,
      sortOrder: g.sortOrder,
    })),
    rules: s.rules.map((r) => ({
      id: r.id,
      groupId: r.groupId,
      factKey: r.factKey,
      operator: r.operator,
      value: r.value,
      severity: r.severity,
      weight: r.weight,
      label: r.label,
      messageFail: r.messageFail,
      messageUnknown: r.messageUnknown,
      fixHint: r.fixHint,
      ref: r.ref,
      sortOrder: r.sortOrder,
    })),
    benefits: s.benefitComponents.map(
      (b): BenefitDTO => ({
        id: b.id,
        name: b.name,
        kind: b.kind,
        calcType: b.calcType,
        baseFactKey: b.baseFactKey,
        rate: num(b.rate),
        minAmount: num(b.minAmount),
        maxAmount: num(b.maxAmount),
        modifiers: (b.modifiers ?? []) as unknown as BenefitDTO["modifiers"],
        countsInTotal: b.countsInTotal,
        notes: b.notes,
        condition: (b.condition as ConditionExpr | null) ?? null,
      }),
    ),
    documents: s.programDocuments.map((d) => ({
      documentId: d.documentId,
      code: d.document.code,
      name: d.document.name,
      whereToGet: d.document.whereToGet,
      isMandatory: d.isMandatory,
      stage: d.stage,
      condition: (d.condition as ConditionExpr | null) ?? null,
    })),
    calls: s.program.calls.map((c) => ({ opensAt: c.opensAt, closesAt: c.closesAt, isContinuous: c.isContinuous })),
  }));
}

export function toCompanyInput(c: {
  legalForm: string | null;
  provinceCode: string | null;
  primaryNaceCode: string | null;
  foundedAt: Date | null;
  employeeCount: number | null;
  annualRevenue: Dec;
  balanceSheetTotal: Dec;
  isExporter: boolean | null;
  exportRevenue: Dec;
  hasWomanFounder: boolean | null;
  hasYoungFounder: boolean | null;
  plannedInvestmentAmount: Dec;
  extraFacts: Prisma.JsonValue;
}): CompanyInput {
  return {
    legalForm: c.legalForm,
    provinceCode: c.provinceCode,
    primaryNaceCode: c.primaryNaceCode,
    foundedAt: c.foundedAt,
    employeeCount: c.employeeCount,
    annualRevenue: num(c.annualRevenue),
    balanceSheetTotal: num(c.balanceSheetTotal),
    isExporter: c.isExporter,
    exportRevenue: num(c.exportRevenue),
    hasWomanFounder: c.hasWomanFounder,
    hasYoungFounder: c.hasYoungFounder,
    plannedInvestmentAmount: num(c.plannedInvestmentAmount),
    extraFacts: (c.extraFacts ?? {}) as CompanyInput["extraFacts"],
  };
}

/** Bir şirket için eşleştirmeyi çalıştırır ve sonucu kaydeder. Oluşan match_run id'sini döner. */
export async function runMatching(companyId: string, opts: { userId?: string; now?: Date } = {}) {
  const now = opts.now ?? new Date();
  const company = await db.company.findUniqueOrThrow({
    where: { id: companyId },
    include: { documents: true },
  });

  const [refs, ctx, ruleSets] = await Promise.all([
    loadFactReferences(now),
    loadEvalContext(now),
    loadActiveRuleSets(now),
  ]);

  const facts = buildFacts(toCompanyInput(company), refs, now);
  const companyDocs = Object.fromEntries(
    company.documents.map((d) => [d.documentId, d.status === "VAR" && d.validUntil && d.validUntil < today(now) ? ("SURESI_DOLMUS" as const) : d.status]),
  );
  const evaluations = rankEvaluations(ruleSets.map((rs) => evaluateProgram(rs, facts, ctx, companyDocs, now)));

  const count = (s: string) => evaluations.filter((e) => e.status === s).length;

  const run = await db.matchRun.create({
    data: {
      companyId,
      triggeredById: opts.userId,
      factsSnapshot: facts as Prisma.InputJsonValue,
      engineVersion: ENGINE_VERSION,
      eligibleCount: count("ELIGIBLE"),
      partialCount: count("PARTIAL"),
      ineligibleCount: count("INELIGIBLE"),
      results: {
        create: evaluations.map((e) => ({
          programId: e.programId,
          ruleSetId: e.ruleSetId,
          status: e.status,
          score: e.score,
          estimatedMin: e.benefit.totalMin,
          estimatedMax: e.benefit.totalMax,
          callStatus: e.callStatus,
          conditionOutcomes: e.checks as unknown as Prisma.InputJsonValue,
          benefitBreakdown: e.benefit as unknown as Prisma.InputJsonValue,
          documentChecklist: e.documents as unknown as Prisma.InputJsonValue,
        })),
      },
    },
  });
  return run.id;
}
