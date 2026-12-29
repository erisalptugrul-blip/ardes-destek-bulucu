import { z } from "zod";
import { parseTurkishNumber } from "@/shared/utils/format";

// Boş alan → null ("bilinmiyor"). Motor null'u UNKNOWN sayar, "hayır" değil.

const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const optionalText = z.preprocess(emptyToNull, z.string().trim().max(200).nullable());

const money = z.preprocess(
  (v) => (typeof v === "string" ? parseTurkishNumber(v) : v),
  z.number({ error: "Geçerli bir tutar girin (örn. 42.000.000)" }).nonnegative("Tutar negatif olamaz").nullable(),
);

const intField = (label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? null : Number(v)) : v),
    z.number({ error: `${label} sayı olmalı` }).int(`${label} tam sayı olmalı`).nonnegative().nullable(),
  );

/** "true" / "false" / "" → true / false / null */
const triState = z.preprocess(
  (v) => (v === "true" ? true : v === "false" ? false : null),
  z.boolean().nullable(),
);

export const LEGAL_FORMS = {
  SAHIS: "Şahıs işletmesi",
  LIMITED: "Limited şirket",
  ANONIM: "Anonim şirket",
  KOOPERATIF: "Kooperatif",
  DIGER: "Diğer",
} as const;

export const companySchema = z
  .object({
    legalName: z.string().trim().min(2, "Firma unvanı en az 2 karakter olmalı").max(200),
    taxNumber: z.preprocess(
      emptyToNull,
      z.string().trim().regex(/^\d{10,11}$/, "VKN 10, TCKN 11 haneli olmalı").nullable(),
    ),
    legalForm: z.preprocess(emptyToNull, z.enum(Object.keys(LEGAL_FORMS) as [keyof typeof LEGAL_FORMS]).nullable()),
    provinceCode: z.preprocess(emptyToNull, z.string().regex(/^\d{2}$/).nullable()),
    primaryNaceCode: optionalText,
    foundedAt: z.preprocess(
      (v) => (typeof v === "string" && v ? new Date(`${v}T00:00:00Z`) : null),
      z.date({ error: "Geçerli bir tarih girin" }).nullable(),
    ),
    employeeCount: intField("Çalışan sayısı"),
    annualRevenue: money,
    revenueYear: z.preprocess(
      (v) => (typeof v === "string" ? (v.trim() === "" ? null : Number(v)) : v),
      z.number().int().min(2000, "Yıl geçersiz").max(2100, "Yıl geçersiz").nullable(),
    ),
    balanceSheetTotal: money,
    isExporter: triState,
    exportRevenue: money,
    hasWomanFounder: triState,
    hasYoungFounder: triState,
    plannedInvestmentAmount: money,
  })
  .refine((d) => !(d.isExporter === false && d.exportRevenue && d.exportRevenue > 0), {
    path: ["exportRevenue"],
    message: "İhracat yapmıyor seçiliyken ihracat tutarı girilemez",
  });

export type CompanyFormValues = z.infer<typeof companySchema>;

export type CompanyFormState = {
  /** Çekirdek alanlar + "extra.*" ek alanlar */
  errors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};
