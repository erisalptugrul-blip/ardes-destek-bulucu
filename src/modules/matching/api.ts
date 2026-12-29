// POST /api/match — istek şeması, tipler ve kayıt tutmayan (stateless) eşleştirme.
// Kural motoru saf fonksiyondur; bu dosya yalnızca veriyi DB'den yükleyip motora verir.

import "server-only";
import { ENGINE_VERSION } from "@/modules/eligibility";
import { ApiError } from "@/shared/api/http";
import { db } from "@/shared/lib/db";
import { toPublicCall } from "@/modules/programs/queries";
import { evaluateRuleSetMatch, type CompanyProfile, type MatchContext } from "./evaluate-program-match";
import type { MatchRequest, MatchResponse, MatchResultItem } from "./schemas";
import { loadActiveRuleSets, loadEvalContext, loadFactReferences } from "./service";

export { matchRequestSchema, companyProfileInputSchema } from "./schemas";
export type { MatchRequest, MatchResponse, MatchResultItem } from "./schemas";

// ── Servis ────────────────────────────────────────────────────

/** Şema dışında kalan, veritabanına bağlı anlam kontrolleri */
async function validateAgainstReferenceData(req: MatchRequest) {
  const details: { path: string; message: string }[] = [];
  const c = req.company;

  const [province, extras, docs, programs] = await Promise.all([
    c.provinceCode ? db.province.findUnique({ where: { code: c.provinceCode } }) : null,
    db.factDefinition.findMany({ where: { key: { startsWith: "extra." } }, select: { key: true, dataType: true } }),
    db.document.findMany({ select: { code: true } }),
    req.programIds ? db.supportProgram.findMany({ where: { id: { in: req.programIds }, status: "ACTIVE" }, select: { id: true } }) : null,
  ]);

  if (c.provinceCode && !province) details.push({ path: "company.provinceCode", message: `"${c.provinceCode}" geçerli bir il kodu değil` });

  const extraTypes = new Map(extras.map((e) => [e.key.slice("extra.".length), e.dataType]));
  for (const [k, v] of Object.entries(c.extraFacts)) {
    const t = extraTypes.get(k);
    if (!t) details.push({ path: `company.extraFacts.${k}`, message: `Tanımlı bir ek alan değil. Geçerli alanlar: ${[...extraTypes.keys()].join(", ")}` });
    else if (v !== null && t === "BOOLEAN" && typeof v !== "boolean") details.push({ path: `company.extraFacts.${k}`, message: "true/false olmalı" });
    else if (v !== null && (t === "NUMBER" || t === "MONEY") && typeof v !== "number") details.push({ path: `company.extraFacts.${k}`, message: "Sayı olmalı" });
  }

  const docCodes = new Set(docs.map((d) => d.code));
  for (const code of Object.keys(c.documents))
    if (!docCodes.has(code)) details.push({ path: `company.documents.${code}`, message: "Tanımlı bir belge kodu değil" });

  if (programs && req.programIds) {
    const found = new Set(programs.map((p) => p.id));
    req.programIds.forEach((id, i) => {
      if (!found.has(id)) details.push({ path: `programIds.${i}`, message: "Aktif bir program bulunamadı" });
    });
  }

  if (details.length) throw new ApiError("VALIDATION_ERROR", "İstek, tanımlı verilerle uyuşmuyor.", details);
}

async function loadMatchContext(now: Date): Promise<MatchContext> {
  const [references, evalCtx, facts, documents, provinces, lists] = await Promise.all([
    loadFactReferences(now),
    loadEvalContext(now),
    db.factDefinition.findMany({ select: { key: true, label: true, dataType: true, unit: true } }),
    db.document.findMany({ select: { code: true, name: true, whereToGet: true } }),
    db.province.findMany({ select: { code: true, name: true } }),
    db.referenceList.findMany({ select: { code: true, name: true } }),
  ]);
  return {
    asOf: now,
    references,
    lists: evalCtx.lists,
    factCatalog: Object.fromEntries(facts.map((f) => [f.key, f])),
    documentCatalog: Object.fromEntries(documents.map((d) => [d.code, d])),
    provinceNames: Object.fromEntries(provinces.map((p) => [p.code, p.name])),
    listNames: Object.fromEntries(lists.map((l) => [l.code, l.name])),
  };
}

