// Destek programı tanım formatı (JSON) — tip güvenli şema.
//
// Mevzuat değiştiğinde yalnızca prisma/data/programs/*.json dosyası güncellenir ve
// `npm run programs:import` çalıştırılır. Kurallar kodda değil, bu dosyalarda yaşar.
// İçerik değiştiyse yeni bir kural seti versiyonu yayınlanır; eski sonuçlar eski versiyona bağlı kalır.

import { z } from "zod";

// ── Operatörler ───────────────────────────────────────────────

export const OPERATORS = [
  "eq", "neq", "in", "not_in", "gt", "gte", "lt", "lte", "between",
  "is_true", "is_false", "exists",
  "nace_prefix_in", "nace_prefix_not_in", "in_list", "not_in_list",
] as const;
export type DefOperator = (typeof OPERATORS)[number];

const NO_VALUE: DefOperator[] = ["is_true", "is_false", "exists"];
const ARRAY_VALUE: DefOperator[] = ["in", "not_in", "nace_prefix_in", "nace_prefix_not_in"];
const NUMBER_VALUE: DefOperator[] = ["gt", "gte", "lt", "lte"];
const LIST_CODE_VALUE: DefOperator[] = ["in_list", "not_in_list"];

const scalar = z.union([z.string(), z.number(), z.boolean()]);
const factKey = z.string().regex(/^(company|investment|extra)\.[a-z0-9_]+$/, "Geçersiz alan anahtarı (örn. company.employee_count)");

/** Operatöre göre değer tipini denetler */
function checkValue(op: DefOperator, value: unknown, ctx: z.RefinementCtx) {
  const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["value"], message });
  if (NO_VALUE.includes(op)) {
    if (value !== undefined) issue(`"${op}" operatörü değer almaz`);
    return;
  }
  if (value === undefined) return issue(`"${op}" operatörü için "value" zorunlu`);
  if (ARRAY_VALUE.includes(op)) {
    if (!Array.isArray(value) || value.length === 0 || !value.every((v) => scalar.safeParse(v).success))
      issue(`"${op}" için boş olmayan bir dizi gerekir, örn. ["C", "J.62"]`);
    else if (value.some((v) => typeof v === "string" && !v.trim())) issue(`"${op}" dizisinde boş metin olamaz`);
    else if (op.startsWith("nace_") && !value.every((v) => typeof v === "string" && /^[A-U]([.\d]*\d)?$/i.test(v))) issue(`NACE önekleri bölüm harfiyle başlamalı, örn. "C.25"`);
  } else if (NUMBER_VALUE.includes(op)) {
    if (typeof value !== "number") issue(`"${op}" için sayı gerekir`);
  } else if (op === "between") {
    if (!Array.isArray(value) || value.length !== 2 || value.some((v) => typeof v !== "number") || value[0] > value[1])
      issue(`"between" için [alt, üst] sayı çifti gerekir`);
  } else if (LIST_CODE_VALUE.includes(op)) {
    if (typeof value !== "string") issue(`"${op}" için referans liste kodu (string) gerekir`);
  } else if (!scalar.safeParse(value).success) {
    issue(`"${op}" için tekil değer (sayı, metin veya boolean) gerekir`);
  }
}

// ── Koşul ifadesi (kalem, oran artışı, belge için) ────────────

export const conditionSchema = z
  .object({ fact: factKey, operator: z.enum(OPERATORS), value: z.unknown().optional() })
  .strict()
  .superRefine((c, ctx) => checkValue(c.operator, c.value, ctx));
export type DefCondition = z.infer<typeof conditionSchema>;

export type DefConditionExpr = DefCondition | { all: DefConditionExpr[] } | { any: DefConditionExpr[] };

export const conditionExprSchema: z.ZodType<DefConditionExpr> = z.lazy(() =>
  z.union([
    conditionSchema,
    z.object({ all: z.array(conditionExprSchema).min(1) }).strict(),
    z.object({ any: z.array(conditionExprSchema).min(1) }).strict(),
  ]),
);

// ── Uygunluk ağacı ────────────────────────────────────────────

export const SEVERITIES = ["blocking", "fixable", "scoring"] as const;

