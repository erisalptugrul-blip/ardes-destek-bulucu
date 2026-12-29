import "server-only";
import { callStatus } from "@/modules/eligibility";
import { exportProgramDefinition } from "@/modules/programs/definition/importer";
import { db } from "@/shared/lib/db";
import { isEffective } from "@/modules/programs/effective";
import { requireAdmin } from "./guard";
import { trDay } from "@/shared/utils/dates";

export async function listProgramsForAdmin(now: Date) {
  await requireAdmin();
  const programs = await db.supportProgram.findMany({
    orderBy: [{ status: "asc" }, { name: "asc" }],
    include: {
      institution: { select: { name: true, code: true } },
      calls: true,
      ruleSets: { orderBy: { version: "desc" }, select: { version: true, status: true, publishedAt: true, effectiveFrom: true, effectiveTo: true } },
    },
  });
  return programs.map((p) => {
    const published = p.ruleSets.find((r) => isEffective(r, now));
    // Gelecekteki en yakın son başvuru tarihi; yoksa en son kapanan
    const deadlines = p.calls.map((c) => c.closesAt).filter((d): d is Date => d !== null).sort((a, b) => a.getTime() - b.getTime());
    const nextDeadline = deadlines.find((d) => d >= now) ?? deadlines.at(-1) ?? null;
    return {
      id: p.id,
      code: p.code,
      name: p.name,
      slug: p.slug,
      institution: p.institution.name,
      status: p.status,
      callStatus: callStatus(p.calls, now),
      nextDeadline,
      deadlinePassed: nextDeadline ? nextDeadline < now : false,
      version: published?.version ?? null,
      versionCount: p.ruleSets.length,
      publishedAt: published?.publishedAt ?? null,
      verified: p.lastVerifiedAt !== null,
      updatedAt: p.updatedAt,
    };
  });
}

export async function getProgramForAdmin(id: string, now: Date) {
  await requireAdmin();
  const p = await db.supportProgram.findUnique({
    where: { id },
    include: {
      institution: { select: { name: true } },
      calls: { orderBy: [{ opensAt: "asc" }, { closesAt: "asc" }] },
      ruleSets: {
        orderBy: { version: "desc" },
        select: { id: true, version: true, status: true, publishedAt: true, effectiveFrom: true, effectiveTo: true, changeNote: true, sourceHash: true },
      },
    },
  });
  if (!p) return null;
  const [definition, history] = await Promise.all([
    exportProgramDefinition(db, id),
    db.auditLog.findMany({ where: { entity: "support_program", entityId: id }, orderBy: { at: "desc" }, take: 15 }),
  ]);
  return { program: p, callStatus: callStatus(p.calls, now), definition, history };
}

/** Yeni program için başlangıç şablonu — geçerli bir tanımdır, doğrudan doğrulanabilir */
export function newProgramTemplate(): string {
  return JSON.stringify(
    {
      $schema: "../program-definition.schema.json",
      code: "KURUM-PROGRAM",
      slug: "kurum-program-adi",
      name: "Program adı",
      institution: "KOSGEB",
      summary: "Programın bir iki cümlelik özeti.",
      supportTypes: ["HIBE"],
      status: "draft",
      officialUrl: "https://www.kosgeb.gov.tr",
      legislationRef: "İlgili mevzuat",
      sources: [{ title: "Kaynak adı (mevzuat / çağrı duyurusu)", url: "https://www.kosgeb.gov.tr", accessedAt: trDay(new Date()) }],
      calls: [{ title: "2027 çağrısı", opensAt: "2027-01-01", closesAt: "2027-03-31" }],
      eligibility: {
        type: "group",
        logic: "all",
        items: [
          {
            type: "rule",
            fact: "company.is_sme",
            operator: "is_true",
            severity: "blocking",
            label: "KOBİ statüsü",
            messages: { fail: "İşletme KOBİ tanımı dışında.", unknown: "KOBİ statüsü belirlenemedi." },
            ref: "Madde x",
          },
        ],
      },
      benefits: [{ name: "Hibe desteği", kind: "hibe", calc: "rate_capped", base: "investment.amount", rate: 0.5, max: 1000000 }],
      documents: [{ code: "VERGI_LEVHASI" }],
    },
    null,
    2,
  );
}
