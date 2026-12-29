"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ConsultancyBox } from "@/modules/consultancy/ConsultancyBox";
import { callInfo, callText } from "@/modules/programs/public";
import { AdCard } from "@/modules/consultancy/ArAd";
import type { MatchResponse, MatchResultItem } from "@/modules/matching/schemas";
import { CONSULTANCY } from "@/modules/consultancy/config";
import { Button, buttonClass, cn, Skeleton } from "@/shared/ui";
import { LeadForm } from "@/modules/leads/LeadForm";
import { PrintReport } from "./PrintReport";
import { MatchCircles } from "./MatchMeter";
import { formatTL } from "@/shared/utils/format";
import type { ExtraFieldDef } from "../state";

// ── Görsel sözlük ─────────────────────────────────────────────

const RING = { ELIGIBLE: "stroke-slate-900", PARTIAL: "stroke-slate-400", NOT_ELIGIBLE: "stroke-slate-300" } as const;

function CallLabel({ r, className }: { r: MatchResultItem; className?: string }) {
  const [now] = useState(() => Date.now());
  const i = callInfo(r.program.calls, now);
  const urgent = i.state === "open" && i.days !== null && i.days <= 14;
  return (
    <span className={cn(urgent ? "text-accent" : i.state === "closed" || i.state === "unknown" ? "text-slate-600" : "text-slate-900", className)}>
      {callText(i)}
      {urgent && !!i.days && ` (${i.days} gün kaldı)`}
    </span>
  );
}

