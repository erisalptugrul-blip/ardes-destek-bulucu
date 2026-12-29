"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { AdCard } from "@/modules/consultancy/ArAd";
import { PageBand } from "@/modules/site/PageBand";
import { cn } from "@/shared/ui";
import { callInfo, callText, shortTL, SORTS, sortRows, SUPPORT_TYPE_LABEL, type PublicProgram, type Row, type SortKey } from "../public";
import { useSaved } from "../saved";
import { SaveButton } from "./SaveButton";

const lower = (s: string) => s.toLocaleLowerCase("tr");
const PAGE = 30;
const STATES = [
  { v: "", label: "Hepsi" },
  { v: "now", label: "Şimdi açık" },
  { v: "upcoming", label: "Açılacak" },
  { v: "closed", label: "Dönemi beklenen" },
  { v: "saved", label: "Kaydettiklerim" },
];

/** Adres satırındaki karşılıkları; süzülmüş liste paylaşılabilir, geri dönünce kaybolmaz */
const PARAM = { q: "ara", inst: "kurum", type: "tur", state: "durum", sort: "sirala", shown: "adet" } as const;
export type BrowserQuery = Partial<Record<(typeof PARAM)[keyof typeof PARAM], string>>;

function Deadline({ row }: { row: Row }) {
  const { state, days } = row.i;
  const urgent = state === "open" && days !== null && days <= 14;
  return (
    <span className="block">
      <span className={cn("font-semibold", urgent ? "text-accent" : state === "closed" || state === "unknown" ? "font-medium text-slate-600" : "text-slate-900")}>{callText(row.i)}</span>
      {state === "open" && !!days && <span className={cn("block text-sm", urgent ? "text-accent" : "text-slate-600")}>{days} gün kaldı</span>}
    </span>
  );
}

export function ProgramRow({ row }: { row: Row }) {
  const { p } = row;
  const types = p.supportTypes.map((t) => SUPPORT_TYPE_LABEL[t]).filter(Boolean);
  return (
    <li className="relative grid grid-cols-[minmax(0,1fr)_2.75rem] gap-x-4 gap-y-3 border-b border-slate-200 py-5 hover:bg-slate-50 md:grid-cols-[minmax(0,1fr)_10rem_10rem_2.75rem] md:gap-x-6 md:px-3">
      <div className="min-w-0">
        <p className="text-sm text-slate-600">{p.institution}</p>
        {/* Bağlantı bütün satırı kaplar; kaydet düğmesi üstte kalır */}
        <Link href={`/destekler/${p.slug}`} className="mt-0.5 block text-lg leading-snug underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-slate-900">
          <strong className="font-semibold">{p.name}</strong>
        </Link>
        <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-slate-700">{p.summary}</p>
      </div>
      <SaveButton code={p.code} name={p.name} className="relative z-10 -mr-3 -mt-2 text-slate-600 hover:bg-slate-200 hover:text-accent aria-pressed:text-accent md:order-last md:mr-0" />
      <div className="col-span-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 md:contents">
        <span className="block">
          <span className="font-semibold text-slate-900">{p.max !== null ? `En fazla ${shortTL(p.max)}` : types[0]}</span>
          {p.max !== null && <span className="block text-sm text-slate-600">{types.slice(0, 2).join(", ")}</span>}
        </span>
        <Deadline row={row} />
      </div>
    </li>
  );
}

