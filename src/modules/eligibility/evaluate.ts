// Kural seti değerlendirme, sınıflandırma ve skor.
//
// Ağaç kuralı: kök grup VE (ALL) gibi düşünülür.
//  - ALL grupları "açılır": içindeki her kural/grup kendi severity'siyle ayrı bir kontrol olur.
//  - ANY (VEYA) grupları tek bir kontrol olur; grubun kendi severity'si geçerlidir.
//
// Sınıflandırma:
//  - Eleyici (BLOCKING) bir kontrol FAIL → Uygun Değil
//  - Eleyici UNKNOWN, ya da tamamlanabilir (FIXABLE) FAIL/UNKNOWN → Kısmen Uygun
//  - Hepsi PASS → Uygun (ön değerlendirme)

import { estimateBenefit } from "./benefit";
import { buildDocumentChecklist } from "./documents";
import { combineAll, combineAny, evaluateCondition } from "./operators";
import type {
  CallStatus,
  CheckOutcome,
  EvalContext,
  Facts,
  GroupDTO,
  MatchStatus,
  Outcome,
  ProgramCallDTO,
  ProgramEvaluation,
  RuleDTO,
  RuleSetDTO,
} from "./types";

interface Tree {
  groupsByParent: Map<string | null, GroupDTO[]>;
  rulesByGroup: Map<string, RuleDTO[]>;
}

