"use client";

import Link from "next/link";
import { AdCard } from "@/modules/consultancy/ArAd";
import { PageBand } from "@/modules/site/PageBand";
import { cn } from "@/shared/ui";
import { groupBy } from "@/shared/utils/group";
import { callInfo, formatDay, formatFullDay, shortTL, type PublicProgram, type Row } from "../public";
import { calendarFile, googleCalendarUrl } from "../calendar-links";

const DAY = 86_400_000;
const TR = 3 * 3_600_000; // Türkiye sabit UTC+3
/** Türkiye takvim günü: "2027-01-04" */
const dayKey = (iso: string) => new Date(Date.parse(iso) + TR).toISOString().slice(0, 10);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("tr-TR", { ...o, timeZone: "UTC" });
const monthName = fmt({ month: "long" });
const weekday = fmt({ weekday: "long" });
const at = (key: string) => new Date(`${key}T00:00:00Z`);

/** Tarihi aynı olan destekler tek başlıkta toplanır */
const groupByDay = (rows: Row[], key: (r: Row) => string) => [...groupBy(rows, key)].sort(([a], [b]) => a.localeCompare(b));
const closeKey = (r: Row) => dayKey(r.i.call!.closesAt!);
const openKey = (r: Row) => dayKey(r.i.call!.opensAt!);

