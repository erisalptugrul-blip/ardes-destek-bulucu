"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertCompanyAccess, getCurrentOrganization } from "@/modules/auth/current";
import { db } from "@/shared/lib/db";
import { parseExtraFacts } from "./extra-facts";
import { companySchema, type CompanyFormState } from "./schema";

function parse(formData: FormData) {
  const raw = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => !k.startsWith("$ACTION") && typeof v === "string"),
  ) as Record<string, string>;
  return { raw, result: companySchema.safeParse(raw) };
}

function isUniqueViolation(e: unknown) {
  return typeof e === "object" && e !== null && "code" in e && (e as { code: string }).code === "P2002";
}

export async function createCompany(_prev: CompanyFormState, formData: FormData): Promise<CompanyFormState> {
  const org = await getCurrentOrganization();
  const { raw, result } = parse(formData);
  const extra = await parseExtraFacts(formData);
  const errors = { ...(result.success ? {} : z.flattenError(result.error).fieldErrors), ...extra.errors };
  if (!result.success || Object.keys(extra.errors).length) return { errors, values: raw };

  let id: string;
  try {
    const company = await db.company.create({ data: { ...result.data, extraFacts: extra.values, organizationId: org.id } });
    id = company.id;
  } catch (e) {
    if (isUniqueViolation(e)) return { errors: { taxNumber: ["Bu vergi numarasıyla kayıtlı bir firma zaten var"] }, values: raw };
    throw e;
  }
  revalidatePath("/firmalar");
  redirect(`/firmalar/${id}`);
}

export async function updateCompany(companyId: string, _prev: CompanyFormState, formData: FormData): Promise<CompanyFormState> {
  const company = await assertCompanyAccess(companyId);
  const { raw, result } = parse(formData);
  const extra = await parseExtraFacts(formData);
  const errors = { ...(result.success ? {} : z.flattenError(result.error).fieldErrors), ...extra.errors };
  if (!result.success || Object.keys(extra.errors).length) return { errors, values: raw };

  // Formda gösterilmeyen (örn. sonradan gizlenen) ek alanlar korunur.
  const extraFacts = { ...((company.extraFacts as Record<string, unknown>) ?? {}), ...extra.values };
  try {
    await db.company.update({ where: { id: companyId }, data: { ...result.data, extraFacts: extraFacts as never } });
  } catch (e) {
    if (isUniqueViolation(e)) return { errors: { taxNumber: ["Bu vergi numarasıyla kayıtlı bir firma zaten var"] }, values: raw };
    throw e;
  }
  revalidatePath(`/firmalar/${companyId}`);
  redirect(`/firmalar/${companyId}`);
}

const DOC_STATUSES = ["VAR", "YOK", "SURESI_DOLMUS"] as const;

/** Belgelerim: doc:<documentId> = VAR | YOK | SURESI_DOLMUS, until:<documentId> = geçerlilik bitişi (YYYY-AA-GG, isteğe bağlı) */
export async function saveCompanyDocuments(companyId: string, formData: FormData) {
  await assertCompanyAccess(companyId);
  const entries = [...formData.entries()]
    .filter(([k]) => k.startsWith("doc:"))
    .map(([k, v]) => {
      const until = z.iso.date().safeParse(formData.get(`until:${k.slice(4)}`));
      return { documentId: k.slice(4), status: String(v), validUntil: v === "VAR" && until.success ? new Date(`${until.data}T00:00:00Z`) : null };
    })
    .filter((e): e is { documentId: string; status: (typeof DOC_STATUSES)[number]; validUntil: Date | null } =>
      (DOC_STATUSES as readonly string[]).includes(e.status),
    );

  await db.$transaction(
    entries.map((e) =>
      db.companyDocument.upsert({
        where: { companyId_documentId: { companyId, documentId: e.documentId } },
        create: { companyId, documentId: e.documentId, status: e.status, validUntil: e.validUntil },
        update: { status: e.status, validUntil: e.validUntil },
      }),
    ),
  );
  revalidatePath(`/firmalar/${companyId}`);
}
