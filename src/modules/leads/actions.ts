"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/modules/admin/guard";
import { db } from "@/shared/lib/db";

const id = z.uuid();

export async function updateLeadAction(leadId: string, formData: FormData) {
  await requireAdmin();
  const data = z
    .object({ status: z.enum(["NEW", "CONTACTED", "WON", "CLOSED"]), adminNote: z.string().trim().max(2000).transform((v) => v || null) })
    .parse({ status: formData.get("status"), adminNote: formData.get("adminNote") ?? "" });
  await db.lead.updateMany({ where: { id: id.parse(leadId) }, data });
  revalidatePath("/admin/basvurular");
}

/** Kişi verisinin silinmesini isterse (KVKK m.11) */
export async function deleteLeadAction(leadId: string) {
  await requireAdmin();
  await db.lead.deleteMany({ where: { id: id.parse(leadId) } });
  revalidatePath("/admin/basvurular");
}
