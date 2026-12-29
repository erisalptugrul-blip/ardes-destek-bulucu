"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertCompanyAccess } from "@/modules/auth/current";
import { runMatching } from "./service";

export async function runMatchingAction(companyId: string) {
  await assertCompanyAccess(companyId);
  const runId = await runMatching(companyId);
  revalidatePath(`/firmalar/${companyId}`);
  redirect(`/firmalar/${companyId}/eslesmeler/${runId}`);
}
