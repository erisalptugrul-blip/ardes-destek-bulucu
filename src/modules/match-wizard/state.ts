// Sihirbaz durumu, adım tanımları ve doğrulama.
// Doğrulama, API'nin kullandığı aynı Zod şemasıyla yapılır (modules/matching/schemas.ts).

import { companyProfileInputSchema, type MatchResultItem } from "@/modules/matching/schemas";
import { isDate } from "./date-input";
import { parseTurkishNumber } from "@/shared/utils/format";

export type Tri = "" | "true" | "false";

export interface WizardState {
  legalName: string;
  legalForm: string;
  provinceCode: string;
  primaryNaceCode: string;
  foundedAt: string;
  employeeCount: string;
  annualRevenue: string;
  balanceSheetTotal: string;
  plannedInvestmentAmount: string;
  isExporter: Tri;
  exportRevenue: string;
  hasWomanFounder: Tri;
  hasYoungFounder: Tri;
  /** Programa özel ek alanlar: ad (extra. öneksiz) → değer */
  extra: Record<string, string>;
}

export const INITIAL_STATE: WizardState = {
  legalName: "",
  legalForm: "",
  provinceCode: "",
  primaryNaceCode: "",
  foundedAt: "",
  employeeCount: "",
  annualRevenue: "",
  balanceSheetTotal: "",
  plannedInvestmentAmount: "",
  isExporter: "",
  exportRevenue: "",
  hasWomanFounder: "",
  hasYoungFounder: "",
  extra: {},
};

export type FieldName = Exclude<keyof WizardState, "extra"> | `extra.${string}`;
export type FieldErrors = Partial<Record<FieldName, string>>;

export const STEPS = [
  { id: 1, title: "Şirketiniz", short: "Şirket", description: "İl, faaliyet alanı ve kuruluş tarihi hangi desteklerin size açık olduğunu belirler." },
  { id: 2, title: "Büyüklük ve ciro", short: "Büyüklük", description: "KOBİ ölçeğinizi bu bilgilerle hesaplıyoruz." },
  { id: 3, title: "Planlarınız", short: "Planlar", description: "Önümüzdeki dönemde neye para harcayacağınızı işaretleyin. Listenizi buna göre hazırlayacağız." },
  { id: 4, title: "Size özel sorular", short: "Size özel", description: "Size uyanları işaretleyin. Uymayanları boş bırakın." },
] as const;

/** Harcama/plan seçimleri: işaretlenmeyen "hayır" sayılır, "bilinmiyor" değil. */
export const isNeed = (name: string) => name.startsWith("need_");

/**
 * Size özel sorular: tek engeli eksik bilgi olan desteklerin sorduğu alanlar.
 * Kesin elenmiş desteklerin soruları sorulmaz.
 */
export function followUpQuestions(results: MatchResultItem[], extraFields: ExtraFieldDef[], s: WizardState): ExtraFieldDef[] {
  // Şirket bilgisi de eksikse (ör. yatırım tutarı) buradaki yanıt sonucu değiştirmez, soru sorulmaz
  const missing = new Set(
    results
      .filter((r) => r.status === "PARTIAL" && r.failedRules.every((f) => f.reason === "MISSING_INFO" && f.missingFacts.every((m) => m.startsWith("extra."))))
      .flatMap((r) => r.failedRules.flatMap((f) => f.missingFacts)),
  );
  // Yalnızca kredi/kefalet programlarını ilgilendiren sorular formda ayrı ve isteğe bağlı gösterilir
  const forGrants = new Set(
    results
      .filter((r) => !r.program?.supportTypes?.includes("KREDI"))
      .flatMap((r) => (r.failedRules ?? []).flatMap((f) => f.missingFacts)),
  );
  return extraFields
    .filter((f) => !isNeed(f.name) && (missing.has(`extra.${f.name}`) || (s.extra[f.name] ?? "") !== ""))
    .map((f) => (forGrants.has(`extra.${f.name}`) || !missing.has(`extra.${f.name}`) ? f : { ...f, creditOnly: true }));
}

/** Boş kutu "hayır" sayılır. Bu ikisi sonuç sayfasında hatırlatılsın diye "bilinmiyor" kalır. */
const REMIND_IF_EMPTY = ["no_public_debt", "kosgeb_registered"];

export function closeQuestions(s: WizardState, asked: ExtraFieldDef[]): WizardState {
  const extra = { ...s.extra };
  for (const f of asked) if (f.dataType === "BOOLEAN" && !REMIND_IF_EMPTY.includes(f.name) && !extra[f.name]) extra[f.name] = "false";
  return { ...s, extra };
}

/** Alt soru → üst soru: üst soru işaretlenmeden alt soru gösterilmez */
const PARENT: Record<string, string> = {
  free_zone_export85: "free_zone",
  project_incentive_invited: "priority_product",
};

