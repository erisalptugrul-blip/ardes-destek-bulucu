import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { listProgramsForAdmin } from "@/modules/admin/queries";
import { Badge, Card, LinkButton, PageHeader, PageSkeleton } from "@/shared/ui";
import { formatDate } from "@/shared/utils/format";

export const metadata: Metadata = { title: "Programlar · Yönetim", robots: { index: false } };

const STATUS = {
  ACTIVE: { label: "Aktif", tone: "green" as const },
  ARCHIVED: { label: "Pasif", tone: "slate" as const },
  DRAFT: { label: "Taslak", tone: "amber" as const },
};
const CALL = { OPEN: "Açık", CONTINUOUS: "Sürekli", CLOSED: "Kapalı", UNKNOWN: "—" };

async function ProgramTable() {
  await connection();
  const rows = await listProgramsForAdmin(new Date());
  return (
    <Card className="overflow-hidden">
      {/* relative: tablo içindeki mutlak konumlu sr-only metinler kaydırma kutusundan taşıp sayfayı genişletmesin */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Program</th>
              <th scope="col" className="px-4 py-3 font-medium">Durum</th>
              <th scope="col" className="px-4 py-3 font-medium">Başvuru</th>
              <th scope="col" className="px-4 py-3 font-medium">Son başvuru</th>
              <th scope="col" className="px-4 py-3 font-medium">Kural seti</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">İşlem</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <Link href={`/admin/programs/${p.id}`} className="font-medium text-slate-900 hover:underline">
                    {p.name}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {p.institution} · <code>{p.code}</code>
                  </p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Badge>
                    {!p.verified && <Badge tone="violet">Doğrulanmadı</Badge>}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-700">{CALL[p.callStatus]}</td>
                <td className="px-4 py-3 tabular-nums">
                  {p.nextDeadline ? (
                    <span className={p.deadlinePassed ? "text-slate-400" : "text-slate-900"}>
                      {formatDate(p.nextDeadline)}
                      {p.deadlinePassed && <span className="block text-xs">geçti</span>}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {p.version ? `v${p.version}` : "—"}
                  {p.versionCount > 1 && <span className="text-xs text-slate-400"> ({p.versionCount} versiyon)</span>}
                  {p.publishedAt && <span className="block text-xs text-slate-400">{formatDate(p.publishedAt)}</span>}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/admin/programs/${p.id}`} className="text-sm font-medium text-slate-700 hover:text-slate-900">
                    Düzenle →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function AdminProgramsPage() {
  return (
    <>
      <PageHeader
        title="Destek programları"
        description="Mevzuat değiştiğinde programın JSON kural setini, başvuru tarihlerini veya durumunu buradan güncelleyin. Kural değişiklikleri yeni bir versiyon olarak yayınlanır."
        actions={<LinkButton href="/admin/programs/new">+ Yeni program</LinkButton>}
      />
      <Suspense fallback={<PageSkeleton />}>
        <ProgramTable />
      </Suspense>
    </>
  );
}
