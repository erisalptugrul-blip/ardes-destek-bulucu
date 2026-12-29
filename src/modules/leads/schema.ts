import { z } from "zod";
import { companyProfileInputSchema } from "@/modules/matching/schemas";

/** "0554 187 11 75", "+90 (554) 187 11 75" → "+905541871175"; Türkiye numarası değilse null */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "").replace(/^00/, "").replace(/^90(?=\d{10}$)/, "").replace(/^0/, "");
  return /^[2-5]\d{9}$/.test(d) ? `+90${d}` : null;
}

const optional = (max: number) => z.string().trim().max(max, `En fazla ${max} karakter`).optional().transform((v) => v || null);

export const contactSchema = z.object({
  contactName: z.string().trim().min(2, "Adınızı ve soyadınızı yazın").max(100, "En fazla 100 karakter"),
  phone: z.string().transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p) ctx.addIssue({ code: "custom", message: "Telefonu 05xx xxx xx xx biçiminde yazın" });
    return p ?? "";
  }),
  email: z.union([z.literal(""), z.email("E-posta adresini kontrol edin").max(200)]).optional().transform((v) => v || null),
  companyName: optional(200),
  message: optional(1000),
  consent: z.literal(true, "Sizi arayabilmemiz için bu onay gerekir"),
});
export type ContactInput = z.input<typeof contactSchema>;

export const leadRequestSchema = contactSchema.extend({
  company: companyProfileInputSchema,
  /** Görünmez alan: insanlar boş bırakır, otomatik form dolduranlar doldurur */
  website: z.string().max(200).optional(),
});
