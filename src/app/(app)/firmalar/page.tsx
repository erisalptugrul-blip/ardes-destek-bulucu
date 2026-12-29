import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { listCompanies } from "@/modules/company/queries";
import { Badge, Card, EmptyState, LinkButton, PageHeader, PageSkeleton } from "@/shared/ui";
import { formatDateTime } from "@/shared/utils/format";

export const metadata: Metadata = { title: "Kayıtlı firmalar" };

async function CompanyList() {
  await connection();
  const companies = await listCompanies();
  if (companies.length === 0) {
    return (
      <EmptyState title="Henüz firma eklenmedi">
        İlk firmanızı ekleyip uygun destekleri görün.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {companies.map((c) => {
        const last = c.matchRuns[0];
        return (
          <Link key={c.id} href={`/firmalar/${c.id}`} className="group">
            <Card className="h-full p-5 transition-shadow group-hover:shadow-md">
              <h2 className="font-semibold text-slate-900 group-hover:underline">{c.legalName}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {c.province?.name ?? "İl yok"} · {c.primaryNaceCode ?? "NACE yok"}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                {last ? (
                  <>
                    <Badge tone="green">{last.eligibleCount} uygun</Badge>
                    <Badge tone="amber">{last.partialCount} kısmen</Badge>
                    <span className="text-xs text-slate-500">Son eşleştirme: {formatDateTime(last.createdAt)}</span>
                  </>
                ) : (
                  <span className="text-xs text-slate-500">Henüz eşleştirme yapılmadı</span>
                )}
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

export default function CompaniesPage() {
  return (
    <>
      <PageHeader
        title="Kayıtlı firmalar"
        description="Müşteri şirketlerinin profilleri, belgeleri ve eşleştirme sonuçları. Bu sayfayı yalnızca yönetici görür."
        actions={<LinkButton href="/firmalar/yeni">+ Yeni firma</LinkButton>}
      />
      <Suspense fallback={<PageSkeleton />}>
        <CompanyList />
      </Suspense>
    </>
  );
}
