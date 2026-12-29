import "server-only";
import { db } from "@/shared/lib/db";
import { effectiveRuleSet } from "./effective";
import { topAmount, type PublicCall, type PublicProgram } from "./public";

/** Şart metinlerinde kod yerine ad göstermek için: liste ve il adları */
export async function getDisplayNames() {
  const select = { code: true, name: true } as const;
  const [lists, provinces, naces] = await Promise.all([db.referenceList.findMany({ select }), db.province.findMany({ select }), db.naceCode.findMany({ select: { code: true, title: true } })]);
  const toMap = (rows: { code: string; name: string }[]) => Object.fromEntries(rows.map((r) => [r.code, r.name]));
  return { lists: toMap(lists), provinces: toMap(provinces), naces: Object.fromEntries(naces.map((n) => [n.code, n.title])) };
}

export const toPublicCall = (c: { title: string | null; opensAt: Date | null; closesAt: Date | null; isContinuous: boolean; note: string | null }): PublicCall => ({
  title: c.title,
  opensAt: c.opensAt?.toISOString() ?? null,
  closesAt: c.closesAt?.toISOString() ?? null,
  isContinuous: c.isContinuous,
  note: c.note,
});

/** Herkese açık sayfalar için sade liste */
export async function listPublicPrograms(now: Date): Promise<PublicProgram[]> {
  const programs = await db.supportProgram.findMany({
    where: { status: "ACTIVE", ruleSets: { some: effectiveRuleSet(now) } },
    include: { institution: true, calls: true, ruleSets: { where: effectiveRuleSet(now), take: 1, select: { rules: { select: { factKey: true, value: true, operator: true, group: { select: { parentGroupId: true } } } }, benefitComponents: { select: { maxAmount: true } } } } },
  });
  const tr = (a: string, b: string) => a.localeCompare(b, "tr"); // veritabanı sıralaması kuruluma göre değişir
  programs.sort((a, b) => tr(a.institution.name, b.institution.name) || tr(a.name, b.name));
  return programs.map((p) => ({
    code: p.code,
    slug: p.slug,
    name: p.name,
    summary: p.summary ?? "",
    institution: p.institution.name,
    supportTypes: p.supportTypes,
    calls: p.calls.map(toPublicCall),
    facts: [...new Set(p.ruleSets[0]?.rules.map((r) => r.factKey) ?? [])],
    max: topAmount((p.ruleSets[0]?.benefitComponents ?? []).map((b) => ({ max: b.maxAmount?.toNumber() }))),
    provinces: (p.ruleSets[0]?.rules.find((r) => r.factKey === "company.province" && r.operator === "IN" && r.group.parentGroupId === null)?.value as string[] | undefined) ?? null,
  }));
}
