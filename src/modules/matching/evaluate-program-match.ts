// evaluateProgramMatch — saf (pure), tip güvenli eşleştirme fonksiyonu.
//
// • Veritabanı, ağ, dosya sistemi ve sistem saati kullanmaz: aynı girdi her zaman aynı çıktıyı verir.
// • Girdileri değiştirmez.
// • Kural tanımı olarak doğrudan program JSON'unu (ProgramDefinition) alır; hiçbir şart kodda yazılı değildir.
//
// Kullanım:
//   const def = programDefinitionSchema.parse(json);
//   const result = evaluateProgramMatch(company, def, context);

import {
  buildFacts,
  evaluateProgram,
  FACT_KEYS,
  missingSources,
  type CompanyInput,
  type FactReferences,
  type FactValue,
  type ProgramEvaluation,
  type RuleSetDTO,
} from "@/modules/eligibility";
import { ENUM_LABELS } from "@/modules/programs/describe";
import { definitionToRuleSetDTO } from "@/modules/programs/definition/normalize";
import type { ProgramDefinition } from "@/modules/programs/definition/schema";

// ── Girdi tipleri ─────────────────────────────────────────────

export type DocumentStatus = "VAR" | "YOK" | "SURESI_DOLMUS";

export interface CompanyProfile extends CompanyInput {
  /** Firmanın elindeki belgeler: belge kodu → durum. Listede olmayan belge "YOK" sayılır. */
  documents?: Record<string, DocumentStatus>;
}

export interface MatchContext {
  /** Değerlendirme tarihi — firma yaşı ve çağrı durumu buna göre hesaplanır (saflık için dışarıdan verilir). */
  asOf: Date;
  /** İl → teşvik bölgesi ve KOBİ eşikleri */
  references: FactReferences;
  /** Adlandırılmış listeler (in_list / not_in_list için) */
  lists?: Record<string, string[]>;
  /** Alan sözlüğü (facts.json): etiket, tip, birim — açıklama metinleri için */
  factCatalog?: Record<string, { label: string; dataType: string; unit?: string | null }>;
  /** İl kodu → ad ve liste kodu → ad: metinlerde kod yerine ad göstermek için */
  provinceNames?: Record<string, string>;
  listNames?: Record<string, string>;
  /** Belge kataloğu (documents.json): kod → ad, nereden alınır */
  documentCatalog?: Record<string, { name: string; whereToGet?: string | null }>;
}

// ── Çıktı tipleri ─────────────────────────────────────────────

export type MatchStatus = "ELIGIBLE" | "PARTIAL" | "NOT_ELIGIBLE";
export type RuleSeverity = "blocking" | "fixable" | "scoring";

export interface PassedRule {
  label: string;
  severity: RuleSeverity;
  ref: string | null;
}

export interface FailedRule {
  label: string;
  severity: RuleSeverity;
  /** FAILED: şart sağlanmıyor · MISSING_INFO: firma bilgisi eksik · UNCHECKABLE: bilgi var ama ayar eksik (örn. liste yüklenmemiş) */
  reason: "FAILED" | "MISSING_INFO" | "UNCHECKABLE";
  /** Kural tanımındaki kullanıcı mesajı */
  message: string;
  /** "Bu şartı sağlamak için ne yapılmalı?" */
  howToFix: string;
  /** Firmanın mevcut değeri (tekil kurallarda) */
  currentValue: string | null;
  /** Karar için eksik olan alanların anahtarları (yalnızca MISSING_INFO'da dolu) */
  missingFacts: string[];
  ref: string | null;
}

export interface MissingDocument {
  code: string;
  name: string;
  stage: "BASVURU" | "ODEME";
  mandatory: boolean;
  /** Belgenin istenip istenmeyeceği eksik bir bilgiye bağlı */
  conditional: boolean;
  expired: boolean;
  whereToGet: string | null;
}

export interface ProgramMatchResult {
  programCode: string;
  status: MatchStatus;
  /** 0-100. Eleme/tamamlanabilir şartlar %80, puan şartları %20 ağırlıklı. */
  matchScore: number;
  passedRules: PassedRule[];
  /** Önce eleyici, sonra tamamlanabilir; her grupta kesin sağlanmayanlar bilgi eksiklerinden önce */
  failedRules: FailedRule[];
  missingDocuments: MissingDocument[];
  estimatedSupport: { min: number | null; max: number | null; complete: boolean };
  /** Bu firmaya uygulanan destek kalemleri */
  benefits: { name: string; kind: string; min: number | null; max: number | null; note: string | null }[];
  callStatus: ProgramEvaluation["callStatus"];
}

// ── Metin üretimi ─────────────────────────────────────────────