const QUESTION_GROUPS: { title: string; names: string[] }[] = [
  {
    title: "Ar-Ge ve ürün",
    names: [
      "university_partner", "foreign_rd_partner", "rd_joint_partner", "rd_customer_order", "public_rd_customer", "rd_center_staff", "technopark", "tenmak_area",
      "prototype_validated", "rd_product_ready", "rd_product_on_market", "own_patent", "priority_product", "project_incentive_invited", "hamle_invited",
      "bigg_alumni", "teknogirisim_badge", "lab_thresholds",
    ],
  },
  {
    title: "İşyeri ve üretim",
    names: [
      "industry_registry", "osb_located", "free_zone", "free_zone_export85", "iso50001", "wastewater_plant", "local_topic", "digital_maturity_report", "imports_inputs",
      "bio_control", "licensed_warehouse", "irrigation_project", "forestry_project", "rural_site", "ankara_outer_district", "tourism_certificate", "culture_certificate",
    ],
  },
];

/** Soruları başlıklara ayırır. Listede olmayan her soru "Şirketiniz" başlığına düşer. */
export function groupQuestions(questions: ExtraFieldDef[], extra: Record<string, string>) {
  const visible = questions.filter((q) => !PARENT[q.name] || extra[PARENT[q.name]] === "true");
  const listed = new Set(QUESTION_GROUPS.flatMap((g) => g.names));
  return [{ title: "Şirketiniz", items: visible.filter((q) => !listed.has(q.name)) }, ...QUESTION_GROUPS.map((g) => ({ title: g.title, items: visible.filter((q) => g.names.includes(q.name)) }))].filter(
    (g) => g.items.length > 0,
  );
}

const STEP_FIELDS: Record<number, string[]> = {
  1: ["legalName", "legalForm", "provinceCode", "primaryNaceCode", "foundedAt"],
  2: ["employeeCount", "annualRevenue", "balanceSheetTotal"],
  3: ["plannedInvestmentAmount", "isExporter", "exportRevenue", "hasWomanFounder", "hasYoungFounder"],
  4: ["extra"],
};

export function stepOfField(field: string): number {
  const base = field.startsWith("extra") ? "extra" : field;
  return Number(Object.entries(STEP_FIELDS).find(([, f]) => f.includes(base))?.[0] ?? 1);
}

const tri = (v: Tri) => (v === "" ? null : v === "true");
const num = (v: string) => (v.trim() === "" ? null : parseTurkishNumber(v));
const int = (v: string) => (v.trim() === "" ? null : Number(v.replace(/\./g, "")));

export interface ExtraFieldDef {
  name: string;
  label: string;
  dataType: string;
  unit: string | null;
  description: string | null;
  /** Yalnızca kredi/kefalet programları için sorulur */
  creditOnly?: boolean;
}

/** Sihirbaz durumunu /api/match "company" nesnesine çevirir. Boş alanlar null olur (motor "bilgi eksik" sayar). */
export function toCompanyPayload(s: WizardState, extraFields: ExtraFieldDef[]) {
  const extraFacts: Record<string, string | number | boolean | null> = {};
  for (const f of extraFields) {
    const v = s.extra[f.name] ?? "";
    if (isNeed(f.name)) {
      extraFacts[f.name] = v === "true";
      continue;
    }
    if (v === "") continue;
    extraFacts[f.name] = f.dataType === "BOOLEAN" ? v === "true" : f.dataType === "NUMBER" || f.dataType === "MONEY" ? num(v) : v;
  }
  return {
    legalForm: (s.legalForm || null) as "SAHIS" | "LIMITED" | "ANONIM" | "KOOPERATIF" | "DIGER" | null,
    provinceCode: s.provinceCode || null,
    primaryNaceCode: s.primaryNaceCode || null,
    foundedAt: s.foundedAt || null,
    employeeCount: int(s.employeeCount),
    annualRevenue: num(s.annualRevenue),
    balanceSheetTotal: num(s.balanceSheetTotal),
    isExporter: tri(s.isExporter),
    // "İhracat yapmıyorum" seçildiyse önceki tutar gönderilmez
    exportRevenue: s.isExporter === "false" ? null : num(s.exportRevenue),
    hasWomanFounder: tri(s.hasWomanFounder),
    hasYoungFounder: tri(s.hasYoungFounder),
    plannedInvestmentAmount: num(s.plannedInvestmentAmount),
    extraFacts,
  };
}

/** Sayaç için: planlar sorulmadan (3. adımdan önce) işaretsiz plan "hayır" değil "henüz bilinmiyor" sayılır. */
export function toCountPayload(s: WizardState, step: number, extraFields: ExtraFieldDef[]) {
  return toCompanyPayload(s, step < 3 ? extraFields.filter((f) => !isNeed(f.name)) : extraFields);
}

