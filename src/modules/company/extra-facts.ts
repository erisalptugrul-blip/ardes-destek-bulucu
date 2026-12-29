// Programa özel ek profil alanları — tamamen fact_definitions tablosundan gelir.
// Yeni bir şart için facts.json'a "extra." önekli alan eklemek yeterli; form ve kayıt otomatik çalışır.

import "server-only";
import { db } from "@/shared/lib/db";

export type ExtraField = {
  key: string; // "extra.founder_share_pct"
  name: string; // "founder_share_pct" (company.extra_facts içindeki anahtar)
  label: string;
  dataType: string;
  unit: string | null;
  description: string | null;
  enumValues: string[] | null;
};

export async function listExtraFields(): Promise<ExtraField[]> {
  const defs = await db.factDefinition.findMany({
    where: { showInForm: true, key: { startsWith: "extra." } },
    orderBy: [{ formOrder: "asc" }, { label: "asc" }],
  });
  return defs.map((d) => ({
    key: d.key,
    name: d.key.slice("extra.".length),
    label: d.label,
    dataType: d.dataType,
    unit: d.unit,
    description: d.description,
    enumValues: (d.enumValues as string[] | null) ?? null,
  }));
}

/** Form verisinden ek alanları tipine göre ayrıştırır. Boş alan → null (bilinmiyor). */
export async function parseExtraFacts(formData: FormData) {
  const fields = await listExtraFields();
  const values: Record<string, string | number | boolean | null> = {};
  const errors: Record<string, string[]> = {};

  for (const f of fields) {
    const raw = formData.get(f.key);
    const s = typeof raw === "string" ? raw.trim() : "";
    if (s === "") {
      values[f.name] = null;
      continue;
    }
    switch (f.dataType) {
      case "BOOLEAN":
        values[f.name] = s === "true" ? true : s === "false" ? false : null;
        break;
      case "NUMBER":
      case "MONEY": {
        const n = Number(s.replace(/\./g, "").replace(",", "."));
        if (!Number.isFinite(n) || n < 0) errors[f.key] = [`${f.label} geçerli bir sayı olmalı`];
        else if (f.unit === "%" && n > 100) errors[f.key] = [`${f.label} 0-100 arasında olmalı`];
        else values[f.name] = n;
        break;
      }
      case "ENUM":
        if (f.enumValues && !f.enumValues.includes(s)) errors[f.key] = [`${f.label} için geçersiz seçim`];
        else values[f.name] = s;
        break;
      default:
        values[f.name] = s.slice(0, 200);
    }
  }
  return { values, errors };
}
