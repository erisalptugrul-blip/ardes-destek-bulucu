"use client";

import Link from "next/link";
import { useState } from "react";
import { ConsultancyBox } from "@/modules/consultancy/ConsultancyBox";
import { buttonClass, cn } from "@/shared/ui";
import { groupBy } from "@/shared/utils/group";
import { formatTL } from "@/shared/utils/format";
import { googleCalendarUrl } from "../calendar-links";
import { callInfo, callText, formatFullDay, shortTL, SUPPORT_TYPE_LABEL, topAmount, type PublicCall, type PublicProgram } from "../public";
import { ProgramRow } from "./ProgramBrowser";
import { SaveButton } from "./SaveButton";
import { ShareLinks } from "./ShareLinks";

export type ConditionView =
  | { type: "rule"; label: string; severity: string; /** Etiketin söylemediği ayrıntı (sınır, liste…) */ detail: string | null }
  | { type: "group"; label: string | null; any: boolean; severity: string; children: ConditionView[] };

export interface ProgramView {
  code: string;
  slug: string;
  name: string;
  summary: string;
  institution: string;
  supportTypes: string[];
  verified: boolean;
  calls: PublicCall[];
  benefits: { name: string; rate: number | null; min: number | null; max: number | null; notes: string | null; conditional: boolean }[];
  conditions: ConditionView[];
  documents: { name: string; mandatory: boolean; conditional: boolean; whereToGet: string | null }[];
  sources: { title: string; url: string | null; accessedAt: string | null }[];
  legislationRef: string | null;
  officialUrl: string | null;
}

const SEVERITY: Record<string, string | null> = { BLOCKING: null, FIXABLE: "Sonradan tamamlanabilir", SCORING: "Zorunlu değil, öncelik kazandırır" };

/** Başlığı olan, içinde yalnız basit şartlar bulunan "hepsi" grubu tek satırda okunur */
const plainAnd = (n: Extract<ConditionView, { type: "group" }>) => !n.any && !!n.label && n.children.every((c) => c.type === "rule");
/** "En az 6 milyon TL yatırım" yazan etiketin altında "Planlanan yatırım en az 6.000.000 TL" tekrar olur */
const repeats = (label: string, detail: string) => /\d/.test(label) && /^(Planlanan yatırım|Yatırım teşvik bölgesi)/.test(detail);