const OP_TEXT: Record<string, string> = {
  EQ: "eşit olmalı:", NEQ: "şuna eşit olmamalı:", IN: "şunlardan biri olmalı:", NOT_IN: "şunlardan biri olmamalı:",
  GT: "şundan büyük olmalı:", GTE: "en az", LT: "şundan küçük olmalı:", LTE: "en fazla", BETWEEN: "şu aralıkta olmalı:",
  IS_TRUE: "", IS_FALSE: "", EXISTS: "girilmiş olmalı",
  NACE_PREFIX_IN: "şu kodlarla başlamalı:", NACE_PREFIX_NOT_IN: "şu kodlarla başlamamalı:",
  IN_LIST: "şu listede olmalı:", NOT_IN_LIST: "şu listede olmamalı:",
};

const tl = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

function formatValue(v: unknown, f?: { dataType: string; unit?: string | null }, provinces: Record<string, string> = {}): string {
  if (v === null || v === undefined) return "girilmemiş";
  if (typeof v === "boolean") return v ? "Evet" : "Hayır";
  if (Array.isArray(v)) return v.map((x) => formatValue(x, f, provinces)).join(", ");
  if (typeof v === "number") {
    if (f?.dataType === "MONEY") return `${tl.format(v)} TL`;
    if (f?.unit === "%") return `%${tl.format(v)}`;
    return `${tl.format(v)}${f?.unit ? ` ${f.unit}` : ""}`;
  }
  const s = String(v);
  return (f?.dataType === "PROVINCE" ? provinces[s] : ENUM_LABELS[s]) ?? s;
}

/** 3,0548 → "3 yıl 20 gün": sınırı birkaç günle aşan firmada "3 yıl" yazıp yanıltmamak için */
function formatAge(years: number): string {
  const whole = Math.floor(years);
  const days = Math.round((years - whole) * 365);
  return [whole > 0 || days === 0 ? `${whole} yıl` : null, days > 0 ? `${days} gün` : null].filter(Boolean).join(" ");
}

const SEVERITY: Record<string, RuleSeverity> = { BLOCKING: "blocking", FIXABLE: "fixable", SCORING: "scoring" };

/** VEYA grubunun seçeneklerinin etiketleri (kural setindeki sırayla) */
function optionLabels(rs: RuleSetDTO, groupId: string): string[] {
  return [
    ...rs.rules.filter((r) => r.groupId === groupId).map((r) => ({ order: r.sortOrder ?? 0, label: r.label })),
    ...rs.groups.filter((g) => g.parentGroupId === groupId).map((g) => ({ order: g.sortOrder ?? 0, label: g.label ?? "Alt koşullar" })),
  ]
    .sort((a, b) => a.order - b.order)
    .map((c) => c.label);
}

// ── Ana fonksiyonlar ──────────────────────────────────────────

/**
 * Motorun kural seti biçimiyle (veritabanından yüklenen RuleSetDTO) çalışan saf eşleştirme.
 * API ve arayüz bunu kullanır; evaluateProgramMatch ise JSON tanımı için ince bir sarmalayıcıdır.
 */
