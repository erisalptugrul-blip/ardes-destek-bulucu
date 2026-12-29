import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { STATUS_META } from "@/modules/matching/components/labels";
import { ResultCard, RunSummary } from "@/modules/matching/components/ResultCard";
import { getMatchRun } from "@/modules/matching/queries";
import { PageHeader, PageSkeleton } from "@/shared/ui";
import { formatDateTime } from "@/shared/utils/format";

const SECTIONS = [
  { status: "ELIGIBLE", description: "Girilen bilgilere göre tüm şartlar sağlanıyor." },
  { status: "PARTIAL", description: "Eleyici bir engel yok; eksik bilgi veya tamamlanabilir şartlar var." },
  { status: "INELIGIBLE", description: "En az bir eleyici şart sağlanmıyor." },
] as const;

async function Results({ params }: { params: Promise<{ companyId: string; runId: string }> }) {
  const { companyId, runId } = await params;
  const run = await getMatchRun(companyId, runId);
  if (!run) notFound();

  const bestMax = run.results
    .filter((r) => r.status !== "INELIGIBLE")
    .reduce<number | null>((m, r) => (r.estimatedMax != null && (m == null || r.estimatedMax > m) ? r.estimatedMax : m), null);

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`/firmalar/${run.companyId}`} className="hover:underline">
            ← {run.company.legalName}
          </Link>
        }
        title="Eşleştirme sonuçları"
        description={`${formatDateTime(run.createdAt)} tarihinde, o anki profil bilgileriyle hesaplandı. Profili güncellerseniz eşleştirmeyi yeniden çalıştırın.`}
      />

      <RunSummary eligible={run.eligibleCount} partial={run.partialCount} ineligible={run.ineligibleCount} bestMax={bestMax} />

      <p className="mt-4 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-900 ring-1 ring-sky-200">
        Bu sonuçlar bir <strong>ön değerlendirmedir</strong>. Başvuru öncesinde programın güncel mevzuatını ve çağrı
        duyurusunu kontrol edin; nihai uygunluk kararını ilgili kurum verir.
      </p>

      <div className="mt-10 space-y-12">
        {SECTIONS.map(({ status, description }) => {
          const items = run.results.filter((r) => r.status === status);
          if (items.length === 0) return null;
          return (
            <section key={status} aria-labelledby={`s-${status}`}>
              <h2 id={`s-${status}`} className="text-lg font-semibold text-slate-900">
                {STATUS_META[status].label} <span className="text-slate-400">({items.length})</span>
              </h2>
              <p className="mb-4 text-sm text-slate-600">{description}</p>
              <div className="space-y-4">
                {items.map((r) => (
                  <ResultCard key={r.id} r={r} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function MatchRunPage({ params }: PageProps<"/firmalar/[companyId]/eslesmeler/[runId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Results params={params} />
    </Suspense>
  );
}
