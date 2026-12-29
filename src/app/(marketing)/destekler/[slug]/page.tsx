import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { connection } from "next/server";
import { getProgramDetailForApi, type RequirementNode } from "@/modules/programs/api";
import { ProgramDetailView, type ConditionView } from "@/modules/programs/components/ProgramDetailView";
import { similarPrograms } from "@/modules/programs/public";
import { listPublicPrograms } from "@/modules/programs/queries";
import { labelSaysItAll } from "@/modules/programs/describe";
import { PageSkeleton } from "@/shared/ui";

/** Başlık bilgisi ve sayfa aynı istekte tek sorguyu paylaşır */
const load = cache(async (slug: string) => getProgramDetailForApi(slug, new Date()));

export async function generateMetadata({ params }: PageProps<"/destekler/[slug]">): Promise<Metadata> {
  await connection();
  const p = await load((await params).slug);
  return p ? { title: p.name, description: p.summary, alternates: { canonical: `/destekler/${p.slug}` } } : { title: "Destek bulunamadı" };
}

const toView = (n: RequirementNode): ConditionView =>
  n.type === "rule"
    ? { type: "rule", label: n.label, severity: n.severity, detail: labelSaysItAll(n.operator) ? null : n.description }
    : { type: "group", label: n.label, any: n.logic === "ANY", severity: n.severity, children: n.children.map(toView) };

async function ProgramDetail({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const now = new Date();
  const [p, all] = await Promise.all([load((await params).slug), listPublicPrograms(now)]);
  if (!p) notFound();
  return (
    <ProgramDetailView
      similar={similarPrograms({ code: p.code, institution: p.institution.name, supportTypes: p.supportTypes }, all, now.getTime())}
      p={{
        code: p.code,
        slug: p.slug,
        name: p.name,
        summary: p.summary,
        institution: p.institution.name,
        supportTypes: p.supportTypes,
        verified: p.verified,
        calls: p.calls.map(({ continuous, ...c }) => ({ ...c, isContinuous: continuous })),
        benefits: p.benefits.map((b) => ({ name: b.name, rate: b.rate, min: b.minAmount, max: b.maxAmount, notes: b.notes, conditional: b.conditional })),
        conditions: p.requirements?.type === "group" ? p.requirements.children.map(toView) : [],
        documents: p.documents,
        // Kaynak satırı: "Başlık — https://… (erişim YYYY-AA-GG)"
        sources: p.sources.map((line) => {
          const m = /^(.*?)(?: — (https?:\/\/\S+))?(?: \(erişim (\d{4}-\d{2}-\d{2})\))?$/.exec(line);
          return { title: m?.[1] ?? line, url: m?.[2] ?? null, accessedAt: m?.[3] ?? null };
        }),
        legislationRef: p.legislationRef,
        officialUrl: p.officialUrl,
      }}
    />
  );
}

export default function ProgramPage({ params }: PageProps<"/destekler/[slug]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProgramDetail params={params} />
    </Suspense>
  );
}