function toProfile(c: MatchRequest["company"]): CompanyProfile {
  return {
    legalForm: c.legalForm ?? null,
    provinceCode: c.provinceCode ?? null,
    primaryNaceCode: c.primaryNaceCode ?? null,
    foundedAt: c.foundedAt ? new Date(`${c.foundedAt}T00:00:00Z`) : null,
    employeeCount: c.employeeCount ?? null,
    annualRevenue: c.annualRevenue ?? null,
    balanceSheetTotal: c.balanceSheetTotal ?? null,
    isExporter: c.isExporter ?? null,
    exportRevenue: c.exportRevenue ?? null,
    hasWomanFounder: c.hasWomanFounder ?? null,
    hasYoungFounder: c.hasYoungFounder ?? null,
    plannedInvestmentAmount: c.plannedInvestmentAmount ?? null,
    extraFacts: c.extraFacts,
    documents: c.documents,
  };
}

const STATUS_RANK = { ELIGIBLE: 0, PARTIAL: 1, NOT_ELIGIBLE: 2 } as const;

/** Kayıt tutmadan eşleştirir: veritabanına hiçbir şey yazılmaz. */
export async function matchCompanyProfile(req: MatchRequest, now: Date): Promise<MatchResponse> {
  await validateAgainstReferenceData(req);

  const [ctx, ruleSets, programs] = await Promise.all([
    loadMatchContext(now),
    loadActiveRuleSets(now),
    db.supportProgram.findMany({ where: { status: "ACTIVE" }, include: { institution: { select: { name: true } }, calls: true } }),
  ]);
  const programById = new Map(programs.map((p) => [p.id, p]));
  const profile = toProfile(req.company);

  const evaluated = ruleSets
    // Program bu iki sorgu arasında pasife alınmış olabilir
    .filter((rs) => programById.has(rs.programId) && (!req.programIds || req.programIds.includes(rs.programId)))
    .map((rs): MatchResultItem => {
      const p = programById.get(rs.programId)!;
      return {
        program: { id: p.id, code: p.code, slug: p.slug, name: p.name, summary: p.summary ?? "", institution: p.institution.name, supportTypes: p.supportTypes, verified: p.lastVerifiedAt !== null, calls: p.calls.map(toPublicCall) },
        ...evaluateRuleSetMatch(profile, rs, ctx, { programCode: p.code }),
      };
    });

  const byScore = (a: MatchResultItem, b: MatchResultItem) =>
    // Uygun olmayan program, puanı yüksek çıksa da uygun olanların önüne geçmez
    Number(a.status === "NOT_ELIGIBLE") - Number(b.status === "NOT_ELIGIBLE") ||
    b.matchScore - a.matchScore || STATUS_RANK[a.status] - STATUS_RANK[b.status] || (b.estimatedSupport.max ?? 0) - (a.estimatedSupport.max ?? 0);
  const byStatus = (a: MatchResultItem, b: MatchResultItem) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || byScore(a, b);
  evaluated.sort(req.sortBy === "status" ? byStatus : byScore);

  const count = (s: keyof typeof STATUS_RANK) => evaluated.filter((r) => r.status === s).length;
  return {
    asOf: now.toISOString(),
    engineVersion: ENGINE_VERSION,
    summary: { evaluated: evaluated.length, eligible: count("ELIGIBLE"), partial: count("PARTIAL"), notEligible: count("NOT_ELIGIBLE") },
    results: req.includeNotEligible ? evaluated : evaluated.filter((r) => r.status !== "NOT_ELIGIBLE"),
  };
}
