// Koşul değerlendirme. Eksik ya da tipi yanlış veri → UNKNOWN: bilinmeyen bilgi hiçbir firmayı elemez.

import { normalizeNace } from "./facts";
import type { Condition, ConditionExpr, EvalContext, FactValue, Facts, Outcome } from "./types";

const bool = (b: boolean): Outcome => (b ? "PASS" : "FAIL");

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [v];
}

function eq(a: FactValue, b: unknown): boolean {
  if (typeof a === "number" || typeof b === "number") return Number(a) === Number(b);
  return String(a) === String(b);
}

/** Firma kodu önekten kısaysa (örn. firma "L", önek "L.68") karar verilemez. */
function naceMatchesAny(code: string, prefixes: unknown[]): Outcome {
  const n = normalizeNace(code);
  const list = prefixes.map((p) => normalizeNace(String(p))).filter(Boolean);
  if (list.some((p) => n.startsWith(p))) return "PASS";
  return list.some((p) => p.startsWith(n)) ? "UNKNOWN" : "FAIL";
}

const negate = (o: Outcome): Outcome => (o === "PASS" ? "FAIL" : o === "FAIL" ? "PASS" : "UNKNOWN");

/** Sayısal karşılaştırma; iki taraftan biri sayı değilse sonuç bilinmez */
function compare(actual: FactValue, v: unknown, test: (a: number, b: number) => boolean): Outcome {
  const a = typeof actual === "boolean" ? NaN : Number(actual);
  const b = Number(v);
  return Number.isNaN(a) || Number.isNaN(b) ? "UNKNOWN" : bool(test(a, b));
}

export function evaluateCondition(cond: Condition, facts: Facts, ctx: EvalContext): Outcome {
  const actual = facts[cond.factKey];
  const missing = actual === null || actual === undefined || actual === "";

  if (missing || (typeof actual === "number" && Number.isNaN(actual))) return "UNKNOWN";

  const v = cond.value;
  switch (cond.operator) {
    case "EXISTS":
      return "PASS";
    case "EQ":
      return bool(eq(actual, v));
    case "NEQ":
      return bool(!eq(actual, v));
    case "IN":
      return bool(asArray(v).some((x) => eq(actual, x)));
    case "NOT_IN":
      return bool(!asArray(v).some((x) => eq(actual, x)));
    case "GT":
      return compare(actual, v, (a, b) => a > b);
    case "GTE":
      return compare(actual, v, (a, b) => a >= b);
    case "LT":
      return compare(actual, v, (a, b) => a < b);
    case "LTE":
      return compare(actual, v, (a, b) => a <= b);
    case "BETWEEN": {
      const [lo, hi] = asArray(v);
      return combineAll([compare(actual, lo, (a, b) => a >= b), compare(actual, hi, (a, b) => a <= b)]);
    }
    case "IS_TRUE":
      return typeof actual === "boolean" ? bool(actual) : "UNKNOWN";
    case "IS_FALSE":
      return typeof actual === "boolean" ? bool(!actual) : "UNKNOWN";
    case "NACE_PREFIX_IN":
      return naceMatchesAny(String(actual), asArray(v));
    case "NACE_PREFIX_NOT_IN":
      return negate(naceMatchesAny(String(actual), asArray(v)));
    case "IN_LIST":
    case "NOT_IN_LIST": {
      const list = ctx.lists[String(v)];
      if (!list) return "UNKNOWN"; // Yapılandırma hatası: liste yüklenmemiş
      // Eşleşme biçimi alanın veri tipinden gelir (fact_definitions.data_type), anahtar adından değil.
      const isNace = ctx.factTypes?.[cond.factKey] === "NACE";
      const hit = isNace ? naceMatchesAny(String(actual), list) : bool(list.some((x) => eq(actual, x)));
      return cond.operator === "IN_LIST" ? hit : negate(hit);
    }
    default: {
      const never: never = cond.operator;
      throw new Error(`Bilinmeyen operatör: ${String(never)}`);
    }
  }
}

/** Kleene üç değerli mantık */
export function combineAll(outcomes: Outcome[]): Outcome {
  if (outcomes.includes("FAIL")) return "FAIL";
  if (outcomes.includes("UNKNOWN")) return "UNKNOWN";
  return "PASS";
}

export function combineAny(outcomes: Outcome[]): Outcome {
  if (outcomes.length === 0) return "PASS";
  if (outcomes.includes("PASS")) return "PASS";
  if (outcomes.includes("UNKNOWN")) return "UNKNOWN";
  return "FAIL";
}

/** Tek koşul ya da {all:[…]} / {any:[…]} ifadesini değerlendirir */
export function evaluateExpr(expr: ConditionExpr, facts: Facts, ctx: EvalContext): Outcome {
  if ("all" in expr) return combineAll(expr.all.map((e) => evaluateExpr(e, facts, ctx)));
  if ("any" in expr) return combineAny(expr.any.map((e) => evaluateExpr(e, facts, ctx)));
  return evaluateCondition(expr, facts, ctx);
}