const messagesSchema = z
  .object({
    fail: z.string().min(3, "Kullanıcıya gösterilecek 'fail' mesajı zorunlu"),
    unknown: z.string().min(3).optional(),
  })
  .strict();

export const ruleSchema = z
  .object({
    type: z.literal("rule"),
    fact: factKey,
    operator: z.enum(OPERATORS),
    value: z.unknown().optional(),
    severity: z.enum(SEVERITIES).default("blocking"),
    weight: z.number().int().min(1).max(10).default(1),
    label: z.string().min(2),
    /** Puan (scoring) kurallarında mesaj gösterilmez, bu yüzden yalnızca onlarda opsiyoneldir */
    messages: messagesSchema.optional(),
    hint: z.string().optional(),
    /** Bu şartın mevzuattaki dayanağı, örn. "GDP Yönergesi m.5/6" */
    ref: z.string().optional(),
  })
  .strict()
  .superRefine((r, ctx) => {
    checkValue(r.operator, r.value, ctx);
    if (r.severity !== "scoring" && !r.messages)
      ctx.addIssue({ code: "custom", path: ["messages"], message: "Eleyici/tamamlanabilir kurallarda kullanıcıya gösterilecek mesaj zorunlu" });
  });
export type DefRule = z.infer<typeof ruleSchema>;

export type DefGroup = {
  type: "group";
  logic: "all" | "any";
  severity: (typeof SEVERITIES)[number];
  label?: string;
  messages?: { fail: string; unknown?: string };
  ref?: string;
  items: DefNode[];
};
export type DefNode = DefRule | DefGroup;

export const groupSchema: z.ZodType<DefGroup, unknown> = z.lazy(() =>
  z
    .object({
      type: z.literal("group"),
      logic: z.enum(["all", "any"]),
      severity: z.enum(SEVERITIES).default("blocking"),
      label: z.string().optional(),
      messages: messagesSchema.optional(),
      ref: z.string().optional(),
      items: z.array(z.union([ruleSchema, groupSchema])).min(1),
    })
    .strict()
    .superRefine((g, ctx) => {
      if (g.logic === "any" && !g.messages?.fail)
        ctx.addIssue({ code: "custom", path: ["messages"], message: "VEYA (any) gruplarında grup mesajı zorunlu: hiçbir dal sağlanmazsa bu gösterilir" });
      if (g.logic === "all" && g.severity !== "blocking")
        ctx.addIssue({ code: "custom", path: ["severity"], message: "VE (all) grubunun kendi önem derecesi yoktur; severity'yi içindeki kurallara yazın" });
      if (g.logic === "any" && g.severity !== "scoring" && g.items.some((i) => i.type === "rule" && i.severity === "scoring"))
        ctx.addIssue({ code: "custom", path: ["items"], message: "Puan (scoring) kuralı, eleyici ya da tamamlanabilir bir VEYA grubunun içinde olamaz" });
    }),
) as z.ZodType<DefGroup, unknown>;

// ── Destek kalemleri ──────────────────────────────────────────

export const benefitSchema = z
  .object({
    name: z.string().min(2),
    kind: z.enum(["hibe", "geri_odemeli", "faiz_destegi", "vergi", "sgk", "ayni_destek", "diger"]),
    calc: z.enum(["fixed", "rate", "rate_capped", "info_only"]),
    base: factKey.optional(),
    rate: z.number().min(0).max(1).optional(),
    min: z.number().nonnegative().optional(),
    max: z.number().nonnegative().optional(),
    when: conditionExprSchema.optional(),
    modifiers: z
      .array(
        z
          .object({
            label: z.string(),
            when: conditionExprSchema,
            addRate: z.number().min(-1).max(1).optional(),
            addMax: z.number().optional(),
          })
          .strict(),
      )
      .default([]),
    countsInTotal: z.boolean().default(true),
    notes: z.string().optional(),
  })
  .strict()
  .superRefine((b, ctx) => {
    if ((b.calc === "rate" || b.calc === "rate_capped") && (!b.base || b.rate === undefined))
      ctx.addIssue({ code: "custom", message: `"${b.calc}" hesaplamasında "base" ve "rate" zorunlu` });
    if (b.calc === "rate_capped" && b.max === undefined)
      ctx.addIssue({ code: "custom", path: ["max"], message: `"rate_capped" için üst limit ("max") zorunlu` });
    if (b.calc === "fixed" && b.max === undefined)
      ctx.addIssue({ code: "custom", path: ["max"], message: `"fixed" için tutar ("max") zorunlu` });
    if (b.min !== undefined && b.max !== undefined && b.min > b.max)
      ctx.addIssue({ code: "custom", path: ["min"], message: "Alt tutar üst tutardan büyük olamaz" });
  });

