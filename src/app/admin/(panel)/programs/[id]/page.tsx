import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { setProgramStatusAction } from "@/modules/admin/actions";
import { CallsEditor } from "@/modules/admin/components/CallsEditor";
import { DefinitionEditor } from "@/modules/admin/components/DefinitionEditor";
import { getProgramForAdmin } from "@/modules/admin/queries";
import { Badge, Button, Card, PageHeader, PageSkeleton } from "@/shared/ui";
import { formatDate, formatDateTime } from "@/shared/utils/format";
import { trDay } from "@/shared/utils/dates";

export const metadata: Metadata = { title: "Program düzenle · Yönetim", robots: { index: false } };

const ACTION_LABEL: Record<string, string> = {
  create: "Program oluşturuldu",
  publish_version: "Yeni kural seti yayınlandı",
  update_metadata: "Program bilgileri güncellendi",
  set_status: "Durum değiştirildi",
  update_calls: "Başvuru dönemleri güncellendi",
};
const CALL = { OPEN: "Başvuru açık", CONTINUOUS: "Sürekli başvuru", CLOSED: "Başvuru kapalı", UNKNOWN: "Çağrı bilgisi yok" };
const SET = { PUBLISHED: "Yayında", RETIRED: "Emekli", DRAFT: "Taslak" };
const day = (d: Date | null) => (d ? trDay(d) : "");

async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kaydedildi?: string }> }) {
  await connection();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const now = new Date();
  const data = await getProgramForAdmin(id, now);
  if (!data) notFound();
  const { program: p, definition, history } = data;
  const active = p.status === "ACTIVE";

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/admin/programs" className="hover:underline">← Programlar</Link>}
        title={p.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <code className="text-sm">{p.code}</code> · {p.institution.name}
            <Link href={`/destekler/${p.slug}`} className="text-sm underline-offset-4 hover:underline">Yayındaki sayfa →</Link>
          </span>
        }
      />

      {sp.kaydedildi === "yeni" && (
        <p role="status" className="mb-6 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          Program oluşturuldu. Kullanıcılara görünmesi için durumu <strong>Aktif</strong> yapın.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Durum */}
        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">Durum</h2>
          <p className="mt-1 text-sm text-slate-600">Pasif programlar eşleştirmede, API&apos;de ve herkese açık sayfalarda görünmez.</p>
          <div className="mt-4 flex items-center justify-between gap-3">
            <Badge tone={active ? "green" : p.status === "DRAFT" ? "amber" : "slate"}>{active ? "Aktif" : p.status === "DRAFT" ? "Taslak" : "Pasif"}</Badge>
            <form action={setProgramStatusAction.bind(null, p.id)}>
              <input type="hidden" name="status" value={active ? "ARCHIVED" : "ACTIVE"} />
              <Button type="submit" variant={active ? "secondary" : "primary"}>
                {active ? "Pasif yap" : "Aktif yap"}
              </Button>
            </form>
          </div>
        </Card>

        {/* Başvuru dönemleri */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-slate-900">Başvuru dönemleri ve son başvuru tarihi</h2>
            <span className="text-sm text-slate-500">Şu an: {CALL[data.callStatus]}</span>
          </div>
          <p className="mb-4 mt-1 text-sm text-slate-600">Kural setine dokunmadan, yeni versiyon açmadan güncellenir.</p>
          <CallsEditor
            programId={p.id}
            initial={p.calls.map((c) => ({ title: c.title ?? "", opensAt: day(c.opensAt), closesAt: day(c.closesAt), continuous: c.isContinuous, note: c.note ?? "" }))}
          />
        </Card>
      </div>

      {/* JSON kural seti */}
      <Card className="mt-6 p-4 sm:p-6">
        <h2 className="font-semibold text-slate-900">Şartlar (JSON kural seti)</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">
          Uygunluk şartları, destek kalemleri ve belgeler. Kural içeriği değişirse yeni versiyon yayınlanır; yalnızca ad, özet veya tarihler
          değişirse versiyon artmaz.
        </p>
        {definition ? (
          <DefinitionEditor programId={p.id} initialJson={JSON.stringify(definition, null, 2)} />
        ) : (
          <p className="text-sm text-amber-800">Bu programın kaynak tanımı bulunamadı. CLI ile yeniden içe aktarın: <code>npm run programs:import</code></p>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">Kural seti versiyonları</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {p.ruleSets.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-2.5">
                <span>
                  <strong>v{r.version}</strong>
                  {r.changeNote && <span className="block text-xs text-slate-500">{r.changeNote}</span>}
                </span>
                <span className="shrink-0 text-right text-xs text-slate-500">
                  {r.status === "PUBLISHED" && r.effectiveFrom && r.effectiveFrom > now ? (
                    <Badge tone="amber">{formatDate(r.effectiveFrom)} günü başlayacak</Badge>
                  ) : (
                    <Badge tone={r.status === "PUBLISHED" ? "green" : "slate"}>{SET[r.status]}</Badge>
                  )}
                  <span className="mt-1 block">{formatDate(r.publishedAt)} tarihinde kaydedildi</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">Değişiklik kaydı</h2>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Panelden yapılmış değişiklik yok.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {history.map((h) => (
                <li key={h.id} className="flex justify-between gap-3 py-2.5">
                  <span className="text-slate-800">{ACTION_LABEL[h.action] ?? h.action}</span>
                  <span className="shrink-0 text-xs text-slate-500">{formatDateTime(h.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

export default function AdminProgramPage({ params, searchParams }: PageProps<"/admin/programs/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Editor params={params} searchParams={searchParams as Promise<{ kaydedildi?: string }>} />
    </Suspense>
  );
}