/** İçinde bulunulan ay ve sonraki aylar; işaretli gün listedeki yerine götürür */
function Months({ today, closing, opening }: { today: string; closing: Map<string, Row[]>; opening: Map<string, Row[]> }) {
  const [y, m] = today.split("-").map(Number);
  return (
    <div className="-mx-4 mt-10 flex snap-x scroll-pl-4 gap-8 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
      {[0, 1, 2, 3].map((k) => {
        const first = new Date(Date.UTC(y, m - 1 + k, 1));
        const days = new Date(Date.UTC(y, m + k, 0)).getUTCDate();
        const blanks = (first.getUTCDay() + 6) % 7; // hafta pazartesi başlar
        return (
          <section key={k} aria-label={`${monthName.format(first)} ${first.getUTCFullYear()}`} className={cn("w-64 shrink-0 snap-start sm:w-auto", k > 1 && "sm:max-lg:hidden")}>
            <h2 className="text-lg font-bold">
              {monthName.format(first)} <span className="font-normal text-slate-300">{first.getUTCFullYear()}</span>
            </h2>
            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-sm">
              {["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"].map((d) => <span key={d} className="pb-1 text-xs text-slate-300">{d}</span>)}
              {Array.from({ length: days }, (_, i) => {
                const key = new Date(first.getTime() + i * DAY).toISOString().slice(0, 10);
                const ends = closing.get(key)?.length ?? 0;
                const starts = opening.get(key)?.length ?? 0;
                const cell = "grid aspect-square place-items-center rounded-full";
                const pos = i === 0 ? { gridColumnStart: blanks + 1 } : undefined;
                if (!ends && !starts)
                  return (
                    <span key={key} style={pos} aria-current={key === today ? "date" : undefined} className={cn(cell, key === today ? "font-bold text-white underline decoration-2 underline-offset-4" : key < today ? "text-slate-500" : "text-slate-200")}>
                      {i + 1}
                    </span>
                  );
                return (
                  <a
                    key={key}
                    href={`#gun-${ends ? "son" : "acilis"}-${key}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(`gun-${ends ? "son" : "acilis"}-${key}`)?.scrollIntoView({ behavior: "smooth" });
                    }}
                    style={pos}
                    aria-label={`${i + 1} ${monthName.format(first)}: ${[ends && `${ends} desteğin son günü`, starts && `${starts} destek açılıyor`].filter(Boolean).join(", ")}`}
                    className={cn(cell, "font-bold hover:outline-2 hover:outline-white focus-visible:outline-2 focus-visible:outline-white", ends ? "bg-accent text-white" : "text-white ring-2 ring-inset ring-accent-light")}
                  >
                    {i + 1}
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function DayGroup({ id, date, rows, today, opening }: { id: string; date: string; rows: Row[]; today: string; opening?: boolean }) {
  const days = Math.round((at(date).getTime() - at(today).getTime()) / DAY);
  const urgent = !opening && days <= 14;
  return (
    <li id={id} className="grid scroll-mt-6 gap-x-10 gap-y-3 border-t-2 border-slate-900 py-6 md:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="flex items-end gap-3 self-start md:sticky md:top-6 md:block">
        <strong className={cn("block text-6xl font-bold leading-[0.85] tracking-tight", urgent ? "text-accent" : "text-slate-900")}>{at(date).getUTCDate()}</strong>
        <p className="leading-snug md:mt-3">
          <span className="block font-semibold">
            {monthName.format(at(date))} {date.slice(0, 4) !== today.slice(0, 4) && date.slice(0, 4)}
          </span>
          <span className="block text-sm text-slate-600">{weekday.format(at(date))}</span>
          <span className={cn("block text-sm font-semibold", urgent ? "text-accent" : "text-slate-700")}>{days === 0 ? (opening ? "bugün açılıyor" : "bugün son gün") : `${days} gün ${opening ? "sonra açılıyor" : "kaldı"}`}</span>
        </p>
      </div>
      <ul className="divide-y divide-slate-200">
        {rows.map((r) => (
          <li key={r.p.code} className="grid gap-x-6 gap-y-1 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="text-sm text-slate-600">{r.p.institution}</p>
              <Link href={`/destekler/${r.p.slug}`} className="mt-0.5 block text-lg font-semibold leading-snug underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">{r.p.name}</Link>
              {(opening || r.p.max !== null) && (
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {[
                    opening && r.i.call!.closesAt && `${formatDay(r.i.call!.opensAt!)} ile ${formatFullDay(r.i.call!.closesAt)} arası`,
                    r.p.max !== null && `En fazla ${shortTL(r.p.max)}`,
                  ].filter(Boolean).join(". ")}
                </p>
              )}
              {r.i.call!.note && <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-slate-700">{r.i.call!.note}</p>}
            </div>
            <a href={googleCalendarUrl(r)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center self-start text-sm font-semibold underline underline-offset-4 sm:min-h-0">Takvimime ekle</a>
          </li>
        ))}
      </ul>
    </li>
  );
}

function Fold({ title, text, rows, note }: { title: string; text: string; rows: Row[]; note?: (r: Row) => string }) {
  if (rows.length === 0) return null;
  return (
    <details className="group border-t border-slate-300">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
        <span>
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <span className="text-sm text-slate-600">{text}</span>
        </span>
        <span className="flex shrink-0 items-center gap-3 font-semibold">
          {rows.length}
          <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-current transition-transform group-open:rotate-180" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 8 5 5 5-5" /></svg>
        </span>
      </summary>
      <ul className="gap-x-10 pb-8 sm:columns-2 lg:columns-3">
        {rows.map((r) => (
          <li key={r.p.code} className="break-inside-avoid py-2">
            <Link href={`/destekler/${r.p.slug}`} className="font-medium underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">{r.p.name}</Link>
            {note && <span className="block text-sm text-slate-600">{note(r)}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function CallCalendar({ programs, now }: { programs: PublicProgram[]; now: number }) {
  const rows: Row[] = programs.map((p) => ({ p, i: callInfo(p.calls, now) }));
  const of = (...s: string[]) => rows.filter((r) => s.includes(r.i.state));
  const open = of("open").filter((r) => r.i.call!.closesAt);
  const undated = of("open").filter((r) => !r.i.call!.closesAt);
  const upcoming = of("upcoming");
  const today = dayKey(new Date(now).toISOString());
  const closing = groupByDay(open, closeKey);
  const opening = groupByDay(upcoming, openKey);

  const download = () => {
    const url = URL.createObjectURL(new Blob([calendarFile([...open, ...upcoming], now)], { type: "text/calendar;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: "destek-takvimi.ics" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div>
      <PageBand title="Çağrı takvimi" lead={`Şu an ${of("open").length} çağrı açık, ${upcoming.length} çağrı açılmak üzere. Kurumlar tarihleri değiştirebilir.`}>
        <Months today={today} closing={new Map(closing)} opening={new Map(opening)} />
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-slate-200">
          <span className="flex items-center gap-2"><span className="size-4 rounded-full bg-accent" /> Son başvuru günü</span>
          <span className="flex items-center gap-2"><span className="size-4 rounded-full ring-2 ring-inset ring-accent-light" /> Açılış günü</span>
          <button type="button" onClick={download} className="min-h-11 rounded-lg px-4 font-semibold text-white ring-1 ring-inset ring-slate-400 hover:bg-slate-800 sm:ml-auto">
            Bütün tarihleri takvimime indir
          </button>
        </div>
      </PageBand>

      <section aria-labelledby="acik" className="mt-12">
        <h2 id="acik" className="mb-5 text-3xl font-bold tracking-tight">Açık çağrılar</h2>
        {closing.length === 0 ? <p className="text-slate-700">Şu an tarihli açık çağrı yok.</p> : <ul>{closing.map(([d, r]) => <DayGroup key={d} id={`gun-son-${d}`} date={d} rows={r} today={today} />)}</ul>}
      </section>

      <AdCard className="mt-6" title="Son güne sıkışmayın" text="Belgelerin toplanması ve proje dosyasının yazılması zaman alır. AR Danışmanlık dosyanızı hazırlar, süreci takip eder." />

      {opening.length > 0 && (
        <section aria-labelledby="yaklasan" className="mt-14">
          <h2 id="yaklasan" className="mb-5 text-3xl font-bold tracking-tight">Yakında açılacaklar</h2>
          <ul>{opening.map(([d, r]) => <DayGroup key={d} id={`gun-acilis-${d}`} date={d} rows={r} today={today} opening />)}</ul>
        </section>
      )}

      <div className="mt-14 border-b border-slate-300">
        <Fold title="Son tarihi ilan edilmeyenler" text="Başvuru açık, kapanış günü duyurulmadı." rows={undated} />
        <Fold title="Yeni dönemi beklenenler" text="Son dönemi kapandı ya da yeni tarihi henüz duyurulmadı." rows={of("closed", "unknown")} note={(r) => (r.i.call?.closesAt ? `Son dönem ${formatFullDay(r.i.call.closesAt)} tarihinde kapandı.` : "Dönem bilgisi kurumdan teyit edilmeli.")} />
        <Fold title="Her zaman açık olanlar" text="Belli bir dönemi yok, yıl boyunca başvurulur." rows={of("continuous")} />
      </div>
    </div>
  );
}