// ── Program ───────────────────────────────────────────────────

const isoDate = z.iso.date("Takvimde olan bir tarih girin (YYYY-AA-GG)");

export const programDefinitionSchema = z
  .object({
    $schema: z.string().optional(),
    code: z.string().regex(/^[A-Z0-9-]+$/, "Kod büyük harf, rakam ve tire içermeli"),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(3),
    institution: z.string(),
    summary: z.string().min(10),
    supportTypes: z
      .array(z.enum(["HIBE", "GERI_ODEMELI", "FAIZ_DESTEGI", "VERGI_INDIRIMI", "SGK_DESTEGI", "KDV_ISTISNASI", "GUMRUK_MUAFIYETI", "KREDI", "DIGER"]))
      .min(1),
    status: z.enum(["draft", "active", "archived"]).default("active"),
    officialUrl: z.url().optional(),
    legislationRef: z.string().optional(),
    sources: z
      .array(z.object({ title: z.string(), url: z.url().optional(), accessedAt: isoDate.optional() }).strict())
      .default([]),
    /** Uzman doğrulaması yapıldığında doldurulur; arayüzdeki "Doğrulanmadı" rozetini kaldırır */
    verifiedAt: isoDate.optional(),
    effectiveFrom: isoDate.optional(),
    effectiveTo: isoDate.optional(),
    changeNote: z.string().optional(),
    calls: z
      .array(
        z
          .object({
            title: z.string().optional(),
            opensAt: isoDate.optional(),
            closesAt: isoDate.optional(),
            continuous: z.boolean().default(false),
            note: z.string().optional(),
          })
          .strict()
          .superRefine((c, ctx) => {
            if (!c.continuous && !c.opensAt && !c.closesAt)
              ctx.addIssue({ code: "custom", message: 'Dönemin açılış ya da kapanış tarihini girin veya "continuous": true yazın' });
            if (c.opensAt && c.closesAt && c.closesAt < c.opensAt)
              ctx.addIssue({ code: "custom", path: ["closesAt"], message: "Kapanış tarihi açılıştan önce olamaz" });
          }),
      )
      .default([]),
    eligibility: groupSchema,
    benefits: z.array(benefitSchema).default([]),
    documents: z
      .array(
        z
          .object({
            code: z.string(),
            mandatory: z.boolean().default(true),
            stage: z.enum(["basvuru", "odeme"]).default("basvuru"),
            when: conditionExprSchema.optional(),
          })
          .strict(),
      )
      .default([]),
  })
  .strict()
  .superRefine((p, ctx) => {
    if (p.eligibility.logic !== "all")
      ctx.addIssue({ code: "custom", path: ["eligibility", "logic"], message: "Kök grup 'all' olmalı" });
    if (p.effectiveFrom && p.effectiveTo && p.effectiveTo < p.effectiveFrom)
      ctx.addIssue({ code: "custom", path: ["effectiveTo"], message: "Yürürlük bitişi başlangıcından önce olamaz" });
    const codes = p.documents.map((d) => d.code);
    const dup = codes.find((c, i) => codes.indexOf(c) !== i);
    if (dup) ctx.addIssue({ code: "custom", path: ["documents"], message: `Belge iki kez eklenmiş: ${dup}` });
  });

export type ProgramDefinition = z.infer<typeof programDefinitionSchema>;

/** Zod hatalarını "eligibility.items.2.value: mesaj" biçiminde okunur satırlara çevirir */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.join(".") || "(kök)"}: ${i.message}`);
}