function buildTree(rs: RuleSetDTO): Tree {
  const groupsByParent = new Map<string | null, GroupDTO[]>();
  for (const g of rs.groups) {
    const list = groupsByParent.get(g.parentGroupId) ?? [];
    list.push(g);
    groupsByParent.set(g.parentGroupId, list);
  }
  const rulesByGroup = new Map<string, RuleDTO[]>();
  for (const r of rs.rules) {
    const list = rulesByGroup.get(r.groupId) ?? [];
    list.push(r);
    rulesByGroup.set(r.groupId, list);
  }
  const byOrder = (a: { sortOrder?: number }, b: { sortOrder?: number }) =>
    (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  groupsByParent.forEach((l) => l.sort(byOrder));
  rulesByGroup.forEach((l) => l.sort(byOrder));
  return { groupsByParent, rulesByGroup };
}

/** Bir grubun sonucunu severity'den bağımsız hesaplar (ANY içindeki alt ağaçlar için) */
function groupOutcome(g: GroupDTO, tree: Tree, facts: Facts, ctx: EvalContext, scoring = g.severity === "SCORING"): Outcome {
  const outcomes: Outcome[] = [
    ...(tree.rulesByGroup.get(g.id) ?? [])
      .filter((r) => scoring || r.severity !== "SCORING")
      .map((r) => evaluateCondition(r, facts, ctx)),
    ...(tree.groupsByParent.get(g.id) ?? []).map((c) => groupOutcome(c, tree, facts, ctx, scoring)),
  ];
  return g.logic === "ALL" ? combineAll(outcomes) : combineAny(outcomes);
}

/** Grubu belirsiz bırakan alanlar. Sonucu kesinleşmiş dallar (örn. bir şartı kalmış VE dalı) atlanır. */
function groupUnknowns(g: GroupDTO, tree: Tree, facts: Facts, ctx: EvalContext): string[] {
  if (groupOutcome(g, tree, facts, ctx) !== "UNKNOWN") return [];
  return [
    ...(tree.rulesByGroup.get(g.id) ?? []).filter((r) => evaluateCondition(r, facts, ctx) === "UNKNOWN").map((r) => r.factKey),
    ...(tree.groupsByParent.get(g.id) ?? []).flatMap((c) => groupUnknowns(c, tree, facts, ctx)),
  ];
}

function defaultUnknownMessage(label: string): string {
  return `"${label}" için bilgi eksik — profili tamamlayın.`;
}

function collectChecks(g: GroupDTO, tree: Tree, facts: Facts, ctx: EvalContext, out: CheckOutcome[]) {
  if (g.logic === "ANY") {
    const outcome = groupOutcome(g, tree, facts, ctx);
    const label = g.label ?? "Alternatif koşullar";
    out.push({
      id: g.id,
      kind: "group",
      label,
      severity: g.severity,
      outcome,
      message:
        outcome === "FAIL"
          ? (g.messageFail ?? `${label}: koşullardan hiçbiri sağlanmıyor.`)
          : outcome === "UNKNOWN"
            ? (g.messageUnknown ?? defaultUnknownMessage(label))
            : null,
      fixHint: null,
      factKey: null,
      actual: undefined,
      unknownFacts: [...new Set(groupUnknowns(g, tree, facts, ctx))],
    });
    return;
  }
  for (const r of tree.rulesByGroup.get(g.id) ?? []) {
    const outcome = evaluateCondition(r, facts, ctx);
    out.push({
      id: r.id,
      kind: "rule",
      label: r.label,
      severity: r.severity,
      outcome,
      message:
        outcome === "FAIL"
          ? r.messageFail
          : outcome === "UNKNOWN"
            ? (r.messageUnknown ?? defaultUnknownMessage(r.label))
            : null,
      fixHint: outcome === "PASS" ? null : (r.fixHint ?? null),
      factKey: r.factKey,
      actual: facts[r.factKey],
      unknownFacts: outcome === "UNKNOWN" ? [r.factKey] : [],
    });
  }
  for (const child of tree.groupsByParent.get(g.id) ?? []) {
    collectChecks(child, tree, facts, ctx, out);
  }
}

export function evaluateChecks(rs: RuleSetDTO, facts: Facts, ctx: EvalContext): CheckOutcome[] {
  const tree = buildTree(rs);
  const roots = tree.groupsByParent.get(null) ?? [];
  if (roots.length !== 1) {
    throw new Error(`Kural seti ${rs.id}: tam olarak bir kök grup olmalı (bulunan: ${roots.length})`);
  }
  // Kopuk grup ya da kural sessizce atlanırsa eleyici bir şart kaybolur; bu yüzden hata verilir.
  const ids = new Set(rs.groups.map((g) => g.id));
  const orphan = rs.groups.find((g) => g.parentGroupId !== null && !ids.has(g.parentGroupId)) ?? rs.rules.find((r) => !ids.has(r.groupId));
  if (orphan) throw new Error(`Kural seti ${rs.id}: "${orphan.label ?? orphan.id}" var olmayan bir gruba bağlı`);
  const out: CheckOutcome[] = [];
  collectChecks(roots[0], tree, facts, ctx, out);
  return out;
}

export function classify(checks: CheckOutcome[]): MatchStatus {
  const gating = checks.filter((c) => c.severity !== "SCORING");
  if (gating.some((c) => c.severity === "BLOCKING" && c.outcome === "FAIL")) return "INELIGIBLE";
  if (gating.some((c) => c.outcome !== "PASS")) return "PARTIAL";
  return "ELIGIBLE";
}

/**
 * 0–100 skor. Aynı statü içindeki sıralama içindir.
 * Eleme/tamamlanabilir kontroller %80, puan (SCORING) kontrolleri %20 ağırlık taşır.
 * Puan kuralı yoksa eleme kontrolleri %100'dür.
 */
export function score(checks: CheckOutcome[], weights: Map<string, number>): number {
  const w = (c: CheckOutcome) => weights.get(c.id) ?? 1;
  const ratio = (list: CheckOutcome[]) => {
    const total = list.reduce((s, c) => s + w(c), 0);
    if (total === 0) return 1;
    return list.filter((c) => c.outcome === "PASS").reduce((s, c) => s + w(c), 0) / total;
  };
  const gating = checks.filter((c) => c.severity !== "SCORING");
  const scoring = checks.filter((c) => c.severity === "SCORING");
  const value = scoring.length ? ratio(gating) * 80 + ratio(scoring) * 20 : ratio(gating) * 100;
  return Math.round(value);
}

export function callStatus(calls: ProgramCallDTO[], now: Date): CallStatus {
  if (calls.length === 0) return "UNKNOWN";
  if (calls.some((c) => c.isContinuous)) return "CONTINUOUS";
  const dated = calls.filter((c) => c.opensAt || c.closesAt);
  if (dated.length === 0) return "UNKNOWN"; // tarihi girilmemiş dönem "açık" sayılmaz
  const t = now.getTime();
  const open = dated.some(
    (c) => (!c.opensAt || c.opensAt.getTime() <= t) && (!c.closesAt || c.closesAt.getTime() >= t),
  );
  return open ? "OPEN" : "CLOSED";
}

export function evaluateProgram(
  rs: RuleSetDTO,
  facts: Facts,
  ctx: EvalContext,
  companyDocs: Record<string, "VAR" | "YOK" | "SURESI_DOLMUS">,
  now: Date,
): ProgramEvaluation {
  const checks = evaluateChecks(rs, facts, ctx);
  const weights = new Map<string, number>(rs.rules.map((r) => [r.id, r.weight]));
  return {
    ruleSetId: rs.id,
    programId: rs.programId,
    status: classify(checks),
    score: score(checks, weights),
    checks,
    benefit: estimateBenefit(rs.benefits, facts, ctx),
    documents: buildDocumentChecklist(rs.documents, facts, ctx, companyDocs),
    callStatus: callStatus(rs.calls, now),
  };
}

const STATUS_RANK: Record<MatchStatus, number> = { ELIGIBLE: 0, PARTIAL: 1, INELIGIBLE: 2 };

/** Sonuçları statü → skor → tahmini tutar sırasıyla dizer */
export function rankEvaluations(list: ProgramEvaluation[]): ProgramEvaluation[] {
  return [...list].sort(
    (a, b) =>
      STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
      b.score - a.score ||
      (b.benefit.totalMax ?? 0) - (a.benefit.totalMax ?? 0),
  );
}
