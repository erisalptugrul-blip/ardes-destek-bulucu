// Kural motoru tipleri — Prisma'dan bağımsız düz DTO'lar.
// Motor saf fonksiyonlardan oluşur: DB, Next.js ve sistem saati tanımaz.

export const ENGINE_VERSION = "1.1.0";

export type Outcome = "PASS" | "FAIL" | "UNKNOWN";
export type Severity = "BLOCKING" | "FIXABLE" | "SCORING";
export type GroupLogic = "ALL" | "ANY";
export type MatchStatus = "ELIGIBLE" | "PARTIAL" | "INELIGIBLE";
export type CallStatus = "OPEN" | "CLOSED" | "CONTINUOUS" | "UNKNOWN";

export type Operator =
  | "EQ"
  | "NEQ"
  | "IN"
  | "NOT_IN"
  | "GT"
  | "GTE"
  | "LT"
  | "LTE"
  | "BETWEEN"
  | "IS_TRUE"
  | "IS_FALSE"
  | "EXISTS"
  | "NACE_PREFIX_IN"
  | "NACE_PREFIX_NOT_IN"
  | "IN_LIST"
  | "NOT_IN_LIST";

export type FactValue = string | number | boolean | null;
export type Facts = Record<string, FactValue>;

/** Tek bir koşul (kural satırı veya modifier/belge koşulu) */
export interface Condition {
  factKey: string;
  operator: Operator;
  value?: unknown;
}

/** Destek kalemi, oran artışı ve belge koşulları için birleşik ifade: tek koşul ya da VE/VEYA listesi */
export type ConditionExpr = Condition | { all: ConditionExpr[] } | { any: ConditionExpr[] };

export interface RuleDTO extends Condition {
  id: string;
  groupId: string;
  severity: Severity;
  weight: number;
  label: string;
  messageFail: string;
  messageUnknown?: string | null;
  fixHint?: string | null;
  /** Mevzuat dayanağı */
  ref?: string | null;
  sortOrder?: number;
}

export interface GroupDTO {
  id: string;
  parentGroupId: string | null;
  logic: GroupLogic;
  severity: Severity;
  label?: string | null;
  messageFail?: string | null;
  messageUnknown?: string | null;
  /** Mevzuat dayanağı */
  ref?: string | null;
  sortOrder?: number;
}

export interface BenefitModifier {
  label: string;
  condition: ConditionExpr;
  rateDelta?: number;
  maxDelta?: number;
}

export interface BenefitDTO {
  id: string;
  name: string;
  kind: string;
  calcType: "FIXED" | "RATE" | "RATE_CAPPED" | "INFO_ONLY";
  baseFactKey?: string | null;
  rate?: number | null;
  minAmount?: number | null;
  maxAmount?: number | null;
  modifiers: BenefitModifier[];
  countsInTotal: boolean;
  notes?: string | null;
  /** Kalem yalnızca bu koşul sağlanırsa uygulanır (örn. sadece 6. bölge) */
  condition?: ConditionExpr | null;
}

export interface ProgramDocumentDTO {
  documentId: string;
  code: string;
  name: string;
  whereToGet?: string | null;
  isMandatory: boolean;
  stage: "BASVURU" | "ODEME";
  condition?: ConditionExpr | null;
}

export interface ProgramCallDTO {
  opensAt: Date | null;
  closesAt: Date | null;
  isContinuous: boolean;
}

export interface RuleSetDTO {
  id: string;
  programId: string;
  groups: GroupDTO[];
  rules: RuleDTO[];
  benefits: BenefitDTO[];
  documents: ProgramDocumentDTO[];
  calls: ProgramCallDTO[];
}

/** Motorun ihtiyaç duyduğu referans veriler (DB'den önceden yüklenir) */
export interface EvalContext {
  /** reference_lists: code → değerler */
  lists: Record<string, string[]>;
  /** fact_definitions: anahtar → veri tipi (NACE alanlarında liste eşleşmesi önek bazlı yapılır) */
  factTypes?: Record<string, string>;
}

// ── Çıktılar ──

export interface CheckOutcome {
  id: string;
  kind: "rule" | "group";
  label: string;
  severity: Severity;
  outcome: Outcome;
  message: string | null;
  fixHint: string | null;
  factKey: string | null;
  actual: FactValue | undefined;
  /** UNKNOWN sonucuna yol açan alanlar (kapanmış dallardakiler hariç) */
  unknownFacts: string[];
}

export interface BenefitLine {
  id: string;
  name: string;
  kind: string;
  min: number | null;
  max: number | null;
  countsInTotal: boolean;
  appliedModifiers: string[];
  possibleModifiers: string[];
  note: string | null;
  /** Kalemin uygulanması bilinmeyen bir koşula bağlı */
  conditional: boolean;
}

export interface BenefitEstimate {
  lines: BenefitLine[];
  totalMin: number | null;
  totalMax: number | null;
  /** Tutar kesin mi: toplama giren en az bir kalem var, hepsi hesaplandı ve hiçbiri bilinmeyen bir koşula bağlı değil */
  complete: boolean;
}

export interface DocumentCheck {
  documentId: string;
  code: string;
  name: string;
  whereToGet: string | null;
  stage: "BASVURU" | "ODEME";
  isMandatory: boolean;
  /** Belge koşula bağlı ve koşul bilinmiyor */
  conditional: boolean;
  status: "VAR" | "YOK" | "SURESI_DOLMUS";
}

export interface ProgramEvaluation {
  ruleSetId: string;
  programId: string;
  status: MatchStatus;
  score: number;
  checks: CheckOutcome[];
  benefit: BenefitEstimate;
  documents: DocumentCheck[];
  callStatus: CallStatus;
}
