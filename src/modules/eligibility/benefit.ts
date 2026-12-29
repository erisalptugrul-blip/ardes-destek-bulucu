// Tahmini destek tutarı. Tek sayı değil, ARALIK üretir:
// bilinmeyen koşullu artışlar min'e eklenmez, max'a eklenir.

import { evaluateExpr } from "./operators";
import type { BenefitDTO, BenefitEstimate, BenefitLine, ConditionExpr, EvalContext, Facts, FactValue } from "./types";

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Kalem koşulu FAIL ise null döner (bu firmaya uygulanmaz). */
export function estimateLine(b: BenefitDTO, facts: Facts, ctx: EvalContext): BenefitLine | null {
  const applicability = b.condition ? evaluateExpr(b.condition, facts, ctx) : "PASS";
  if (applicability === "FAIL") return null;
  const conditional = applicability === "UNKNOWN";
  const applied: string[] = [];
  const possible: string[] = [];
  let rateMin = b.rate ?? 0;
  let rateMax = b.rate ?? 0;
  let capMin = b.maxAmount ?? null;
  let capMax = b.maxAmount ?? null;

  for (const m of b.modifiers) {
    const o = evaluateExpr(m.condition, facts, ctx);
    if (o === "FAIL") continue;
    if (o === "PASS") applied.push(m.label);
    else possible.push(m.label);
    const rd = m.rateDelta ?? 0;
    const md = m.maxDelta ?? 0;
    // Kesin olmayan artış yalnızca üst sınırı, kesin olmayan azalış yalnızca alt sınırı oynatır.
    const sure = o === "PASS";
    if (sure || rd > 0) rateMax += rd;
    if (sure || rd < 0) rateMin += rd;
    if (capMax !== null && (sure || md > 0)) capMax += md;
    if (capMin !== null && (sure || md < 0)) capMin += md;
  }
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  [rateMin, rateMax] = [clamp(rateMin), clamp(rateMax)];

  const line: BenefitLine = {
    id: b.id,
    name: b.name,
    kind: b.kind,
    min: null,
    max: null,
    countsInTotal: b.countsInTotal && b.calcType !== "INFO_ONLY",
    appliedModifiers: applied,
    possibleModifiers: possible,
    note: b.notes ?? null,
    conditional,
  };

  if (b.calcType === "INFO_ONLY") return line;

  if (b.calcType === "FIXED") {
    line.min = conditional ? 0 : (b.minAmount ?? capMin);
    line.max = capMax;
    return line;
  }

  const baseRaw = b.baseFactKey ? facts[b.baseFactKey] : null;
  const base = typeof baseRaw === "number" ? baseRaw : null;

  if (base === null) {
    // Baz tutar bilinmiyor: oranlı-limitli kalemde en fazla üst limit kadar olabilir.
    if (b.calcType === "RATE_CAPPED") {
      line.max = capMax;
      line.note = [line.note, "Yatırım tutarını girerseniz tutar netleşir."].filter(Boolean).join(" ");
    }
    return line;
  }

  let min = base * rateMin;
  let max = base * rateMax;
  if (b.calcType === "RATE_CAPPED") {
    if (capMin !== null) min = Math.min(min, capMin);
    if (capMax !== null) max = Math.min(max, capMax);
  }
  // "min" tanımlıysa alt limittir; üst limiti ve baz tutarı aşamaz.
  if (b.minAmount != null) {
    min = Math.max(min, Math.min(b.minAmount, base, capMin ?? Infinity));
    max = Math.max(max, min);
  }
  line.min = conditional ? 0 : round(min);
  line.max = round(max);
  return line;
}

/** Bilinmeyen alanlar için denenecek olası değerleri toplar (liste ve NACE koşulları denenmez) */
function collectCandidates(e: ConditionExpr, facts: Facts, out: Map<string, Set<FactValue>>) {
  if ("all" in e) return e.all.forEach((x) => collectCandidates(x, facts, out));
  if ("any" in e) return e.any.forEach((x) => collectCandidates(x, facts, out));
  if (facts[e.factKey] != null) return;
  const set = out.get(e.factKey) ?? new Set<FactValue>();
  const add = (...v: FactValue[]) => v.forEach((x) => set.add(x));
  if (e.operator === "IS_TRUE" || e.operator === "IS_FALSE") add(true, false);
  else if (["EQ", "NEQ", "IN", "NOT_IN"].includes(e.operator)) add(...((Array.isArray(e.value) ? e.value : [e.value]) as FactValue[]), "\u0000diğer");
  else if (typeof e.value === "number") add(e.value - 1, e.value, e.value + 1);
  if (set.size) out.set(e.factKey, set);
}

const MAX_SCENARIOS = 128;

/**
 * Kalemlerin uygulanıp uygulanmayacağını belirleyen, henüz bilinmeyen alanların olası her birleşimi.
 * Birbirini dışlayan kalemler (KOBİ limiti / büyük işletme limiti) böylece aynı anda toplanmaz.
 */
function scenarios(benefits: BenefitDTO[], facts: Facts): Facts[] {
  const candidates = new Map<string, Set<FactValue>>();
  for (const b of benefits) if (b.condition && b.countsInTotal && b.calcType !== "INFO_ONLY") collectCandidates(b.condition, facts, candidates);
  let out: Facts[] = [facts];
  for (const [key, values] of candidates) {
    if (out.length * values.size > MAX_SCENARIOS) break; // kalanlar "koşullu" olarak kalır
    out = out.flatMap((f) => [...values].map((v) => ({ ...f, [key]: v })));
  }
  return out;
}

export function estimateBenefit(benefits: BenefitDTO[], facts: Facts, ctx: EvalContext): BenefitEstimate {
  const evaluateLines = (f: Facts) => benefits.map((b) => estimateLine(b, f, ctx)).filter((l): l is BenefitLine => l !== null);
  const lines = evaluateLines(facts);
  const counted = lines.filter((l) => l.countsInTotal);
  if (counted.length === 0) return { lines, totalMin: null, totalMax: null, complete: false };

  const complete = counted.every((l) => l.min !== null && l.max !== null && !l.conditional);
  const totals = scenarios(benefits, facts).map((f) => {
    const c = evaluateLines(f).filter((l) => l.countsInTotal);
    return {
      min: c.reduce((s, l) => s + (l.min ?? 0), 0),
      max: c.every((l) => l.max !== null) ? c.reduce((s, l) => s + (l.max ?? 0), 0) : null,
    };
  });
  const totalMin = Math.min(...totals.map((t) => t.min));
  const totalMax = totals.some((t) => t.max === null) ? null : Math.max(...totals.map((t) => t.max!));
  return { lines, totalMin: round(totalMin), totalMax: totalMax === null ? null : round(totalMax), complete };
}