export function evaluateRuleSetMatch(
  companyProfile: CompanyProfile,
  ruleSet: RuleSetDTO,
  context: MatchContext,
  options: { programCode: string },
): ProgramMatchResult {
  const { documents: ownedByCode = {}, ...company } = companyProfile;
  const catalog = context.factCatalog ?? {};
  const docCatalog = context.documentCatalog ?? {};

  // Firmanın belgeleri kodla gelir; kural setindeki belgeler kimlikle eşleşir.
  const ownedDocs = Object.fromEntries(
    ruleSet.documents.filter((d) => ownedByCode[d.code]).map((d) => [d.documentId, ownedByCode[d.code]]),
  );
  const ruleById = new Map(ruleSet.rules.map((r) => [r.id, r]));
  const refById = new Map([...ruleSet.rules, ...ruleSet.groups].map((x) => [x.id, x.ref ?? null]));

  const facts = buildFacts(company, context.references, context.asOf);
  const evaluation = evaluateProgram(
    ruleSet,
    facts,
    { lists: context.lists ?? {}, factTypes: Object.fromEntries(Object.entries(catalog).map(([k, f]) => [k, f.dataType])) },
    ownedDocs,
    context.asOf,
  );
  // Yaş kuruluş tarihinden hesaplanır; kullanıcıdan istenecek bilgi tarihtir.
  const factLabel = (key: string) => (key === FACT_KEYS.ageYears ? "Kuruluş tarihi" : (catalog[key]?.label ?? key));
  const valueOf = (key: string): FactValue | undefined => facts[key];

  const passedRules: PassedRule[] = [];
  const failedRules: FailedRule[] = [];

  for (const check of evaluation.checks) {
    if (check.severity === "SCORING") continue; // Puan şartları elemeye girmez, listeye de alınmaz
    const severity = SEVERITY[check.severity];
    const ref = refById.get(check.id) ?? null;

    if (check.outcome === "PASS") {
      passedRules.push({ label: check.label, severity, ref });
      continue;
    }

    let howToFix: string;
    let currentValue: string | null = null;
    let missingFacts: string[] = [];
    let reason: FailedRule["reason"] = "FAILED";

    if (check.kind === "rule") {
      const key = ruleById.get(check.id)!.factKey;
      const v = valueOf(key);
      currentValue = key === FACT_KEYS.ageYears && typeof v === "number" ? formatAge(v) : formatValue(v, catalog[key], context.provinceNames);
    }

    if (check.outcome === "UNKNOWN") {
      missingFacts = [...new Set(check.unknownFacts.flatMap((k) => missingSources(k, facts)))];
      const vagueNace = check.unknownFacts.find((k) => catalog[k]?.dataType === "NACE" && valueOf(k) != null);
      if (missingFacts.length > 0) {
        reason = "MISSING_INFO";
        howToFix = `Firma profilinde ${missingFacts.map((k) => `"${factLabel(k)}"`).join(", ")} bilgisini doldurun.`;
        // Önce bilgi girilir; ipucu, bilgi girildikten sonra şart sağlanmazsa ne yapılacağını söyler.
        if (check.fixHint) howToFix += ` Şart sağlanmıyorsa: ${check.fixHint}`;
      } else if (vagueNace && String(valueOf(vagueNace)).length < 10) {
        reason = "MISSING_INFO";
        missingFacts = [vagueNace];
        howToFix = `NACE kodunu daha ayrıntılı girin (örn. "C.25.62.01"); "${valueOf(vagueNace)}" bu şart için fazla genel.`;
      } else {
        reason = "UNCHECKABLE";
        howToFix = "Bu şart şu an otomatik kontrol edilemiyor. Program duyurusundan kontrol edin.";
      }
    } else if (check.kind === "rule") {
      const rule = ruleById.get(check.id)!;
      const f = catalog[rule.factKey];
      const label = catalog[rule.factKey]?.label ?? rule.factKey;
      const expected = rule.operator.endsWith("IN_LIST") ? (context.listNames?.[String(rule.value)] ?? String(rule.value)) : formatValue(rule.value, f, context.provinceNames);
      const requirement = ["IS_TRUE", "IS_FALSE"].includes(rule.operator)
        ? `"${label}" ${rule.operator === "IS_TRUE" ? "evet" : "hayır"} olmalı`
        : `"${label}" ${OP_TEXT[rule.operator]} ${expected}`.trim();
      howToFix = check.fixHint
        ? `${check.fixHint} (Şart: ${requirement}; mevcut: ${currentValue}.)`
        : `Şart: ${requirement}. Mevcut değer: ${currentValue}.`;
    } else {
      // VEYA grubu: alternatiflerden birini sağlamak yeter
      howToFix = `Şu seçeneklerden birini sağlayın: ${optionLabels(ruleSet, check.id).map((l) => `“${l}”`).join(" veya ")}.`;
    }

    failedRules.push({
      label: check.label,
      severity,
      reason,
      message: check.message ?? check.label,
      howToFix,
      currentValue,
      missingFacts,
      ref,
    });
  }

  // Sıra: eleyici-sağlanmıyor → eleyici-bilgi eksik → tamamlanabilir-sağlanmıyor → tamamlanabilir-bilgi eksik.
  // Böylece kullanıcı asıl engeli ilk sırada görür.
  const rank = (f: FailedRule) => (f.severity === "blocking" ? 0 : 2) + (f.reason === "FAILED" ? 0 : 1);
  failedRules.sort((a, b) => rank(a) - rank(b));

  const missingDocuments: MissingDocument[] = evaluation.documents
    .filter((d) => d.status !== "VAR")
    .map((d) => ({
      code: d.code,
      name: docCatalog[d.code]?.name ?? d.name,
      stage: d.stage,
      mandatory: d.isMandatory,
      conditional: d.conditional,
      expired: d.status === "SURESI_DOLMUS",
      whereToGet: docCatalog[d.code]?.whereToGet ?? null,
    }));

  return {
    programCode: options.programCode,
    status: evaluation.status === "INELIGIBLE" ? "NOT_ELIGIBLE" : evaluation.status,
    matchScore: evaluation.score,
    passedRules,
    failedRules,
    missingDocuments,
    estimatedSupport: {
      min: evaluation.benefit.totalMin,
      max: evaluation.benefit.totalMax,
      complete: evaluation.benefit.complete,
    },
    benefits: evaluation.benefit.lines.map((l) => ({ name: l.name, kind: l.kind, min: l.min, max: l.max, note: l.note })),
    callStatus: evaluation.callStatus,
  };
}

/** JSON program tanımıyla (prisma/data/programs/*.json) çalışan saf eşleştirme. */
export function evaluateProgramMatch(
  companyProfile: CompanyProfile,
  programRules: ProgramDefinition,
  context: MatchContext,
): ProgramMatchResult {
  const names = Object.fromEntries(Object.entries(context.documentCatalog ?? {}).map(([k, d]) => [k, d.name]));
  return evaluateRuleSetMatch(companyProfile, definitionToRuleSetDTO(programRules, names), context, { programCode: programRules.code });
}
