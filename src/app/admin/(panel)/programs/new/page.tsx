import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DefinitionEditor } from "@/modules/admin/components/DefinitionEditor";
import { requireAdmin } from "@/modules/admin/guard";
import { newProgramTemplate } from "@/modules/admin/queries";
import { Card, PageHeader, PageSkeleton } from "@/shared/ui";

export const metadata: Metadata = { title: "Yeni program · Yönetim", robots: { index: false } };

async function Editor() {
  await requireAdmin();
  return <DefinitionEditor programId={null} initialJson={newProgramTemplate()} />;
}

export default function NewProgramPage() {
  return (
    <>
      <PageHeader
        eyebrow={<Link href="/admin/programs" className="hover:underline">← Programlar</Link>}
        title="Yeni destek programı"
        description="Şablonu düzenleyin, önce Doğrula ile kontrol edin. Yeni programlar varsayılan olarak taslak (draft) eklenir; hazır olduğunda Aktif yapın."
      />
      <Card className="p-4 sm:p-6">
        <Suspense fallback={<PageSkeleton />}>
          <Editor />
        </Suspense>
      </Card>
    </>
  );
}
