// Profil → facts dönüşümü. Kurallar ham profile değil, bu düz haritaya bakar.
// Türetilmiş alanlar (firma yaşı, KOBİ ölçeği, teşvik bölgesi…) burada hesaplanır.

import { trDay } from "@/shared/utils/dates";
import type { Facts } from "./types";

/** Kurallarda kullanılabilecek tüm fact anahtarları. fact_definitions tablosu bununla seed'lenir. */
export const FACT_KEYS = {
  legalForm: "company.legal_form",
  province: "company.province",
  region: "company.investment_region",
  nace: "company.nace",
  naceSection: "company.nace_section",
  ageYears: "company.age_years",
  employeeCount: "company.employee_count",
  annualRevenue: "company.annual_revenue",
  balanceSheetTotal: "company.balance_sheet_total",
  smeScale: "company.sme_scale",
  isSme: "company.is_sme",
  isExporter: "company.is_exporter",
  exportRevenue: "company.export_revenue",
  womanFounder: "company.woman_founder",
  youngFounder: "company.young_founder",
  investmentAmount: "investment.amount",
} as const;

export type SmeScale = "MIKRO" | "KUCUK" | "ORTA" | "BUYUK";

/** Motorun beklediği şirket girdisi (Decimal'ler number'a çevrilmiş halde) */
export interface CompanyInput {
  legalForm: string | null;
  provinceCode: string | null;
  primaryNaceCode: string | null;
  foundedAt: Date | null;
  employeeCount: number | null;
  annualRevenue: number | null;
  balanceSheetTotal: number | null;
  isExporter: boolean | null;
  exportRevenue: number | null;
  hasWomanFounder: boolean | null;
  hasYoungFounder: boolean | null;
  plannedInvestmentAmount: number | null;
  extraFacts?: Record<string, string | number | boolean | null>;
}

export interface SmeThreshold {
  scale: Exclude<SmeScale, "BUYUK">;
  maxEmployees: number; // dahil (ör. "10'dan az" → 9)
  maxRevenue: number;
  maxBalance: number;
}

export interface FactReferences {
  /** il kodu → yatırım teşvik bölgesi (1-6) */
  regionByProvince: Record<string, number>;
  /** Yürürlükteki KOBİ eşikleri */
  smeThresholds: SmeThreshold[];
}

type Tri = boolean | null;

/** Bir ölçek eşiğine uyuyor mu? Üç değerli: true / false / null (bilinmiyor). */
function fitsThreshold(c: CompanyInput, t: SmeThreshold): Tri {
  if (c.employeeCount == null) return null;
  if (c.employeeCount > t.maxEmployees) return false;
  // Yönetmelik: net satış hasılatı VEYA mali bilançodan herhangi biri sınırı aşmamalı.
  const rev = c.annualRevenue == null ? null : c.annualRevenue <= t.maxRevenue;
  const bal = c.balanceSheetTotal == null ? null : c.balanceSheetTotal <= t.maxBalance;
  if (rev === true || bal === true) return true;
  if (rev === false && bal === false) return false;
  return null;
}

const SCALE_ORDER: Exclude<SmeScale, "BUYUK">[] = ["MIKRO", "KUCUK", "ORTA"];

export function computeSmeScale(
  c: CompanyInput,
  thresholds: SmeThreshold[],
): { scale: SmeScale | null; isSme: Tri } {
  const byScale = new Map(thresholds.map((t) => [t.scale, t]));
  let scale: SmeScale | null = null;
  let undecided = false;
  for (const s of SCALE_ORDER) {
    const t = byScale.get(s);
    if (!t) continue;
    const fit = fitsThreshold(c, t);
    if (fit === true) {
      scale = undecided ? null : s;
      break;
    }
    if (fit === null) undecided = true;
  }
  const orta = byScale.get("ORTA");
  const isSme = orta ? fitsThreshold(c, orta) : null;
  if (scale === null && !undecided && isSme === false) scale = "BUYUK";
  return { scale, isSme };
}

