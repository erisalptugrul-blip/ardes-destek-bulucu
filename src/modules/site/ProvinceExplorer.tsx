"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdCard } from "@/modules/consultancy/ArAd";
import type { MatchResponse } from "@/modules/matching/schemas";
import { callInfo, callText, shortTL, type PublicProgram } from "@/modules/programs/public";
import { cn } from "@/shared/ui";
import agencies from "../../../prisma/data/agencies.json";
import { PageBand } from "./PageBand";
import map from "./turkey-map.json";

export interface ProvinceItem {
  code: string;
  name: string;
  region: number;
}

/** Tek yönlü ton: bölge numarası (destek) arttıkça açılır */
const FILL = ["", "#3b4f78", "#5f4c74", "#86486e", "#ab4a6b", "#d0708a", "#f2a5b7"];

function TurkeyMap({ provinces, code, onPick }: { provinces: ProvinceItem[]; code: string; onPick: (code: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const region = new Map(provinces.map((p) => [p.code, p.region]));
  const label = map.provinces.find((p) => p.code === (hover ?? code))!;
  const picked = map.provinces.find((p) => p.code === code)!;
  // Klavye ve ekran okuyucu için aynı seçim yandaki listeden yapılır
  return (
    <svg viewBox="14 134 1024 462" className="w-full" aria-hidden onPointerLeave={() => setHover(null)}>
      <g>
        {map.provinces.map((p) => (
          <path key={p.code} data-il={p.code} d={p.d} fill={FILL[region.get(p.code) ?? 1]} stroke="#0f2147" strokeWidth="1.5" strokeLinejoin="round" className="cursor-pointer hover:brightness-125" onPointerEnter={(e) => e.pointerType === "mouse" && setHover(p.code)} onClick={() => onPick(p.code)} />
        ))}
        <path d={picked.d} fill="#fff" stroke="#fff" strokeWidth="3" strokeLinejoin="round" className="pointer-events-none" />
        <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle" className="pointer-events-none text-[26px] font-bold" fill={label.code === code ? "#0f2147" : "#fff"} stroke={label.code === code ? "#fff" : "#0f2147"} strokeWidth="7" paintOrder="stroke" strokeLinejoin="round">
          {label.name}
        </text>
      </g>
    </svg>
  );
}

export function ProvinceExplorer({ provinces, investmentSlug, programs }: { provinces: ProvinceItem[]; investmentSlug: string; programs: PublicProgram[] }) {
  const [code, setCode] = useState("22");
  const [now] = useState(() => Date.now());
  const [loaded, setLoaded] = useState<{ code: string; benefits: { name: string; note: string | null }[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const p = provinces.find((x) => x.code === code)!;
  const agency = agencies.agencies.find((a) => a.provinces.includes(p.name));
  const neighbours = agency?.provinces.filter((n) => n !== p.name) ?? [];
  const local = programs.filter((x) => x.provinces?.includes(code)).sort((a, b) => a.provinces!.length - b.provinces!.length);

  // İle göre destek süreleri kodda durmaz; kural motorundan sorulur.
  useEffect(() => {
    const ctl = new AbortController();
    fetch("/api/match", { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ company: { provinceCode: code } }) })
      .then((r) => r.json() as Promise<{ data?: MatchResponse }>)
      .then((b) => {
        const r = b.data?.results.find((x) => x.program.slug === investmentSlug);
        if (r) setLoaded({ code, benefits: r.benefits.map(({ name, note }) => ({ name, note })) });
        setFailed(!r);
      })
      .catch(() => !ctl.signal.aborted && setFailed(true));
    return () => ctl.abort();
  }, [code, investmentSlug]);
  const benefits = loaded?.code === code ? loaded.benefits : null;

  return (
    <div>
      <PageBand title="İlinizde neler var?" lead="Yatırım teşvikleri ilin bölgesine göre değişir. 6. bölgeye yaklaştıkça destek süresi uzar.">
        <div className="mt-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div className="w-full sm:w-72">
            <label htmlFor="il" className="text-sm font-medium text-slate-200">İl seçin ya da haritada dokunun</label>
            <select id="il" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1.5 min-h-12 w-full rounded-lg bg-white px-3 text-base font-semibold text-slate-900">
              {provinces.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
            </select>
          </div>
          <ol aria-label="Teşvik bölgeleri" className="grid w-full grid-cols-6 gap-1 text-sm sm:w-[27rem]">
            {[1, 2, 3, 4, 5, 6].map((r) => (
              <li key={r} className={cn("text-center", r === p.region ? "font-bold text-white" : "text-slate-200")}>
                <span className={cn("mb-1.5 block h-3 rounded-sm", r === p.region && "outline-2 outline-offset-2 outline-white")} style={{ background: FILL[r] }} />
                {r}<span className="max-sm:sr-only">. bölge</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-6">
          <TurkeyMap provinces={provinces} code={code} onPick={setCode} />
        </div>
      </PageBand>

      <section aria-live="polite" aria-labelledby="il-adi" className="mt-10 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <h2 id="il-adi" className="text-4xl font-bold tracking-tight sm:text-5xl">{p.name}</h2>
          <p className="mt-1 text-xl font-semibold text-accent">{p.region}. teşvik bölgesi</p>
          <h3 className="mt-7 text-xl font-bold tracking-tight">Yatırım teşvik belgesiyle</h3>
          <ul className="mt-3 min-h-40 border-t border-slate-200">
            {benefits ? (
              benefits.map((b) => (
                <li key={b.name} className="border-b border-slate-200 py-3">
                  <strong className="font-semibold">{b.name}</strong>
                  {b.note && <span className="block text-sm leading-relaxed text-slate-700">{b.note}</span>}
                </li>
              ))
            ) : (
              <li className="py-3 text-slate-700">{failed ? "Destekler şu an yüklenemedi. Sayfayı yenileyip tekrar deneyin." : "Yükleniyor…"}</li>
            )}
          </ul>
          <Link href={`/destekler/${investmentSlug}`} className="mt-5 inline-block font-semibold underline underline-offset-4">Şartları gör</Link>
        </div>
        <div className="space-y-8">
          {local.length > 0 && (
            <div>
              <h3 className="text-xl font-bold tracking-tight">Yalnızca belli illere açık destekler</h3>
              <ul className="mt-3 border-t border-slate-200">
                {local.map((x) => (
                  <li key={x.code} className="border-b border-slate-200 py-3">
                    <Link href={`/destekler/${x.slug}`} className="font-semibold underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">{x.name}</Link>
                    <span className="block text-sm text-slate-700">
                      {callText(callInfo(x.calls, now))}
                      {x.max !== null && `, en fazla ${shortTL(x.max)}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {agency && (
            <div>
              <h3 className="text-xl font-bold tracking-tight">{agency.name}</h3>
              <p className="mt-2 leading-relaxed text-slate-700">
                İlinizin kalkınma ajansı{neighbours.length > 0 ? `. ${neighbours.join(", ")} ile aynı bölgede` : ""}. Ajans çağrıları yıl içinde ayrı ayrı açılır, kendi duyurularından takip edilir.
              </p>
            </div>
          )}
          <AdCard title={`${p.name} için yatırım planınız mı var?`} text="AR Danışmanlık teşvik belgesi başvurunuzu hazırlar ve süreci takip eder." programCode="YTB" />
        </div>
      </section>
    </div>
  );
}
