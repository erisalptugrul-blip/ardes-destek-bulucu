import "server-only";
import { getCurrentOrganization } from "@/modules/auth/current";
import type { BenefitEstimate, CheckOutcome, DocumentCheck } from "@/modules/eligibility";
import { db } from "@/shared/lib/db";

export async function getMatchRun(companyId: string, runId: string) {
  const org = await getCurrentOrganization();
  const run = await db.matchRun.findFirst({
    where: { id: runId, companyId, company: { organizationId: org.id } },
    include: {
      company: true,
      results: {
        include: { program: { include: { institution: true } }, ruleSet: { select: { version: true } } },
      },
    },
  });
  if (!run) return null;

  const STATUS_RANK = { ELIGIBLE: 0, PARTIAL: 1, INELIGIBLE: 2 } as const;
  const results = run.results
    .map((r) => ({
      id: r.id,
      status: r.status,
      score: r.score,
      callStatus: r.callStatus,
      estimatedMin: r.estimatedMin?.toNumber() ?? null,
      estimatedMax: r.estimatedMax?.toNumber() ?? null,
      checks: r.conditionOutcomes as unknown as CheckOutcome[],
      benefit: r.benefitBreakdown as unknown as BenefitEstimate,
      documents: r.documentChecklist as unknown as DocumentCheck[],
      ruleSetVersion: r.ruleSet.version,
      program: {
        code: r.program.code,
        name: r.program.name,
        slug: r.program.slug,
        summary: r.program.summary,
        officialUrl: r.program.officialUrl,
        lastVerifiedAt: r.program.lastVerifiedAt,
        institution: r.program.institution.name,
      },
    }))
    .sort(
      (a, b) =>
        STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
        b.score - a.score ||
        (b.estimatedMax ?? 0) - (a.estimatedMax ?? 0),
    );

  return { ...run, results };
}

export type MatchRunView = NonNullable<Awaited<ReturnType<typeof getMatchRun>>>;
export type MatchResultView = MatchRunView["results"][number];