/** İlk adımın zorunlu dört alanından kaçı dolu (0-1) */
export const basicsProgress = (s: WizardState) => [s.legalForm, s.provinceCode, isDate(s.foundedAt), s.primaryNaceCode].filter(Boolean).length / 4;

/** Zod yolu (["company","extraFacts","founder_share_pct"] ya da "company.employeeCount") → form alan adı */
export function pathToField(path: (string | number)[] | string): FieldName {
  const parts = typeof path === "string" ? path.split(".") : path.map(String);
  const rest = parts[0] === "company" ? parts.slice(1) : parts;
  if (rest[0] === "extraFacts" && rest[1]) return `extra.${rest[1]}`;
  return rest[0] as FieldName;
}

/** Bir adımı doğrular. Şemaya ek olarak sihirbazın zorunlu tuttuğu alanları kontrol eder. */
export function validateStep(step: number, s: WizardState, extraFields: ExtraFieldDef[], today = new Date()): FieldErrors {
  const errors: FieldErrors = {};
  const fields = STEP_FIELDS[step];

  const r = companyProfileInputSchema.safeParse(toCompanyPayload(s, extraFields));
  if (!r.success) {
    for (const issue of r.error.issues) {
      const field = pathToField(issue.path as (string | number)[]);
      const base = field.startsWith("extra") ? "extra" : field;
      if (fields.includes(base) && !errors[field]) errors[field] = issue.message;
    }
  }

  // Sayı alanlarında harf girilmesi (parse NaN üretir) — şemanın mesajı yerine anlaşılır mesaj
  const numeric: [FieldName, string][] = [
    ["employeeCount", "Çalışan sayısı"],
    ["annualRevenue", "Ciro"],
    ["balanceSheetTotal", "Bilanço toplamı"],
    ["plannedInvestmentAmount", "Yatırım tutarı"],
    ["exportRevenue", "İhracat tutarı"],
  ];
  for (const [f, label] of numeric) {
    if (!fields.includes(f)) continue;
    const raw = s[f as keyof WizardState] as string;
    if (raw.trim() && !Number.isFinite(f === "employeeCount" ? Number(raw.replace(/\./g, "")) : parseTurkishNumber(raw)))
      errors[f] = `${label} için yalnızca rakam girin (örn. 42.000.000)`;
  }

  if (step === 1) {
    if (!s.legalForm) errors.legalForm = "Hukuki yapıyı seçin: bazı destekler yalnızca şirketlere açık";
    if (!s.foundedAt) errors.foundedAt = "Kuruluş tarihini girin: yeni işletme destekleri buna bağlı";
    else if (!isDate(s.foundedAt)) errors.foundedAt = "Tarihi gün.ay.yıl olarak yazın, örneğin 15.03.2021";
    else if (new Date(s.foundedAt) > today) errors.foundedAt = "Kuruluş tarihi gelecekte olamaz";
    if (!s.provinceCode) errors.provinceCode = "İl seçin: bölgesel destekler buna göre belirlenir";
    if (!s.primaryNaceCode) errors.primaryNaceCode = "Ana faaliyet alanınızı listeden seçin";
  }
  if (step === 2 && s.employeeCount.trim() === "") {
    errors.employeeCount = "Çalışan sayısını girin: KOBİ ölçeği için gerekli";
  }
  if (step === 2 && s.annualRevenue.trim() === "") {
    errors.annualRevenue = "Yıllık satışınızı girin: KOBİ ölçeği için gerekli";
  }
  if (step === 4) {
    for (const f of extraFields) {
      const v = s.extra[f.name] ?? "";
      if (f.unit === "%" && v !== "" && (Number.isNaN(num(v)) || (num(v) ?? 0) > 100))
        errors[`extra.${f.name}`] = `${f.label} 0 ile 100 arasında olmalı`;
    }
  }
  return errors;
}

// ── Taslak saklama (sayfa yenilense de kaybolmasın) ──────────

const DRAFT_KEY = "destek-wizard-draft-v2";

export function loadDraft(): { state: WizardState; step: number } | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state: WizardState; step: number };
    return { state: { ...INITIAL_STATE, ...parsed.state, extra: { ...parsed.state.extra } }, step: parsed.step };
  } catch {
    return null;
  }
}

export function saveDraft(state: WizardState, step: number) {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ state, step }));
  } catch {
    // Gizli sekme / kota: taslak saklanamaz, akış etkilenmez.
  }
}

export const RESULT_KEY = "destek-wizard-result-v4";
export function clearSavedResult() {
  try {
    sessionStorage.removeItem(RESULT_KEY);
  } catch {}
}
export function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {}
}