function Conditions({ items, any }: { items: ConditionView[]; any?: boolean }) {
  return (
    <ul>
      {items.map((n, i) => (
        <li key={i} className={cn("relative py-3", i > 0 && !any && "border-t border-slate-200")}>
          {any && i > 0 && <span className="-mt-2 mb-2 flex items-center gap-3 text-sm font-semibold text-accent after:h-px after:flex-1 after:bg-slate-200">ya da</span>}
          {n.type === "rule" ? (
            <>
              <span className="font-semibold text-slate-900">{n.label}</span>
              {n.detail && !repeats(n.label, n.detail) && <span className="mt-0.5 block text-sm leading-relaxed text-slate-700">{n.detail}</span>}
              {SEVERITY[n.severity] && <span className="mt-0.5 block text-sm text-slate-600">{SEVERITY[n.severity]}</span>}
            </>
          ) : (
            <>
              <p className="font-semibold text-slate-900">
                {n.label ?? (n.any ? "Şunlardan biri" : "Şunların hepsi")}
                {n.label && n.any && <span className="font-normal text-slate-600"> (biri yeterli)</span>}
              </p>
              {SEVERITY[n.severity] && <p className="text-sm text-slate-600">{SEVERITY[n.severity]}</p>}
              {plainAnd(n) ? (
                <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{n.children.map((c, k) => (k > 0 ? c.label!.replace(/^En /, "en ") : c.label)).join(" ve ")}</p>
              ) : (
                <div className="mt-1 border-l-2 border-slate-300 pl-4">
                  <Conditions items={n.children} any={n.any} />
                </div>
              )}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

type Benefit = ProgramView["benefits"][number];
const REGION_NOTE = /^(\d)\. bölgedeki yatırımlar için\.$/;

/** "… desteği – 2 yıl / 3. bölgedeki yatırımlar için." gibi bölge bölge tekrar eden kalemleri tek tabloda toplar */
function splitRegions(benefits: Benefit[]) {
  const parsed = benefits.map((b) => ({ b, region: REGION_NOTE.exec(b.notes ?? "")?.[1], parts: b.name.split(" – ") }));
  const groups = groupBy(parsed.filter((x) => x.region && x.parts.length === 2), (x) => x.parts[0]);
  const tables = [...groups].filter(([, rows]) => rows.length >= 3).map(([title, rows]) => ({ title, rows: rows.map((x) => ({ region: x.region!, value: x.parts[1] })) }));
  const inTable = new Set(tables.map((t) => t.title));
  return { tables, rest: parsed.filter((x) => !(x.region && inTable.has(x.parts[0]))).map((x) => x.b) };
}

const amount = (b: Benefit) =>
  b.max === null ? null : `${b.rate ? `Oran %${Math.round(b.rate * 100)}, ` : ""}${b.rate || b.min !== b.max ? "en fazla " : ""}${formatTL(b.max)}`;

/** Destek sayfası; site ve önizleme aynı bileşeni kullanır */
export function ProgramDetailView({ p, similar }: { p: ProgramView; similar: PublicProgram[] }) {
  const [now] = useState(() => Date.now());
  const info = callInfo(p.calls, now);
  const h2 = "text-2xl font-bold tracking-tight text-slate-900";
  const types = p.supportTypes.map((t) => SUPPORT_TYPE_LABEL[t]).filter(Boolean);
  const max = topAmount(p.benefits);
  const { tables, rest } = splitRegions(p.benefits);
  const dated = (info.state === "open" && info.call?.closesAt) || info.state === "upcoming";
  const row = { p: { name: p.name } as PublicProgram, i: info };
  const action = "text-sm font-semibold text-white ring-1 ring-inset ring-slate-400 hover:bg-slate-800";
  return (
    <article>
      <div className="bleed -mt-10 bg-slate-900 text-white">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-5 sm:px-6 sm:pb-12">
          <Link href="/destekler" className="inline-flex min-h-11 items-center text-sm text-slate-200 underline underline-offset-4 hover:text-white">
            Bütün destekler
          </Link>
          <p className="mt-4 text-slate-200">{p.institution}</p>
          <h1 className="mt-1 max-w-4xl text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl">{p.name}</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-200">{p.summary}</p>
          <dl className="mt-8 grid gap-x-10 gap-y-5 border-t border-slate-600 pt-6 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-slate-200">Tutar</dt>
              <dd className="mt-1 text-xl font-bold leading-snug sm:text-2xl">{max !== null ? `En fazla ${shortTL(max)}` : "Aşağıdaki kalemlere göre"}</dd>
            </div>
            <div>
              <dt className="text-sm text-slate-200">Başvuru</dt>
              <dd className="mt-1 text-xl font-bold leading-snug sm:text-2xl">
                {callText(info)}
                {info.state === "open" && !!info.days && <span className="block text-base font-semibold text-accent-light">{info.days} gün kaldı</span>}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-slate-200">Tür</dt>
              <dd className="mt-1 text-lg font-semibold leading-snug">{types.join(", ")}</dd>
            </div>
          </dl>
          <div className="mt-7 flex flex-wrap gap-2">
            <SaveButton code={p.code} name={p.name} labelled className={cn(action, "px-4")} />
            <ShareLinks className={cn(action, "inline-flex min-h-11 items-center rounded-lg px-4")} title={p.name} text={`${p.name} (${p.institution}): ${p.summary}`} path={`/destekler/${p.slug}`} />
            {dated && (
              <a href={googleCalendarUrl(row)} target="_blank" rel="noopener noreferrer" className={cn(action, "inline-flex min-h-11 items-center rounded-lg px-4")}>
                Takvimime ekle
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-16">
        <aside aria-label="Başvuru bilgisi" className="space-y-4 self-start lg:sticky lg:top-6 lg:order-2">
          <section aria-labelledby="basvuru" className="rounded-2xl bg-slate-100 p-5">
            <h2 id="basvuru" className="text-lg font-bold">
              Bu destek size uyuyor mu?
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">Formu doldurun, şartları şirketinizin bilgileriyle karşılaştıralım.</p>
            <Link href="/eslestir" className={buttonClass("primary", "mt-4 w-full")}>
              Bana uygun mu?
            </Link>
          </section>
          <ConsultancyBox programCode={p.code} />
        </aside>

        <div className="space-y-12 lg:order-1">
          {(info.call?.note || (info.call?.opensAt && info.call.closesAt)) && (
            <section aria-labelledby="donem">
              <h2 id="donem" className={h2}>
                Başvuru
              </h2>
              {info.call.opensAt && info.call.closesAt && (
                <p className="mt-3 text-lg font-semibold">
                  {formatFullDay(info.call.opensAt)} – {formatFullDay(info.call.closesAt)}
                </p>
              )}
              {info.call.note && <p className="mt-1 max-w-[70ch] leading-relaxed text-slate-700">{info.call.note}</p>}
            </section>
          )}
          {p.benefits.length > 0 && (
            <section aria-labelledby="kalemler">
              <h2 id="kalemler" className={h2}>
                Ne alırsınız?
              </h2>
              <ul className="mt-4 border-t-2 border-slate-900">
                {rest.map((b) => (
                  <li key={b.name} className="grid gap-x-8 gap-y-1 border-b border-slate-200 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <h3 className="font-semibold text-slate-900">
                      {b.name}
                      {b.conditional && <span className="font-normal text-slate-600"> (duruma bağlı)</span>}
                    </h3>
                    {amount(b) && <p className="font-bold text-slate-900 first-letter:uppercase sm:text-right">{amount(b)}</p>}
                    {b.notes && <p className="max-w-[70ch] leading-relaxed text-slate-700 sm:col-span-2">{b.notes}</p>}
                  </li>
                ))}
                {tables.map((t) => (
                  <li key={t.title} className="border-b border-slate-200 py-4">
                    <h3 className="font-semibold text-slate-900">{t.title}</h3>
                    <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2 text-center">
                      {t.rows.map((r) => (
                        <div key={r.region} className="flex flex-col-reverse rounded-lg bg-slate-100 px-2 py-3">
                          <dt className="text-sm text-slate-700">{r.region}. bölge</dt>
                          <dd className="text-lg font-bold">{r.value}</dd>
                        </div>
                      ))}
                    </dl>
                    <Link href="/iller" className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">İlimin bölgesini gör</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="sartlar" data-testid="sartlar">
            <h2 id="sartlar" className={h2}>
              Şartlar
            </h2>
            <div className="mt-4 border-y-2 border-b border-slate-900 border-b-slate-200">
              {p.conditions.length > 0 ? <Conditions items={p.conditions} /> : <p className="py-3 text-slate-700">Bu desteğin şartları güncelleniyor.</p>}
            </div>
          </section>
          {p.documents.length > 0 && (
            <section aria-labelledby="belgeler">
              <h2 id="belgeler" className={h2}>
                Hazırlanacak belgeler
              </h2>
              <ul className="mt-4 grid gap-x-10 border-t-2 border-slate-900 sm:grid-cols-2">
                {p.documents.map((d) => (
                  <li key={d.name} className="border-b border-slate-200 py-3">
                    <span className="font-medium">{d.name}</span>
                    {(d.conditional || !d.mandatory) && <span className="text-slate-600"> ({d.conditional ? "duruma bağlı" : "isteğe bağlı"})</span>}
                    {d.whereToGet && <span className="block text-sm text-slate-600">{d.whereToGet}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="kaynaklar">
            <h2 id="kaynaklar" className={h2}>
              Kaynaklar
            </h2>
            {!p.verified && (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-700">
                Bilgileri aşağıdaki kaynaklardan derledik, henüz uzman onayından geçmedi. Başvurudan önce kurumun güncel duyurusunu kontrol edin.
              </p>
            )}
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              {p.sources.map((s) => (
                <li key={s.title + s.url}>
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-words underline underline-offset-4 hover:text-slate-900">
                      {s.title}
                    </a>
                  ) : (
                    s.title
                  )}
                  {s.accessedAt && <span className="text-slate-600"> ({formatFullDay(s.accessedAt)})</span>}
                </li>
              ))}
            </ul>
            {p.legislationRef && <p className="mt-3 text-sm text-slate-700">Dayanak: {p.legislationRef}</p>}
            {p.officialUrl && (
              <a href={p.officialUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-slate-900 underline underline-offset-4">
                Kurumun sayfasını aç
              </a>
            )}
          </section>
        </div>
      </div>

      {similar.length > 0 && (
        <section aria-labelledby="benzer" className="mt-16">
          <h2 id="benzer" className={h2}>
            Bunlara da bakın
          </h2>
          <ul className="mt-4 border-t-2 border-slate-900">
            {similar.map((x) => <ProgramRow key={x.code} row={{ p: x, i: callInfo(x.calls, now) }} />)}
          </ul>
        </section>
      )}
    </article>
  );
}