/** Kuruluş tarihinden bugüne geçen süre: tam yıl + sonraki yıldönümüne göre gün oranı.
 *  Bugün Türkiye takvimine göre belirlenir. Tam 3. yıldönümünde 3, ertesi gün 3'ten büyüktür;
 *  böylece "en fazla 3 yıl" sınırı günü gününe uygulanır. Gelecekteki tarih geçersizdir (null). */
export function ageInYears(foundedAt: Date | null, now: Date): number | null {
  if (!foundedAt) return null;
  const today = Date.parse(trDay(now));
  const [y, m, d] = [foundedAt.getUTCFullYear(), foundedAt.getUTCMonth(), foundedAt.getUTCDate()];
  const anniversary = (years: number) => Date.UTC(y + years, m, d);
  if (Number.isNaN(foundedAt.getTime()) || anniversary(0) > today) return null;
  let years = new Date(today).getUTCFullYear() - y;
  if (anniversary(years) > today) years -= 1;
  const fraction = (today - anniversary(years)) / (anniversary(years + 1) - anniversary(years));
  return Math.floor((years + fraction) * 10_000) / 10_000;
}

/**
 * Türetilmiş bir alan bilinmiyorsa kullanıcının girmesi gereken asıl alanlar.
 * Boş dizi: kaynak bilgiler tam, sorun ayarlarda (örn. eşik tablosu yüklenmemiş).
 */
export function missingSources(key: string, facts: Facts): string[] {
  const empty = (k: string) => facts[k] === null || facts[k] === undefined || facts[k] === "";
  switch (key) {
    case FACT_KEYS.region:
      return empty(FACT_KEYS.province) ? [FACT_KEYS.province] : [];
    case FACT_KEYS.naceSection:
      return empty(FACT_KEYS.nace) ? [FACT_KEYS.nace] : [];
    case FACT_KEYS.isSme:
    case FACT_KEYS.smeScale: {
      const out: string[] = empty(FACT_KEYS.employeeCount) ? [FACT_KEYS.employeeCount] : [];
      // Ciro ya da bilançodan biri yeter; ikisi de yoksa ciro istenir.
      if (empty(FACT_KEYS.annualRevenue)) out.push(FACT_KEYS.annualRevenue);
      else if (out.length === 0 && empty(FACT_KEYS.balanceSheetTotal)) out.push(FACT_KEYS.balanceSheetTotal);
      return out;
    }
    default:
      return empty(key) ? [key] : [];
  }
}

export function normalizeNace(code: string): string {
  return code.replace(/[.\s-]/g, "").toUpperCase();
}

export function buildFacts(c: CompanyInput, refs: FactReferences, now: Date): Facts {
  const { scale, isSme } = computeSmeScale(c, refs.smeThresholds);
  const facts: Facts = {
    [FACT_KEYS.legalForm]: c.legalForm,
    [FACT_KEYS.province]: c.provinceCode,
    [FACT_KEYS.region]: c.provinceCode ? (refs.regionByProvince[c.provinceCode] ?? null) : null,
    [FACT_KEYS.nace]: c.primaryNaceCode,
    [FACT_KEYS.naceSection]: c.primaryNaceCode ? normalizeNace(c.primaryNaceCode).charAt(0) : null,
    [FACT_KEYS.ageYears]: ageInYears(c.foundedAt, now),
    [FACT_KEYS.employeeCount]: c.employeeCount,
    [FACT_KEYS.annualRevenue]: c.annualRevenue,
    [FACT_KEYS.balanceSheetTotal]: c.balanceSheetTotal,
    [FACT_KEYS.smeScale]: scale,
    [FACT_KEYS.isSme]: isSme,
    [FACT_KEYS.isExporter]: c.isExporter,
    [FACT_KEYS.exportRevenue]: c.exportRevenue,
    [FACT_KEYS.womanFounder]: c.hasWomanFounder,
    [FACT_KEYS.youngFounder]: c.hasYoungFounder,
    [FACT_KEYS.investmentAmount]: c.plannedInvestmentAmount,
  };
  // Programa özel ek alanlar "extra." önekiyle eklenir, çekirdek alanları ezemez.
  for (const [k, v] of Object.entries(c.extraFacts ?? {})) {
    facts[`extra.${k}`] = v;
  }
  return facts;
}
