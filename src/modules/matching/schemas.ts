// /api/match istek şeması ve yanıt tipleri — sunucu ve istemci (sihirbaz) ortak kullanır.
// "server-only" İÇERMEZ: tarayıcıda adım adım doğrulama için de kullanılır.

import { z } from "zod";
import type { PublicCall } from "@/modules/programs/public";
import type { ProgramMatchResult } from "./evaluate-program-match";


const money = z.number().finite().nonnegative("Tutar negatif olamaz").max(1e13, "Tutar çok büyük");

/** API için şirket profili. Bilinmeyen alanlar null ya da hiç gönderilmeyebilir (motor "bilgi eksik" sayar). */
export const companyProfileInputSchema = z
  .object({
    legalForm: z.enum(["SAHIS", "LIMITED", "ANONIM", "KOOPERATIF", "DIGER"]).nullish(),
    provinceCode: z.string().regex(/^\d{2}$/, "İl kodu iki haneli plaka kodu olmalı (örn. \"22\")").nullish(),
    primaryNaceCode: z.string().regex(/^[A-U](\.\d{2}(\.\d{1,2}(\.\d{2})?)?)?$/, "NACE kodu biçimi: \"C.25.62.01\"").nullish(),
    foundedAt: z.iso.date("Tarih YYYY-AA-GG biçiminde olmalı").nullish(),
    employeeCount: z.number().int("Tam sayı olmalı").min(0).max(1_000_000).nullish(),
    annualRevenue: money.nullish(),
    balanceSheetTotal: money.nullish(),
    isExporter: z.boolean().nullish(),
    exportRevenue: money.nullish(),
    hasWomanFounder: z.boolean().nullish(),
    hasYoungFounder: z.boolean().nullish(),
    plannedInvestmentAmount: money.nullish(),
    /** Programa özel alanlar (facts.json'daki "extra." önekli alanlar, önek olmadan) */
    extraFacts: z
      .record(z.string().regex(/^[a-z0-9_]+$/, "Anahtar küçük harf, rakam ve alt çizgi içermeli"), z.union([z.string().max(200), z.number().finite(), z.boolean(), z.null()]))
      .refine((o) => Object.keys(o).length <= 250, "En fazla 250 ek alan gönderilebilir")
      .default({}),
    /** Firmanın belgeleri: belge kodu → durum */
    documents: z
      .record(z.string().regex(/^[A-Z0-9_]+$/, "Belge kodu büyük harf olmalı"), z.enum(["VAR", "YOK", "SURESI_DOLMUS"]))
      .default({}),
  })
  .strict()
  .refine((c) => !(c.isExporter === false && (c.exportRevenue ?? 0) > 0), {
    path: ["exportRevenue"],
    message: "isExporter false iken ihracat tutarı girilemez",
  });

export const matchRequestSchema = z
  .object({
    company: companyProfileInputSchema,
    /** Sadece belirli programları değerlendir (UUID). Verilmezse tüm aktif programlar. */
    programIds: z.array(z.uuid("Geçerli bir program kimliği (UUID) girin")).min(1).max(500).optional(),
    /** score: skor (yüksek → düşük, uygun olmayanlar en sonda); status: önce uygun, sonra kısmen, sonra uygun değil */
    sortBy: z.enum(["score", "status"]).default("score"),
    /** false ise "uygun değil" sonuçları yanıta eklenmez */
    includeNotEligible: z.boolean().default(true),
  })
  .strict();

export type MatchRequest = z.infer<typeof matchRequestSchema>;

// ── Yanıt tipleri ─────────────────────────────────────────────

export interface MatchResultItem extends ProgramMatchResult {
  program: {
    id: string;
    code: string;
    slug: string;
    name: string;
    summary: string;
    institution: string;
    supportTypes: string[];
    verified: boolean;
    calls: PublicCall[];
  };
}

export interface MatchResponse {
  asOf: string;
  engineVersion: string;
  summary: { evaluated: number; eligible: number; partial: number; notEligible: number };
  results: MatchResultItem[];
}

