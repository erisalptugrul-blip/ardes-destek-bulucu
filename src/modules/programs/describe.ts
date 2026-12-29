// Kuralları insan diline çevirir (program detay sayfası için).
import { NACE_GROUPS } from "./nace-groups";
import { formatTL } from "@/shared/utils/format";

const OP: Record<string, string> = {
  EQ: "şu olmalı:",
  NEQ: "şu olmamalı:",
  IN: "şunlardan biri olmalı:",
  NOT_IN: "şunlardan biri olmamalı:",
  GT: "şundan büyük olmalı:",
  GTE: "en az",
  LT: "şundan küçük olmalı:",
  LTE: "en fazla",
  BETWEEN: "şu aralıkta olmalı:",
  IS_TRUE: "evet",
  IS_FALSE: "hayır",
  EXISTS: "girilmiş",
  NACE_PREFIX_IN: "şu kodlarla başlamalı:",
  NACE_PREFIX_NOT_IN: "şu kodlarla başlamamalı:",
  IN_LIST: "şu listede olmalı",
  NOT_IN_LIST: "şu listede olmamalı",
};

export const ENUM_LABELS: Record<string, string> = {
  SAHIS: "Şahıs", LIMITED: "Limited", ANONIM: "Anonim", KOOPERATIF: "Kooperatif", DIGER: "Diğer",
  MIKRO: "Mikro", KUCUK: "Küçük", ORTA: "Orta", BUYUK: "Büyük",
};

/** Evet/hayır şartlarında etiket zaten şartı söyler; ayrıca açıklama yazmak tekrar olur. */
export const labelSaysItAll = (operator: string) => ["IS_TRUE", "IS_FALSE", "EXISTS"].includes(operator.toUpperCase());

export function describeValue(value: unknown, dataType: string, unit?: string | null, provinces: Record<string, string> = {}): string {
  if (value == null) return "";
  const one = (v: unknown) => {
    if (dataType === "MONEY") return formatTL(Number(v));
    const s = String(v);
    return (dataType === "PROVINCE" ? provinces[s] : ENUM_LABELS[s]) ?? `${s}${unit ? ` ${unit}` : ""}`;
  };
  return Array.isArray(value) ? value.map(one).join(", ") : one(value);
}

export function describeRule(
  r: { operator: string; value: unknown; fact: { label: string; dataType: string; unit: string | null } },
  lists: Record<string, string> = {},
  provinces: Record<string, string> = {},
  naces: Record<string, string> = {},
) {
  // Faaliyet kodları ziyaretçiye adıyla gösterilir: "Gıda ürünlerinin imalatı (10)"
  if (r.operator === "NACE_PREFIX_IN" || r.operator === "NACE_PREFIX_NOT_IN") {
    const names = [...new Set((r.value as string[]).map((c) => (c.length === 1 ? (naces[c] ?? c) : `${naces[c] ?? NACE_GROUPS[c] ?? "Kod"} (${c.slice(2)})`)))];
    return `${r.operator === "NACE_PREFIX_IN" ? "Kapsam" : "Kapsam dışı"}: ${names.join(", ")}`;
  }
  const op = OP[r.operator] ?? r.operator;
  if (r.operator === "IN_LIST" || r.operator === "NOT_IN_LIST") return `${r.fact.label} ${op}: ${lists[String(r.value)] ?? String(r.value)}`;
  if (r.operator === "IS_TRUE" || r.operator === "IS_FALSE" || r.operator === "EXISTS") return `${r.fact.label}: ${op}`;
  return `${r.fact.label} ${op} ${describeValue(r.value, r.fact.dataType, r.fact.unit, provinces)}`;
}