export function ProgramBrowser({ programs, now, initial = {} }: { programs: PublicProgram[]; now: number; initial?: BrowserQuery }) {
  const saved = useSaved();
  const [f, setF] = useState(() => {
    // Geri dönüldüğünde sayfa önbellekten çizilir ve initial eski kalır; adres satırı her zaman günceldir
    const q: BrowserQuery = typeof location !== "undefined" && location.pathname === "/destekler" ? Object.fromEntries(new URLSearchParams(location.search)) : initial;
    return {
      q: q.ara ?? "",
      inst: q.kurum ?? "",
      type: q.tur ?? "",
      state: STATES.some((s) => s.v === q.durum) ? q.durum! : "",
      sort: (q.sirala && Object.keys(SORTS).includes(q.sirala) ? q.sirala : "onerilen") as SortKey,
      shown: Math.max(PAGE, Math.min(500, Math.floor(Number(q.adet)) || PAGE)),
    };
  });
  const set = (patch: Partial<typeof f>) => setF((s) => ({ ...s, shown: PAGE, ...patch }));

  useEffect(() => {
    if (location.pathname !== "/destekler") return; // tek dosyalık önizlemede adres değişmez
    const q = new URLSearchParams();
    for (const [k, name] of Object.entries(PARAM)) {
      const v = String(f[k as keyof typeof f]);
      if (v && v !== "onerilen" && v !== String(PAGE)) q.set(name, v);
    }
    history.replaceState(null, "", q.size ? `?${q}` : location.pathname);
  }, [f]);

  const institutions = [...new Set(programs.map((p) => p.institution))].sort((a, b) => a.localeCompare(b, "tr"));
  const types = [...new Set(programs.flatMap((p) => p.supportTypes))].filter((t) => SUPPORT_TYPE_LABEL[t]);
  const words = lower(f.q).split(/\s+/).filter(Boolean);
  const list = sortRows(
    programs
      .map((p) => ({ p, i: callInfo(p.calls, now) }))
      .filter(({ p, i }) => {
        const text = lower(`${p.name} ${p.summary} ${p.institution}`);
        const closed = i.state === "closed" || i.state === "unknown";
        return (
          words.every((w) => text.includes(w)) &&
          (!f.inst || p.institution === f.inst) &&
          (!f.type || p.supportTypes.includes(f.type)) &&
          (!f.state || (f.state === "now" ? i.state === "open" || i.state === "continuous" : f.state === "closed" ? closed : f.state === "saved" ? saved.codes.includes(p.code) : i.state === f.state))
        );
      }),
    f.sort,
  );
  const visible = list.slice(0, f.shown);
  const filtered = !!(f.q || f.inst || f.type || f.state);
  const select = "min-h-11 w-full min-w-0 rounded-lg bg-white px-3 text-base text-slate-900 ring-1 ring-inset ring-slate-300 focus:outline-2 focus:outline-slate-900";

  return (
    <div>
      <PageBand
        title="Destekler"
        lead={
          <>
            {programs.length} desteğin şartı, tutarı ve başvuru dönemi. Hangisinin size uyduğunu{" "}
            <Link href="/eslestir" className="font-semibold text-white underline underline-offset-4">formu doldurarak</Link> görün.
          </>
        }
      >
        <div className="relative mt-7 max-w-2xl">
          <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 fill-none stroke-slate-600" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="m13 13 4 4" />
          </svg>
          <input id="ara" type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Fuar, makine, Ar-Ge…" aria-label="Desteklerde ara" className="min-h-14 w-full rounded-xl bg-white pl-12 pr-4 text-lg text-slate-900 placeholder:text-slate-500 focus:outline-3 focus:outline-offset-2 focus:outline-accent-light" />
        </div>
      </PageBand>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Başvuru durumu" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {STATES.map((s) => (
            <button key={s.v} type="button" aria-pressed={f.state === s.v} onClick={() => set({ state: s.v })} className={cn("min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold", f.state === s.v ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-800 hover:bg-slate-200")}>
              {s.label}
              {s.v === "saved" && saved.codes.length > 0 && ` (${saved.codes.length})`}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 lg:w-[26rem]">
          <select id="kurum" value={f.inst} onChange={(e) => set({ inst: e.target.value })} aria-label="Kurum" className={select}>
            <option value="">Bütün kurumlar</option>
            {institutions.map((i) => <option key={i}>{i}</option>)}
          </select>
          <select id="tur" value={f.type} onChange={(e) => set({ type: e.target.value })} aria-label="Destek türü" className={select}>
            <option value="">Bütün türler</option>
            {types.map((t) => <option key={t} value={t}>{SUPPORT_TYPE_LABEL[t]}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-3">
        <p aria-live="polite" className="font-semibold">{list.length} destek</p>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          Sırala
          <select id="sirala" value={f.sort} onChange={(e) => set({ sort: e.target.value as SortKey })} className="min-h-11 rounded-lg bg-white px-2 text-sm font-semibold text-slate-900 ring-1 ring-inset ring-slate-300">
            {Object.entries(SORTS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
      </div>

      {list.length === 0 && (
        <div className="py-12 text-slate-800">
          <p className="text-lg font-semibold">{f.state === "saved" && saved.codes.length === 0 ? "Henüz destek kaydetmediniz" : "Bu seçimle destek bulunamadı"}</p>
          <p className="mt-1">{f.state === "saved" && saved.codes.length === 0 ? "Bir desteğin yanındaki yer imine basın, burada toplansın." : "Aramayı kısaltın ya da filtreleri kaldırın."}</p>
          {filtered && (
            <button type="button" className="mt-4 min-h-11 font-semibold underline underline-offset-4" onClick={() => set({ q: "", inst: "", type: "", state: "" })}>
              Filtreleri temizle
            </button>
          )}
        </div>
      )}
      <ul>
        {visible.map((row, k) => (
          <Fragment key={row.p.code}>
            <ProgramRow row={row} />
            {k === 7 && (
              <li className="border-b border-slate-200 py-6">
                <AdCard title="Hangisine başvuracağınıza karar veremediniz mi?" text="AR Danışmanlık şirketinizi inceler, size uygun desteği belirler ve başvuru dosyanızı hazırlar." />
              </li>
            )}
          </Fragment>
        ))}
      </ul>
      {list.length > visible.length && (
        <div className="mt-8 text-center">
          <button type="button" onClick={() => setF((s) => ({ ...s, shown: s.shown + PAGE }))} className="min-h-12 rounded-lg px-6 font-semibold text-slate-900 ring-1 ring-inset ring-slate-400 hover:bg-slate-100">
            {Math.min(PAGE, list.length - visible.length)} destek daha göster
          </button>
        </div>
      )}
    </div>
  );
}
