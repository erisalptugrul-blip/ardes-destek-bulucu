import "server-only";
import { requireAdmin } from "@/modules/admin/guard";
import { db } from "@/shared/lib/db";

/**
 * FAZ 1: Üyelik sistemi yok. Firma kayıtlarını yalnızca yönetici görür; ilk organizasyon "aktif" kabul edilir.
 * FAZ 2: Supabase Auth oturumundan kullanıcı + üyelik okunacak; bu fonksiyonun imzası aynı kalır,
 * böylece çağıran kod değişmez.
 */
export async function getCurrentOrganization() {
  await requireAdmin();
  const org = await db.organization.findFirst({ orderBy: { createdAt: "asc" } });
  if (!org) throw new Error("Organizasyon bulunamadı. Önce `npm run db:seed` çalıştırın.");
  return org;
}

/** Şirketin aktif organizasyona ait olduğunu doğrular (her server action'da çağrılmalı). */
export async function assertCompanyAccess(companyId: string) {
  const org = await getCurrentOrganization();
  const company = await db.company.findFirst({ where: { id: companyId, organizationId: org.id } });
  if (!company) throw new Error("Bu şirkete erişim yetkiniz yok.");
  return company;
}
