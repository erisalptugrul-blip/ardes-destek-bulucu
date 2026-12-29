import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { saveCompanyDocuments } from "@/modules/company/actions";
import { listExtraFields } from "@/modules/company/extra-facts";
import { getCompany, listAllDocuments } from "@/modules/company/queries";
import { LEGAL_FORMS } from "@/modules/company/schema";
import { runMatchingAction } from "@/modules/matching/actions";
import { Badge, Button, Card, LinkButton, PageHeader, PageSkeleton } from "@/shared/ui";
import { formatDate, formatDateTime, formatNumber, formatTL } from "@/shared/utils/format";

const tri = (b: boolean | null) => (b == null ? <span className="text-slate-400">Bilinmiyor</span> : b ? "Evet" : "Hayır");

async function CompanyDetail({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  const [company, documents, extraFields] = await Promise.all([getCompany(companyId), listAllDocuments(), listExtraFields()]);
  if (!company) notFound();

  const owned = new Map(company.documents.map((d) => [d.documentId, d]));
  const n = (d: { toNumber(): number } | null) => (d == null ? null : d.toNumber());

  const rows: [string, React.ReactNode][] = [
    ["Hukuki yapı", company.legalForm ? LEGAL_FORMS[company.legalForm] : null],
    ["Vergi no", company.taxNumber],
    ["İl", company.province?.name],
    ["Ana faaliyet", company.primaryNace ? `${company.primaryNace.code} · ${company.primaryNace.title}` : company.primaryNaceCode],
    ["Kuruluş tarihi", company.foundedAt ? formatDate(company.foundedAt) : null],
    ["Çalışan sayısı", company.employeeCount != null ? formatNumber(company.employeeCount) : null],
    ["Yıllık ciro", company.annualRevenue ? `${formatTL(n(company.annualRevenue))}${company.revenueYear ? ` (${company.revenueYear})` : ""}` : null],
    ["Mali bilanço", company.balanceSheetTotal ? formatTL(n(company.balanceSheetTotal)) : null],
    ["İhracat", tri(company.isExporter)],
    ["İhracat tutarı", company.exportRevenue ? formatTL(n(company.exportRevenue)) : null],
    ["Kadın girişimci", tri(company.hasWomanFounder)],
    ["Genç girişimci", tri(company.hasYoungFounder)],
    ["Planlanan yatırım", company.plannedInvestmentAmount ? formatTL(n(company.plannedInvestmentAmount)) : null],
  ];
  const extras = (company.extraFacts as Record<string, string | number | boolean | null>) ?? {};
  for (const f of extraFields) {
    const val = extras[f.name];
    rows.push([
      f.label,
      val == null ? null : typeof val === "boolean" ? tri(val) : `${typeof val === "number" ? formatNumber(val) : val}${f.unit ? ` ${f.unit}` : ""}`,
    ]);
  }
  const missing = rows.filter(([, v]) => v == null || v === "").length;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/firmalar" className="hover:underline">
            ← Kayıtlı firmalar
          </Link>
        }
        title={company.legalName}
        description={missing > 0 ? `${missing} alan boş. Doldurdukça “kısmen uygun” sonuçlar netleşir.` : "Profil eksiksiz."}
        actions={
          <>
            <LinkButton href={`/firmalar/${company.id}/duzenle`} variant="secondary">
              Profili düzenle
            </LinkButton>
            <form action={runMatchingAction.bind(null, company.id)}>
              <Button type="submit">Eşleştirmeyi çalıştır</Button>
            </form>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="font-semibold text-slate-900">Firma profili</h2>
          <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-slate-100 pb-2 text-sm">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right font-medium text-slate-900">{value ?? <span className="font-normal text-amber-700">Girilmedi</span>}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="p-6">
          <h2 className="font-semibold text-slate-900">Eşleştirme geçmişi</h2>
          {company.matchRuns.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">Henüz eşleştirme yapılmadı. “Eşleştirmeyi çalıştır” ile başlayın.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {company.matchRuns.map((run) => (
                <li key={run.id}>
                  <Link href={`/firmalar/${company.id}/eslesmeler/${run.id}`} className="block py-3 hover:bg-slate-50">
                    <p className="text-sm font-medium text-slate-900">{formatDateTime(run.createdAt)}</p>
                    <div className="mt-1.5 flex gap-1.5">
                      <Badge tone="green">{run.eligibleCount} uygun</Badge>
                      <Badge tone="amber">{run.partialCount} kısmen</Badge>
                      <Badge tone="red">{run.ineligibleCount} değil</Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6 lg:col-span-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900">Belgelerim</h2>
              <p className="mt-1 text-sm text-slate-600">Elinizdeki belgeleri işaretleyin; eşleştirme sonuçlarındaki kontrol listesi buna göre hazırlanır. Geçerlilik tarihi geçen belge “süresi dolmuş” sayılır.</p>
            </div>
          </div>
          <form action={saveCompanyDocuments.bind(null, company.id)} className="mt-4">
            <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {documents.map((d) => (
                <div key={d.id} className="border-b border-slate-100 py-2 text-sm has-[option[value=VAR]:checked]:[&_[data-until]]:flex">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-800">{d.name}</span>
                  <select
                    name={`doc:${d.id}`}
                    defaultValue={owned.get(d.id)?.status ?? "YOK"}
                    className="shrink-0 rounded-md border-0 bg-white py-1 pl-2 pr-7 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-slate-900"
                    aria-label={`${d.name} durumu`}
                  >
                    <option value="YOK">Yok</option>
                    <option value="VAR">Var</option>
                    <option value="SURESI_DOLMUS">Süresi dolmuş</option>
                  </select>
                </div>
                <label data-until className="mt-2 hidden items-center justify-between gap-3 text-xs text-slate-600">
                  Geçerlilik bitişi (varsa)
                  <input
                    type="date"
                    name={`until:${d.id}`}
                    defaultValue={owned.get(d.id)?.validUntil?.toISOString().slice(0, 10)}
                    aria-label={`${d.name} geçerlilik bitişi`}
                    className="rounded-md border-0 bg-white px-2 py-1 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-slate-900"
                  />
                </label>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button type="submit" variant="secondary">
                Belgeleri kaydet
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </>
  );
}

export default function CompanyPage({ params }: PageProps<"/firmalar/[companyId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompanyDetail params={params} />
    </Suspense>
  );
}
