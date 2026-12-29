import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { LEGAL_FORMS } from "@/modules/company/schema";
import { deleteLeadAction, updateLeadAction } from "@/modules/leads/actions";
import { dataController } from "@/modules/leads/config";
import { listLeads, type LeadView } from "@/modules/leads/service";
import { Badge, Button, Card, cn, EmptyState, PageHeader, PageSkeleton } from "@/shared/ui";
import { formatDate, formatDateTime, formatNumber, formatTL } from "@/shared/utils/format";

export const metadata: Metadata = { title: "Başvurular · Yönetim", robots: { index: false } };

const STATUS = {
  NEW: { label: "Yeni", tone: "red" },
  CONTACTED: { label: "Arandı", tone: "amber" },
  WON: { label: "Müşteri oldu", tone: "green" },
  CLOSED: { label: "Kapandı", tone: "slate" },
} as const;
type Status = keyof typeof STATUS;

const showPhone = (p: string) => p.replace(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/, "0$1 $2 $3 $4");

function LeadCard({ l }: { l: LeadView }) {
  const c = l.company;
  const facts = [
    c.legalForm && LEGAL_FORMS[c.legalForm as keyof typeof LEGAL_FORMS],
    c.province,
    c.activity,
    c.foundedAt && `Kuruluş ${formatDate(new Date(c.foundedAt))}`,
    c.employees != null && `${formatNumber(c.employees)} çalışan`,
    c.revenue != null && `Satış ${formatTL(c.revenue)}`,
    c.investment != null && `Yatırım planı ${formatTL(c.investment)}`,
  ].filter(Boolean);
  return (
    <li>
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{l.contactName}</h2>
            <p className="text-sm text-slate-600">
              {l.companyName ?? "Şirket adı yazılmadı"} · {formatDateTime(l.createdAt)}
            </p>
          </div>
          <Badge tone={STATUS[l.status].tone}>{STATUS[l.status].label}</Badge>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 text-sm font-semibold">
          <a href={`tel:${l.phone}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{showPhone(l.phone)}</a>
          {l.phone.startsWith("+905") && (
            <a href={`https://wa.me/${l.phone.slice(1)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">WhatsApp</a>
          )}
          {l.email && <a href={`mailto:${l.email}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{l.email}</a>}
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-800">{facts.join(" · ")}</p>
        {l.message && <p className="mt-3 whitespace-pre-line rounded-lg bg-slate-100 p-3 text-sm text-slate-900">{l.message}</p>}
        <details className="mt-3 text-sm">
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-slate-900">{l.programs.length} uygun destek</summary>
          <ul className="space-y-1.5 pb-2">
            {l.programs.map((p) => (
              <li key={p.code} className="flex flex-wrap justify-between gap-x-4">
                <Link href={`/destekler/${p.slug}`} className="underline underline-offset-4">{p.name}</Link>
                {p.max != null && <span className="text-slate-700">en fazla {formatTL(p.max)}</span>}
              </li>
            ))}
          </ul>
        </details>
        {/* key: kayıttan sonra alanlar güncel değerle yeniden kurulsun */}
        <form key={`${l.status}-${l.adminNote}`} action={updateLeadAction.bind(null, l.id)} className="mt-3 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
          <select name="status" defaultValue={l.status} aria-label="Durum" className="min-h-11 rounded-lg bg-white px-3 text-sm ring-1 ring-inset ring-slate-300">
            {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
          </select>
          <input name="adminNote" defaultValue={l.adminNote ?? ""} maxLength={2000} placeholder="Görüşme notu" aria-label="Görüşme notu" className="min-h-11 rounded-lg px-3 text-sm ring-1 ring-inset ring-slate-300" />
          <Button type="submit" variant="secondary">Kaydet</Button>
        </form>
        <details className="mt-3 text-sm">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-rose-700 underline underline-offset-4">Kaydı sil</summary>
          <form action={deleteLeadAction.bind(null, l.id)} className="flex flex-wrap items-center gap-3">
            <span className="text-slate-800">Bu kişinin bütün bilgileri kalıcı olarak silinir.</span>
            <button type="submit" className="min-h-11 rounded-lg bg-rose-700 px-4 font-semibold text-white">Evet, sil</button>
          </form>
        </details>
      </Card>
    </li>
  );
}

async function Leads({ searchParams }: { searchParams: Promise<{ durum?: string }> }) {
  await connection();
  const { durum } = await searchParams;
  const leads = await listLeads(new Date());
  const active = durum && durum in STATUS ? (durum as Status) : null;
  const shown = active ? leads.filter((l) => l.status === active) : leads;
  const tab = (href: string, label: string, n: number, on: boolean) => (
    <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold", on ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-800 hover:bg-slate-200")}>
      {label} ({n})
    </Link>
  );
  return (
    <>
      {!dataController() && (
        <p className="mb-6 rounded-lg bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900 ring-1 ring-amber-200">
          Başvuru formu sitede görünmüyor. Açmak için <code>.env</code> dosyasına <code>KVKK_UNVAN</code>, <code>KVKK_ADRES</code> ve <code>KVKK_EPOSTA</code> yazıp sunucuyu yeniden başlatın.
        </p>
      )}
      <nav aria-label="Duruma göre" className="mb-5 flex flex-wrap gap-2">
        {tab("/admin/basvurular", "Hepsi", leads.length, !active)}
        {(Object.keys(STATUS) as Status[]).map((s) => tab(`/admin/basvurular?durum=${s}`, STATUS[s].label, leads.filter((l) => l.status === s).length, active === s))}
      </nav>
      {shown.length === 0 ? (
        <EmptyState title={active ? "Bu durumda başvuru yok" : "Henüz başvuru yok"}>Sonuç sayfasından “Beni arayın” diyenler burada listelenir.</EmptyState>
      ) : (
        <ul className="space-y-4">{shown.map((l) => <LeadCard key={l.id} l={l} />)}</ul>
      )}
    </>
  );
}

export default function LeadsPage({ searchParams }: PageProps<"/admin/basvurular">) {
  return (
    <>
      <PageHeader title="Başvurular" description="Danışmanın aramasını isteyen şirketler. Kayıtlar 1 yıl sonra kendiliğinden silinir." />
      <Suspense fallback={<PageSkeleton />}>
        <Leads searchParams={searchParams as Promise<{ durum?: string }>} />
      </Suspense>
    </>
  );
}
