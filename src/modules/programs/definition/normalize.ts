// JSON tanımı → motorun ve veritabanının kullandığı normalize yapı (saf, DB'siz).
// Aynı çıktı hem içe aktarıcıda (DB'ye yazmak için) hem testlerde (doğrudan motoru çalıştırmak için) kullanılır.

import { createHash } from "node:crypto";
import type {
  BenefitDTO,
  ConditionExpr,
  GroupDTO,
  Operator,
  ProgramCallDTO,
  ProgramDocumentDTO,
  RuleDTO,
  RuleSetDTO,
  Severity,
} from "@/modules/eligibility";
import type { DefConditionExpr, DefNode, ProgramDefinition } from "./schema";
import { trEndOfDay, trStartOfDay } from "@/shared/utils/dates";

const up = <T extends string>(s: string) => s.toUpperCase() as T;

export function toConditionExpr(e: DefConditionExpr): ConditionExpr {
  if ("all" in e) return { all: e.all.map(toConditionExpr) };
  if ("any" in e) return { any: e.any.map(toConditionExpr) };
  return { factKey: e.fact, operator: up<Operator>(e.operator), value: e.value };
}

/** Bir ifadede geçen tüm alan anahtarları, (alan, operatör) çiftleri ve liste kodları (içe aktarmada DB'ye karşı doğrulanır) */
export function collectRefs(
  e: DefConditionExpr,
  out: { facts: Set<string>; lists: Set<string>; usages?: { path: string; fact: string; operator: string }[] } = { facts: new Set(), lists: new Set() },
  path = "",
) {
  if ("all" in e) e.all.forEach((x, i) => collectRefs(x, out, `${path}.all.${i}`));
  else if ("any" in e) e.any.forEach((x, i) => collectRefs(x, out, `${path}.any.${i}`));
  else {
    out.facts.add(e.fact);
    out.usages?.push({ path, fact: e.fact, operator: e.operator });
    if (e.operator === "in_list" || e.operator === "not_in_list") out.lists.add(String(e.value));
  }
  return out;
}

export interface NormalizedRuleSet {
  groups: GroupDTO[];
  rules: RuleDTO[];
  benefits: Omit<BenefitDTO, "id">[];
  documents: { code: string; isMandatory: boolean; stage: "BASVURU" | "ODEME"; condition: ConditionExpr | null }[];
  /** Kurallarda kullanılan (alan, operatör) çiftleri — izin verilen operatör kontrolü için */
  usages: { path: string; fact: string; operator: string }[];
  lists: Set<string>;
}

/** Ağacı düzleştirir. Gruplara ve kurallara geçici, deterministik kimlikler verir (g0, g1…, r0, r1…). */
export function normalizeDefinition(def: ProgramDefinition): NormalizedRuleSet {
  const groups: GroupDTO[] = [];
  const rules: RuleDTO[] = [];
  const usages: NormalizedRuleSet["usages"] = [];
  const lists = new Set<string>();

  const walk = (node: DefNode, parent: string | null, order: number, path: string) => {
    if (node.type === "group") {
      const id = `g${groups.length}`;
      groups.push({
        id,
        parentGroupId: parent,
        logic: up(node.logic),
        severity: up<Severity>(node.severity),
        label: node.label ?? null,
        messageFail: node.messages?.fail ?? null,
        messageUnknown: node.messages?.unknown ?? null,
        ref: node.ref ?? null,
        sortOrder: order,
      });
      node.items.forEach((child, i) => walk(child, id, i, `${path}.items.${i}`));
      return;
    }
    const id = `r${rules.length}`;
    rules.push({
      id,
      groupId: parent!,
      factKey: node.fact,
      operator: up<Operator>(node.operator),
      value: node.value,
      severity: up<Severity>(node.severity),
      weight: node.weight,
      label: node.label,
      messageFail: node.messages?.fail ?? node.label,
      messageUnknown: node.messages?.unknown ?? null,
      fixHint: node.hint ?? null,
      ref: node.ref ?? null,
      sortOrder: order,
    });
    usages.push({ path, fact: node.fact, operator: node.operator });
    if (node.operator === "in_list" || node.operator === "not_in_list") lists.add(String(node.value));
  };
  walk(def.eligibility, null, 0, "eligibility");

  const benefits = def.benefits.map((b) => ({
    name: b.name,
    kind: up(b.kind),
    calcType: up<BenefitDTO["calcType"]>(b.calc),
    baseFactKey: b.base ?? null,
    rate: b.rate ?? null,
    minAmount: b.min ?? null,
    maxAmount: b.max ?? null,
    condition: b.when ? toConditionExpr(b.when) : null,
    modifiers: b.modifiers.map((m) => ({
      label: m.label,
      condition: toConditionExpr(m.when),
      rateDelta: m.addRate,
      maxDelta: m.addMax,
    })),
    countsInTotal: b.countsInTotal,
    notes: b.notes ?? null,
  }));

  const documents = def.documents.map((d) => ({
    code: d.code,
    isMandatory: d.mandatory,
    stage: up<"BASVURU" | "ODEME">(d.stage),
    condition: d.when ? toConditionExpr(d.when) : null,
  }));

  return { groups, rules, benefits, documents, usages, lists };
}

/** Kural seti içeriğinin özeti. Sadece kuralları etkileyen alanlar dahil; metin düzeltmesi de yeni versiyon sayılır. */
export function ruleSetHash(def: ProgramDefinition): string {
  const content = {
    eligibility: def.eligibility,
    benefits: def.benefits,
    documents: def.documents,
    effectiveFrom: def.effectiveFrom ?? null,
    effectiveTo: def.effectiveTo ?? null,
  };
  return createHash("sha256").update(JSON.stringify(content)).digest("hex").slice(0, 16);
}

/** Testler ve önizleme için: tanımı DB'ye yazmadan doğrudan motorun RuleSetDTO'suna çevirir */
export function definitionToRuleSetDTO(def: ProgramDefinition, documentNames: Record<string, string> = {}): RuleSetDTO {
  const n = normalizeDefinition(def);
  const calls: ProgramCallDTO[] = def.calls.map((c) => ({
    opensAt: c.opensAt ? trStartOfDay(c.opensAt) : null,
    closesAt: c.closesAt ? trEndOfDay(c.closesAt) : null,
    isContinuous: c.continuous,
  }));
  const documents: ProgramDocumentDTO[] = n.documents.map((d) => ({
    documentId: d.code,
    code: d.code,
    name: documentNames[d.code] ?? d.code,
    isMandatory: d.isMandatory,
    stage: d.stage,
    condition: d.condition,
  }));
  return {
    id: `def:${def.code}`,
    programId: def.code,
    groups: n.groups,
    rules: n.rules,
    benefits: n.benefits.map((b, i) => ({ ...b, id: `b${i}` })),
    documents,
    calls,
  };
}
