import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/modules/admin/components/LoginForm";
import { adminSecret } from "@/modules/admin/session";
import { Card, Skeleton } from "@/shared/ui";

export const metadata: Metadata = { title: "Yönetim girişi", robots: { index: false } };

async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const disabled = !adminSecret();
  return (
    <>
      {disabled && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          Panel kapalı: sunucuda <code>ADMIN_SECRET</code> (en az 16 karakter) tanımlı değil. <code>.env</code> dosyasına ekleyip sunucuyu yeniden başlatın.
        </p>
      )}
      <LoginForm next={next ?? "/admin/programs"} disabled={disabled} />
    </>
  );
}

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="mx-auto max-w-sm py-10">
      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Yönetim paneli</h1>
        <p className="mb-6 mt-1 text-sm text-slate-600">Destek programlarını güncellemek için giriş yapın.</p>
        <Suspense fallback={<Skeleton className="h-28" />}>
          <Login searchParams={searchParams as Promise<{ next?: string }>} />
        </Suspense>
      </Card>
    </div>
  );
}
