import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { PageSkeleton } from "@/shared/ui";
import { logoutAction } from "../actions";
import { countNewLeads } from "@/modules/leads/service";
import { requireAdmin } from "../guard";

async function Gate({ children }: { children: ReactNode }) {
  await requireAdmin();
  const fresh = await countNewLeads();
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-slate-900 px-4 py-1.5 text-sm text-slate-200">
        <nav aria-label="Yönetim" className="flex flex-wrap items-center gap-x-5">
          <Link href="/admin/basvurular" className="inline-flex min-h-11 items-center font-medium text-white hover:underline">
            Başvurular{fresh > 0 && ` (${fresh} yeni)`}
          </Link>
          <Link href="/admin/programs" className="inline-flex min-h-11 items-center font-medium text-white hover:underline">
            Destek programları
          </Link>
          <Link href="/firmalar" className="inline-flex min-h-11 items-center font-medium text-white hover:underline">
            Kayıtlı firmalar
          </Link>
        </nav>
        <form action={logoutAction}>
          <button type="submit" className="min-h-11 rounded-md text-slate-200 hover:text-white">
            Çıkış yap
          </button>
        </form>
      </div>
      {children}
    </>
  );
}

/** Yönetim sayfalarının ortak kapısı ve üst çubuğu */
export function AdminGate({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