/** % uyum skoru halkası */
export function ScoreRing({ score, status, size = 56 }: { score: number; status: keyof typeof RING; size?: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Uyum skoru yüzde ${score}`}>
      <svg viewBox="0 0 56 56" className="size-full -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" className="stroke-slate-100" />
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" strokeLinecap="round" className={RING[status]} strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-bold tabular-nums tracking-tight text-slate-900"
        style={{ fontSize: Math.round(size * (score === 100 ? 0.2 : 0.23)) }}
      >
        %{score}
      </span>
    </div>
  );
}

const KIND_TEXT: Record<string, string> = { GERI_ODEMELI: "Faizsiz geri ödemeli destek", FAIZ_DESTEGI: "Kredi faizi desteği", SGK: "SGK primi desteği", VERGI: "Vergi avantajı" };

/** Tutar üst sınırsa "En fazla" denir; kesinmiş gibi gösterilmez. */
const supportText = (r: MatchResultItem) => {
  const { min, max } = r.estimatedSupport;
  if (max != null) return !min || min < max ? `En fazla ${formatTL(max)}` : formatTL(max);
  const kinds = [...new Set(r.benefits.map((b) => KIND_TEXT[b.kind]).filter(Boolean))];
  return kinds.length > 1 ? "Vergi ve SGK avantajı" : (kinds[0] ?? "Tutar başvuruda belirlenir");
};

// ── Kart ──────────────────────────────────────────────────────

export function MatchCard({ r, onOpen }: { r: MatchResultItem; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="group grid w-full gap-x-8 gap-y-3 border-b border-slate-200 py-6 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-900 md:grid-cols-[3.5rem_minmax(0,1fr)_15rem] md:px-3"
    >
      <span className="hidden md:block">
        <ScoreRing score={r.matchScore} status={r.status} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-slate-600">{r.program.institution}</span>
        <h3 className="mt-0.5 text-xl font-semibold leading-snug text-slate-900">{r.program.name}</h3>
        <span className="mt-1.5 block max-w-[65ch] text-sm leading-relaxed text-slate-700">{r.program.summary}</span>
      </span>
      <span className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 md:block md:text-right">
        <span>
          <strong className="block text-xl font-bold tracking-tight text-slate-900">{supportText(r)}</strong>
          <CallLabel r={r} className="mt-0.5 block text-sm font-medium" />
        </span>
        <span className="text-sm font-semibold text-slate-900 underline decoration-accent decoration-2 underline-offset-4 group-hover:decoration-slate-900 md:mt-3 md:inline-block">Detayı gör</span>
      </span>
    </button>
  );
}

export function MatchCardSkeleton() {
  return (
    <div className="border-b border-slate-200 py-6" aria-hidden>
      <div className="flex gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-5 w-28 rounded-full" />
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
      </div>
    </div>
  );
}

// ── Detay çekmecesi ───────────────────────────────────────────

const STAGE = { BASVURU: "Başvuruda", ODEME: "Ödemede" } as const;

export function DetailDrawer({ result, onClose, onApply }: { result: MatchResultItem | null; onClose: () => void; onApply: (() => void) | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Kapanma animasyonu sırasında içerik kaybolmasın diye son sonucu tut
  const [shown, setShown] = useState<MatchResultItem | null>(result);
  if (result && result !== shown) setShown(result); // render sırasında senkronize et (effect değil)

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (result) {
      if (!d.open) d.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (d.open) {
      d.close();
    }
  }, [result]);

  useEffect(() => {
    const d = ref.current;
    const handle = () => {
      document.documentElement.style.overflow = "";
      onClose();
    };
    d?.addEventListener("close", handle);
    return () => d?.removeEventListener("close", handle);
  }, [onClose]);

  // Çekmece açıkken başka sayfaya geçilirse sayfanın kaydırması kilitli kalmasın
  useEffect(() => () => void (document.documentElement.style.overflow = ""), []);

  const r = shown;
  const [now] = useState(() => Date.now());
  const callNote = r && callInfo(r.program.calls, now).call?.note;

  return (
    <dialog
      ref={ref}
      aria-labelledby="drawer-title"
      className="drawer m-0 max-h-none max-w-none bg-transparent p-0 backdrop:bg-slate-900/40 backdrop:backdrop-blur-[2px]"
      onClick={(e) => e.target === ref.current && ref.current?.close()}
    >
      {r && (
        <div className="drawer-panel flex flex-col bg-white shadow-2xl">
          <header className="flex items-start gap-4 border-b border-slate-200 p-5 sm:p-6">
            <ScoreRing score={r.matchScore} status={r.status} size={52} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-600">{r.program.institution}</p>
              <h2 id="drawer-title" className="mt-0.5 font-semibold leading-snug text-slate-900">
                {r.program.name}
              </h2>
              <p className="mt-1.5 text-sm text-slate-700">
                {r.matchScore === 100 ? "Bütün şartları karşılıyorsunuz." : "Zorunlu şartların hepsini karşılıyorsunuz. Eksik puan, öncelik kazandıran maddelerden."}
              </p>
            </div>
            <button type="button" onClick={() => ref.current?.close()} className="-m-2 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Kapat">
              <svg viewBox="0 0 20 20" className="size-5" fill="currentColor" aria-hidden>
                <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L8.94 10l-4.72 4.72a.75.75 0 1 0 1.06 1.06L10 11.06l4.72 4.72a.75.75 0 1 0 1.06-1.06L11.06 10l4.72-4.72a.75.75 0 0 0-1.06-1.06L10 8.94 5.28 4.22Z" />
              </svg>
            </button>
          </header>

          <div className="flex-1 space-y-7 overflow-y-auto p-5 sm:p-6">
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Tahmini destek</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-slate-900">{supportText(r)}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">Başvuru</dt>
                <dd className="mt-0.5 font-semibold"><CallLabel r={r} /></dd>
              </div>
            </dl>
            {callNote && <p className="!mt-3 text-sm leading-relaxed text-slate-600">{callNote}</p>}

            {r.benefits.length > 0 && (
              <section aria-labelledby="kalemler">
                <h3 id="kalemler" className="text-sm font-semibold text-slate-900">
                  Ne alırsınız?
                </h3>
                <ul className="mt-3 space-y-4">
                  {r.benefits.map((b) => (
                    <li key={b.name} className="text-sm">
                      <span className="flex flex-wrap justify-between gap-x-4 font-medium text-slate-900">
                        {b.name}
                        {b.max != null && <span className="tabular-nums">En fazla {formatTL(b.max)}</span>}
                      </span>
                      {b.note && <p className="mt-1 leading-relaxed text-slate-700">{b.note}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="uygun">
              <h3 id="uygun" className="text-sm font-semibold text-slate-900">
                Neden uygun? <span className="font-normal text-slate-600">({r.passedRules.length} şart karşılanıyor)</span>
              </h3>
              {r.passedRules.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Henüz karşılanan bir şart yok.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {r.passedRules.map((p) => (
                    <li key={p.label} className="flex items-start gap-3 px-4 py-3">
                      <span aria-hidden className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                        ✓
                      </span>
                      <span className="flex-1 text-sm text-slate-800">{p.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <ConsultancyBox programCode={r.program.code} />

            {r.missingDocuments.length > 0 && (
              <section aria-labelledby="belgeler">
                <h3 id="belgeler" className="text-sm font-semibold text-slate-900">
                  Hazırlanacak belgeler <span className="font-normal text-slate-600">({r.missingDocuments.length})</span>
                </h3>
                <ul className="mt-3 space-y-2">
                  {r.missingDocuments.map((d) => (
                    <li key={d.code} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                      <span className="text-sm">
                        <span className="text-slate-800">{d.name}</span>
                        {d.whereToGet && <span className="block text-xs text-slate-500">{d.whereToGet}</span>}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-0.5 text-xs text-slate-600">
                        <span>{STAGE[d.stage]}</span>
                        {!d.mandatory && <span>isteğe bağlı</span>}
                        {d.expired && <span className="text-rose-700">süresi dolmuş</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!r.program.verified && <p className="text-xs leading-relaxed text-slate-600">Şartları yayımlanmış kaynaklardan derledik, henüz uzman onayından geçmedi.</p>}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4 sm:px-6">
            <Link href={`/destekler/${r.program.slug}`} className="text-sm font-medium text-slate-700 underline-offset-4 hover:underline">
              Programın tüm şartları
            </Link>
            {onApply ? (
              <Button
                onClick={() => {
                  ref.current?.close();
                  onApply();
                }}
              >
                Başvurum için beni arayın
              </Button>
            ) : (
              <a href={CONSULTANCY.assessmentUrl} target="_blank" rel="noopener noreferrer" className={buttonClass()}>
                {CONSULTANCY.name} ile başvur
              </a>
            )}
          </footer>
        </div>
      )}
    </dialog>
  );
}

// ── Panel ─────────────────────────────────────────────────────

function Group({ id, title, text, items, onOpen }: { id: string; title: string; text: string; items: MatchResultItem[]; onOpen: (r: MatchResultItem) => void }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-12">
      <h2 id={id} className="text-3xl font-bold tracking-tight text-slate-900">
        {title}
      </h2>
      <p className="mt-1 text-slate-600">{text}</p>
      <div className="mt-5 border-t-2 border-slate-900">
        {items.map((r) => (
          <MatchCard key={r.program.id} r={r} onOpen={() => onOpen(r)} />
        ))}
      </div>
    </section>
  );
}

/** Kredi ve kefalet geri ödenir; hibelerle karışmaması için ayrı ve kısa listelenir. */
const isCredit = (r: MatchResultItem) => r.program.supportTypes.includes("KREDI");

function CreditGroup({ items, onOpen }: { items: MatchResultItem[]; onOpen: (r: MatchResultItem) => void }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="krediler" className="mt-12">
      <h2 id="krediler" className="text-3xl font-bold tracking-tight text-slate-900">
        Kredi ve kefalet seçenekleri
      </h2>
      <p className="mt-1 max-w-3xl text-slate-600">Bunlar hibe değildir, geri ödenir. Genelde hepsi birden kullanılmaz; bankanız size en uygun olanı seçer.</p>
      <ul className="mt-5 divide-y divide-slate-200 border-b border-t-2 border-slate-200 border-t-slate-900">
        {items.map((r) => (
          <li key={r.program.id}>
            <button
              type="button"
              onClick={() => onOpen(r)}
              aria-haspopup="dialog"
              className="grid w-full gap-x-6 gap-y-1 py-4 text-left hover:bg-slate-50 md:px-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-900 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <span>
                <h3 className="font-semibold text-slate-900">{r.program.name}</h3>
                <span className="mt-0.5 block text-sm leading-relaxed text-slate-700">{r.program.summary}</span>
              </span>
              <span className="sm:text-right">
                <strong className="block font-bold tabular-nums text-slate-900">{r.estimatedSupport.max != null ? supportText(r) : "Limiti banka belirler"}</strong>
                <CallLabel r={r} className="block text-sm" />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Yalnızca tüm şartları karşılanan destekler gösterilir.
 * Kesinleşmeyenler adı verilmeden, sadece "hangi bilgi eksik" olarak bildirilir.
 */
export function ResultsPanel({ data, companyName, company, onEdit, onRestart, extraFields, busy, onAnswer }: { data: MatchResponse; companyName: string; /** null: başvuru formu kapalı */ company: unknown; onEdit: () => void; onRestart: () => void; extraFields: ExtraFieldDef[]; busy: boolean; /** Eksik bilgiyi burada yanıtlamak için */ onAnswer: (name: string, yes: boolean) => void }) {
  const [selected, setSelected] = useState<MatchResultItem | null>(null);

  const toForm = () => {
    // Çekmece kapanıp kaydırma kilidi kalktıktan sonra
    setTimeout(() => {
      document.getElementById("basvuru-formu")?.scrollIntoView({ behavior: "smooth" });
      document.getElementById("lead-contactName")?.focus({ preventScroll: true });
    }, 50);
  };

  const eligible = data.results.filter((r) => r.status === "ELIGIBLE");
  const grants = eligible.filter((r) => !isCredit(r));
  const credits = eligible.filter((r) => isCredit(r) && r.callStatus !== "CLOSED");
  // Tutarı belli olanlar büyükten küçüğe, sonra vergi ve prim avantajları
  const byAmount = [...grants].sort((a, b) => (b.estimatedSupport.max ?? -1) - (a.estimatedSupport.max ?? -1) || b.matchScore - a.matchScore);
  const now = byAmount.filter((r) => r.callStatus !== "CLOSED");
  const later = byAmount.filter((r) => r.callStatus === "CLOSED");
  const undecided = data.results.filter((r) => r.status === "PARTIAL" && r.failedRules.every((f) => f.reason === "MISSING_INFO"));
  const missing = [...new Set(undecided.flatMap((r) => r.failedRules.map((f) => f.label)))];
  // Evet/hayırla kapanan eksikler: her soru kaç desteği bekletiyor
  const asks = extraFields
    .filter((f) => f.dataType === "BOOLEAN")
    .map((f) => ({ f, waits: undecided.filter((r) => r.failedRules.some((x) => x.missingFacts.includes(`extra.${f.name}`))).length }))
    .filter((x) => x.waits > 0)
    .sort((a, b) => b.waits - a.waits)
    .slice(0, 4);
  const shareText = [`${companyName || "Şirketimiz"} için ARDES Destek Bulucu'nun çıkardığı destekler:`, ...[...now, ...later].map((r) => `• ${r.program.name} (${supportText(r)})`), "", "Ön değerlendirmedir, karar ilgili kurumundur."].join("\n");
  const top = Math.max(0, ...grants.map((r) => r.estimatedSupport.max ?? 0));

  return (
    <div data-wizard>
      <PrintReport
        companyName={companyName}
        asOf={data.asOf}
        amount={(r) => (isCredit(r) && r.estimatedSupport.max == null ? "Limiti banka belirler" : supportText(r))}
        groups={[
          { title: "Şimdi başvurabilecekleriniz", items: now },
          { title: "Dönemi açılınca başvurabilecekleriniz", items: later },
          { title: "Kredi ve kefalet seçenekleri (geri ödenir)", items: credits },
        ]}
      />
      <div className="print:hidden">
      <header className="bleed -mt-10 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-12 px-4 py-10 sm:px-6 sm:py-14">
          <div>
          <p className="text-slate-200">{companyName || "Şirketiniz"} için sonuç</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            {grants.length > 0 ? `Size uygun ${grants.length} destek var` : credits.length > 0 ? `Size uygun ${credits.length} kredi seçeneği var` : "Şu an size tam uyan bir destek çıkmadı"}
          </h1>
          {grants.length > 0 && (
            <p className="mt-4 max-w-2xl text-lg text-slate-200">
              {now.length > 0 ? `${now.length < grants.length ? `${now.length} tanesi` : grants.length === 1 ? "Bunun" : "Hepsi"} için şimdi harekete geçebilirsiniz.` : "Başvuru dönemleri açılmadan dosyanızı hazırlamaya başlayabilirsiniz."}
              {top > 0 && ` Tek bir programda üst sınır ${formatTL(top)}.`}
              {credits.length > 0 && ` Ayrıca ${credits.length} kredi ve kefalet seçeneği var.`}
            </p>
          )}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {company ? (
              <Button variant="accent" onClick={toForm}>
                Danışman beni arasın
              </Button>
            ) : (
              <a href={CONSULTANCY.assessmentUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("accent")}>
                {CONSULTANCY.name} ile başvur
              </a>
            )}
            {eligible.length > 0 && (
              <button type="button" onClick={() => window.print()} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-white ring-1 ring-inset ring-slate-500 hover:bg-slate-800">
                PDF kaydet
              </button>
            )}
            {grants.length > 0 && (
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-white ring-1 ring-inset ring-slate-500 hover:bg-slate-800">
                WhatsApp&apos;ta paylaş
              </a>
            )}
            <button type="button" onClick={onEdit} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-white ring-1 ring-inset ring-slate-500 hover:bg-slate-800">
              Bilgilerimi düzenle
            </button>
            <button type="button" onClick={onRestart} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-200 hover:text-white">
              Baştan başla
            </button>
          </div>
          </div>
          {grants.length > 0 && (
            <div className="hidden w-[22rem] shrink-0 lg:block [&_span]:text-base">
              <MatchCircles count={grants.length} progress={1} total={data.summary.evaluated} />
            </div>
          )}
        </div>
      </header>

      {undecided.length > 0 && (
        <section aria-label="Eksik bilgiler" aria-busy={busy} className="mt-10 rounded-2xl bg-accent-soft p-6 sm:p-8">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Birkaç bilgi listenizi genişletebilir</h2>
          {asks.length > 0 ? (
            <ul className="mt-4 divide-y divide-accent/20">
              {asks.map(({ f, waits }) => (
                <li key={f.name} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
                  <span id={`soru-${f.name}`} className="min-w-0 flex-1 basis-72">
                    <span className="block font-semibold text-slate-900">{f.label}</span>
                    <span className="text-sm text-slate-700">{waits} destek bu yanıtı bekliyor</span>
                  </span>
                  <span className="flex gap-2">
                    <Button disabled={busy} aria-describedby={`soru-${f.name}`} onClick={() => onAnswer(f.name, true)}>Evet</Button>
                    <Button variant="secondary" disabled={busy} aria-describedby={`soru-${f.name}`} onClick={() => onAnswer(f.name, false)}>Hayır</Button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="mt-2 max-w-2xl text-slate-800">{`Şu şartları sağlayıp sağlamadığınızı bilmediğimiz için bazı destekleri listeye koymadık: ${missing.map((m) => `“${m}”`).join(", ")}.`}</p>
              <Button className="mt-5" onClick={onEdit}>
                Bilgileri tamamla
              </Button>
            </>
          )}
        </section>
      )}

      <Group id="simdi" title="Şimdi yararlanabilecekleriniz" text="Girdiğiniz bilgilere göre tüm şartları karşılıyorsunuz." items={now} onOpen={setSelected} />
      {company !== null && <LeadForm company={company} companyName={companyName} />}
      {company === null && eligible.length > 0 && (
        <AdCard
          className="mt-10"
          title={grants.length > 0 ? `Listenizdeki ${grants.length} desteğin dosyasını tek elden hazırlatın` : "Başvuru dosyanızı tek elden hazırlatın"}
          text="AR Danışmanlık hangi başvurunun önce yapılacağını planlar, belgeleri toplar ve kurumla süreci takip eder."
        />
      )}
      <Group id="sonra" title="Dönemi açılınca başvurabilecekleriniz" text="Şartları karşılıyorsunuz, başvuru dönemi şu an kapalı. Dosyanızı önceden hazırlamak için iyi bir zaman." items={later} onOpen={setSelected} />
      <CreditGroup items={credits} onOpen={setSelected} />

      {eligible.length === 0 && undecided.length === 0 && (
        <section aria-label="Eksik bilgiler" className="mt-12 rounded-2xl bg-accent-soft p-6 sm:p-8">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Planlarınızı gözden geçirin</h2>
          <p className="mt-2 max-w-2xl text-slate-800">Planlarınızı değiştirmek listeyi değiştirebilir. AR Danışmanlık durumunuzu ayrıca inceleyebilir.</p>
          <Button className="mt-5" onClick={onEdit}>
            Bilgileri tamamla
          </Button>
        </section>
      )}

      <p className="mt-10 max-w-3xl text-sm leading-relaxed text-slate-600">
        Bu bir ön değerlendirmedir. Destekleri ilgili kamu kurumları verir, nihai kararı da onlar alır. Program şartlarını kaynaklardan derledik ancak henüz uzman onayından
        geçmedi; başvurudan önce güncel duyuru kontrol edilmelidir.
      </p>

      </div>
      <DetailDrawer result={selected} onClose={() => setSelected(null)} onApply={company ? toForm : null} />
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Size özel destekler hazırlanıyor…</span>
      <div className="bleed -mt-10 bg-slate-900">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <p className="text-2xl font-bold text-white">Listeniz hazırlanıyor…</p>
        </div>
      </div>
      <div className="mt-12">
        {[0, 1, 2, 3].map((i) => (
          <MatchCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
