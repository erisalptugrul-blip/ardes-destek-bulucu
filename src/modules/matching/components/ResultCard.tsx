import Link from "next/link";
import { ConsultancyBox } from "@/modules/consultancy/ConsultancyBox";
import { Card, cn } from "@/shared/ui";
import { formatRange, formatTL } from "@/shared/utils/format";
import type { MatchResultView } from "../queries";
import { CallBadge, OutcomeIcon, SEVERITY_LABEL, STATUS_META, StatusBadge, VerifiedBadge } from "./labels";

const BAR = { ELIGIBLE: "bg-emerald-500", PARTIAL: "bg-amber-500", INELIGIBLE: "bg-rose-400" };
const STAGE = { BASVURU: "Başvuru", ODEME: "Ödeme" };

export function ResultCard({ r }: { r: MatchResultView }) {
  const gating = r.checks.filter((c) => c.severity !== "SCORING");
  const issues = gating.filter((c) => c.outcome !== "PASS");
  const missingDocs = r.documents.filter((d) => d.status !== "VAR" && d.isMandatory);

  return (
    <Card className="overflow-hidden">
      <div className={cn("h-1", BAR[r.status])} aria-hidden />
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{r.program.institution}</p>
            <h3 className="mt-1 text-lg font-semibold text-slate-900">
              <Link href={`/destekler/${r.program.slug}`} className="hover:underline">
                {r.program.name}
              </Link>
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge status={r.status} />
            <CallBadge status={r.callStatus} />
            <VerifiedBadge lastVerifiedAt={r.program.lastVerifiedAt} />
          </div>
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">{r.status === "INELIGIBLE" ? "Uygun olunsaydı tahmini destek" : "Tahmini destek"}</dt>
            <dd className={cn("mt-0.5 font-semibold", r.status === "INELIGIBLE" ? "text-slate-400 line-through decoration-slate-300" : "text-slate-900")}>
              {r.benefit.lines.every((l) => !l.countsInTotal) ? "Vergi/SGK avantajı" : formatRange(r.estimatedMin, r.estimatedMax)}
            </dd>
            {!r.benefit.complete && r.benefit.lines.some((l) => l.countsInTotal) && <dd className="text-xs text-amber-700">Bazı kalemler eksik bilgi nedeniyle hesaplanamadı</dd>}
          </div>
          <div>
            <dt className="text-xs text-slate-500">Uygunluk skoru</dt>
            <dd className="mt-1.5 flex items-center gap-2">
              <span className="h-2 w-full max-w-32 overflow-hidden rounded-full bg-slate-100">
                <span className={cn("block h-full rounded-full", BAR[r.status])} style={{ width: `${r.score}%` }} />
              </span>
              <span className="text-sm font-semibold tabular-nums text-slate-900">{r.score}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Eksik zorunlu belge</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{missingDocs.length === 0 ? "Yok" : `${missingDocs.length} belge`}</dd>
          </div>
        </dl>

        {issues.length > 0 && (
          <ul className="mt-5 space-y-2 rounded-lg bg-slate-50 p-4">
            {issues.map((c) => (
              <li key={c.id} className="flex gap-2.5 text-sm">
                <OutcomeIcon outcome={c.outcome} />
                <div>
                  <span className="text-slate-800">{c.message}</span>
                  {c.severity === "FIXABLE" && <span className="ml-1.5 text-xs text-slate-500">(tamamlanabilir)</span>}
                  {c.fixHint && <p className="mt-0.5 text-xs text-slate-600">→ {c.fixHint}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}

        <details className="group mt-5 border-t border-slate-100 pt-4">
          <summary className="cursor-pointer list-none text-sm font-medium text-slate-700 hover:text-slate-900">
            <span className="group-open:hidden">Ayrıntıları göster ▾</span>
            <span className="hidden group-open:inline">Ayrıntıları gizle ▴</span>
          </summary>

          <div className="mt-4 grid gap-6 lg:grid-cols-3">
            <section>
              <h4 className="text-sm font-semibold text-slate-900">Koşullar</h4>
              <ul className="mt-2 space-y-1.5">
                {r.checks.map((c) => (
                  <li key={c.id} className="flex items-start gap-2 text-sm">
                    <OutcomeIcon outcome={c.outcome} />
                    <span className="text-slate-700">
                      {c.label}
                      <span className="ml-1 text-xs text-slate-400">· {SEVERITY_LABEL[c.severity]}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h4 className="text-sm font-semibold text-slate-900">Destek kalemleri</h4>
              <ul className="mt-2 space-y-3">
                {r.benefit.lines.map((l) => (
                  <li key={l.id} className="text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-700">{l.name}</span>
                      <span className="shrink-0 font-medium tabular-nums text-slate-900">
                        {l.min == null && l.max == null ? "—" : formatRange(l.min, l.max)}
                      </span>
                    </div>
                    {l.appliedModifiers.map((m) => (
                      <p key={m} className="text-xs text-emerald-700">+ {m}</p>
                    ))}
                    {l.possibleModifiers.map((m) => (
                      <p key={m} className="text-xs text-amber-700">? {m} (bilgi girilirse)</p>
                    ))}
                    {l.conditional && <p className="text-xs text-amber-700">Uygulanıp uygulanmayacağı eksik bilgiye bağlı</p>}
                    {l.note && <p className="text-xs text-slate-500">{l.note}</p>}
                  </li>
                ))}
              </ul>
              {r.benefit.totalMax != null && (
                <p className="mt-3 border-t border-slate-100 pt-2 text-sm">
                  Toplam: <strong>{formatRange(r.benefit.totalMin, r.benefit.totalMax)}</strong>
                </p>
              )}
            </section>

            <section>
              <h4 className="text-sm font-semibold text-slate-900">Belge kontrol listesi</h4>
              <ul className="mt-2 space-y-1.5">
                {r.documents.map((d) => (
                  <li key={d.documentId} className="flex items-start gap-2 text-sm">
                    <OutcomeIcon outcome={d.status === "VAR" ? "PASS" : d.conditional ? "UNKNOWN" : "FAIL"} />
                    <span className="text-slate-700">
                      {d.name}
                      <span className="ml-1 text-xs text-slate-400">
                        · {STAGE[d.stage]}
                        {!d.isMandatory && " · opsiyonel"}
                        {d.conditional && " · duruma bağlı"}
                        {d.status === "SURESI_DOLMUS" && " · süresi dolmuş"}
                      </span>
                      {d.whereToGet && d.status !== "VAR" && <span className="block text-xs text-slate-500">{d.whereToGet}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="mt-6">
            <ConsultancyBox programCode={r.program.code} eligible={r.status === "ELIGIBLE"} />
          </div>

          <p className="mt-5 text-xs text-slate-400">
            Kural seti v{r.ruleSetVersion} · {STATUS_META[r.status].label}
            {r.program.officialUrl && (
              <>
                {" · "}
                <a href={r.program.officialUrl} target="_blank" rel="noreferrer" className="underline hover:text-slate-600">
                  Resmî sayfa
                </a>
              </>
            )}
          </p>
        </details>
      </div>
    </Card>
  );
}

export function RunSummary({ eligible, partial, ineligible, bestMax }: { eligible: number; partial: number; ineligible: number; bestMax: number | null }) {
  const stat = (label: string, value: string | number, cls: string) => (
    <Card className="p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", cls)}>{value}</p>
    </Card>
  );
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {stat("Uygun", eligible, "text-emerald-700")}
      {stat("Kısmen uygun", partial, "text-amber-700")}
      {stat("Uygun değil", ineligible, "text-rose-700")}
      {stat("En yüksek tahmini destek", formatTL(bestMax), "text-slate-900 text-lg sm:text-2xl")}
    </div>
  );
}
