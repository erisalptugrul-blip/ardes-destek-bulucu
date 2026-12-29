import "server-only";
import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/modules/admin/guard";
import { matchCompanyProfile } from "@/modules/matching/api";
import { db } from "@/shared/lib/db";
import { CONSENT_VERSION, RETENTION_DAYS } from "./config";
import type { leadRequestSchema } from "./schema";

export interface LeadProgram {
  code: string;
  slug: string;
  name: string;
  max: number | null;
}

/** Saklama süresi dolan başvuruları siler (yeni başvuruda ve panel açılışında çalışır) */
const purgeExpired = (now: Date) => db.lead.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - RETENTION_DAYS * 86_400_000) } } });

export async function createLead(input: z.output<typeof leadRequestSchema>, now: Date) {
  // Uygun destekler istemciden alınmaz, aynı bilgilerle burada yeniden hesaplanır
  const { results } = await matchCompanyProfile({ company: input.company, sortBy: "status", includeNotEligible: false }, now);
  const programs: LeadProgram[] = results
    .filter((r) => r.status === "ELIGIBLE")
    .map((r) => ({ code: r.program.code, slug: r.program.slug, name: r.program.name, max: r.estimatedSupport.max }));
  await purgeExpired(now);
  await db.lead.create({
    data: {
      contactName: input.contactName,
      phone: input.phone,
      email: input.email,
      companyName: input.companyName,
      message: input.message,
      profile: input.company as unknown as Prisma.InputJsonValue,
      programs: programs as unknown as Prisma.InputJsonValue,
      consentAt: now,
      consentVersion: CONSENT_VERSION,
    },
  });
  return programs.length;
}

export async function listLeads(now: Date) {
  await requireAdmin();
  await purgeExpired(now);
  const [leads, provinces, naces] = await Promise.all([
    db.lead.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    db.province.findMany(),
    db.naceCode.findMany({ select: { code: true, title: true } }),
  ]);
  const province = new Map(provinces.map((p) => [p.code, p.name]));
  const nace = new Map(naces.map((n) => [n.code, n.title]));
  return leads.map((l) => {
    const c = l.profile as Record<string, string | number | null>;
    return {
      ...l,
      programs: l.programs as unknown as LeadProgram[],
      company: {
        legalForm: c.legalForm as string | null,
        province: c.provinceCode ? (province.get(String(c.provinceCode)) ?? null) : null,
        activity: c.primaryNaceCode ? (nace.get(String(c.primaryNaceCode)) ?? String(c.primaryNaceCode)) : null,
        foundedAt: c.foundedAt as string | null,
        employees: c.employeeCount as number | null,
        revenue: c.annualRevenue as number | null,
        investment: c.plannedInvestmentAmount as number | null,
      },
    };
  });
}
export type LeadView = Awaited<ReturnType<typeof listLeads>>[number];

export const countNewLeads = () => db.lead.count({ where: { status: "NEW" } });
