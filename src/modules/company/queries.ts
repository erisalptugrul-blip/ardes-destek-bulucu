import "server-only";
import { getCurrentOrganization } from "@/modules/auth/current";
import { db } from "@/shared/lib/db";
import { listExtraFields } from "./extra-facts";

/** Veritabanının sıralaması kuruluma göre değişir (Ç, İ, Ş sona düşebilir); Türkçe sıra burada garanti edilir. */
const byTurkishName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "tr");

export async function listCompanies() {
  const org = await getCurrentOrganization();
  return db.company.findMany({
    where: { organizationId: org.id },
    orderBy: { updatedAt: "desc" },
    include: {
      province: true,
      matchRuns: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
}

export async function getCompany(companyId: string) {
  const org = await getCurrentOrganization();
  return db.company.findFirst({
    where: { id: companyId, organizationId: org.id },
    include: {
      province: true,
      primaryNace: true,
      documents: true,
      matchRuns: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });
}

/** Form seçenekleri: iller + NACE kodları + tüm belgeler */
export async function getFormOptions() {
  const [provinces, naces, extraFields] = await Promise.all([
    db.province.findMany(),
    db.naceCode.findMany({ orderBy: { code: "asc" } }),
    listExtraFields(),
  ]);
  const sections = naces.filter((n) => n.level === 1);
  return {
    provinces: provinces.map((p) => ({ code: p.code, name: p.name })).sort(byTurkishName),
    naceGroups: sections.map((s) => ({
      section: s.code,
      title: s.title,
      codes: naces.filter((n) => n.level > 1 && n.section === s.code).map((n) => ({ code: n.code, title: n.title, keywords: n.keywords })),
    })),
    extraFields,
  };
}

export async function listAllDocuments() {
  return (await db.document.findMany()).sort(byTurkishName);
}
