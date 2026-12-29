"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { companyProfileInputSchema } from "@/modules/matching/schemas";
import { cn } from "@/shared/ui";
import { toCountPayload, type ExtraFieldDef, type WizardState } from "../state";

/** Formdaki bilgilerle henüz elenmemiş destek sayısı. Yazma bitince (250 ms) sorar; hata olursa son sayı kalır. */
export function usePossibleCount(state: WizardState, step: number, extraFields: ExtraFieldDef[], initial: number | null = null) {
  const [count, setCount] = useState<number | null>(initial);
  const payload = JSON.stringify(toCountPayload(state, step, extraFields));
  useEffect(() => {
    const company = JSON.parse(payload) as unknown;
    if (!companyProfileInputSchema.safeParse(company).success) return; // yarım ya da hatalı alan
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/match/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ company }), signal: abort.signal });
        const body = (await res.json()) as { data?: { possible: number } };
        if (res.ok && body.data && !abort.signal.aborted) setCount(body.data.possible);
      } catch {
        // Sayaç yardımcı bilgidir; form onsuz da çalışır
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [payload]);
  return count;
}

/** Sayıyı eski değerinden yenisine akıtır */
function useTween(target: number | null) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (target === null) return;
    const start = from.current ?? target;
    const still = start === target || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - t0) / 600));
      const v = Math.round(start + (target - start) * (1 - (1 - t) ** 3));
      from.current = v;
      setShown(v);
      if (t < 1) id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [target]);
  return shown;
}

/** Ayçiçeği dizilimi: n nokta daireye eşit aralıkla yayılır, merkez sayıya kalır */
const spiral = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const r = 94 * Math.sqrt((i + n * 0.32) / (n * 1.32));
    const a = i * 2.399963;
    return [+(100 + r * Math.cos(a)).toFixed(1), +(100 + r * Math.sin(a)).toFixed(1)] as const;
  });

/** Kesişime (şirketin dairesine) yakın noktalar en son söner; küçük sapma düz bir çizgi oluşmasını önler. Sıra her çizimde aynıdır. */
const keepOrder = (points: readonly (readonly [number, number])[]) => {
  const rank = points.map(([x, y], i) => ({ i, d: Math.hypot(x - 44, y - 100) + ((i * 7919) % 40) })).sort((a, b) => a.d - b.d);
  const order: number[] = [];
  rank.forEach(({ i }, k) => (order[i] = k));
  return order;
};

/** Her nokta bir destektir; elenenler söner */
function Dots({ total, lit, className }: { total: number; lit: number; className?: string }) {
  const points = useMemo(() => spiral(total), [total]);
  const order = useMemo(() => keepOrder(points), [points]);
  const r = lit <= 12 ? 5 : 3.4;
  return (
    <svg viewBox="0 0 200 200" className={cn("absolute inset-0 size-full", className)}>
      {points.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={r} className={cn("transition-opacity duration-500 motion-reduce:transition-none", order[i] < lit ? "opacity-100" : "opacity-15")} />
      ))}
    </svg>
  );
}

/**
 * İki daire: şirket ve destekler. progress 0→1 arttıkça destek dairesi yaklaşır, içindeki sayı şirkete uyabilecek destek sayısıdır.
 * Konumlar dairenin kendi genişliğinin yüzdesidir; kesişim, şirket dairesinin içinden görünen açık renkli ikinci dairedir.
 */
export function MatchCircles({ count, progress, compact, total }: { count: number | null; progress: number; compact?: boolean; /** Bütün desteklerin sayısı; verilirse daireye nokta olarak dizilir */ total?: number }) {
  const shown = useTween(count);
  const move = "transition-transform duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none";
  const at = (x: number) => ({ transform: `translateX(${x}%)` });
  return (
    <div aria-hidden style={compact ? { marginRight: `${-2.4 * progress}rem` } : undefined} className={cn("relative aspect-[2.27] shrink-0 text-white transition-[margin] duration-700 motion-reduce:transition-none", compact ? "w-32 sm:w-40" : "w-[34rem] max-w-full text-lg")}>
      <div className={cn("absolute inset-y-0 left-0 aspect-square rounded-full isolate bg-accent", move)} style={at(127 - 70 * progress)}>
        {!compact && !!total && <Dots total={total} lit={count ?? total} className="fill-accent-light" />}
        <span className={cn("absolute inset-0 grid place-content-center text-center leading-tight", move)} style={at(20 * progress)}>
          {!compact && !!total && <span className="absolute inset-[27%] -z-10 rounded-full bg-accent" />}
          <strong data-count={count ?? ""} className={cn("block font-bold tracking-tight", compact ? "text-2xl" : "text-5xl")}>
            {shown}
          </strong>
          {!compact && "destek"}
        </span>
      </div>
      <div className={cn("absolute inset-y-0 left-0 aspect-square overflow-hidden rounded-full ring-inset ring-white", compact ? "ring-[1.5px]" : "ring-2")}>
        <div className={cn("absolute inset-0 rounded-full bg-accent-light", move)} style={at(127 - 70 * progress)}>
          {!compact && !!total && <Dots total={total} lit={count ?? total} className="fill-accent" />}
        </div>
        <span className={cn("absolute inset-0 grid place-items-center", move)} style={at(-20 * progress)}>
          {compact ? (
            <svg viewBox="0 0 24 24" className="size-5 fill-white">
              <path d="M4 21V5.5L13 3v5l7 2v11h-6v-4h-3v4H4Zm3-12h3V7H7v2Zm0 4h3v-2H7v2Zm0 4h3v-2H7v2Zm7-4h3v-2h-3v2Z" />
            </svg>
          ) : (
            "Şirketiniz"
          )}
        </span>
      </div>
    </div>
  );
}

const HINT: Record<number, string> = {
  1: "Yanıtladıkça size uymayanlar düşer.",
  2: "Yanıtladıkça size uymayanlar düşer.",
  3: "Planınızı işaretledikçe yenileri eklenir.",
  4: "Yanıtlarınız listeyi kesinleştirir.",
};

/** Form boyunca ekranın üstünde kalan sayaç */
export function MeterBar({ count, progress, step, className }: { count: number | null; progress: number; step: number; className?: string }) {
  return (
    <div className={cn("bleed sticky top-0 z-20 bg-slate-900 text-white", className)}>
      <div className="mx-auto flex min-h-22 max-w-2xl items-center gap-4 px-4 py-3 sm:px-6">
        <MatchCircles compact count={count} progress={progress} />
        <p className="min-w-0 leading-snug">
          <strong className="block text-base font-bold sm:text-lg">{progress > 0 ? "destek size uyabilir" : "destek arasından seçiyoruz"}</strong>
          <span className="block text-sm text-slate-200">{HINT[step]}</span>
        </p>
      </div>
    </div>
  );
}

/** Ekran okuyucular için sayaç duyurusu */
export function CountStatus({ count }: { count: number | null }) {
  return (
    <p role="status" className="sr-only">
      {count !== null && `Size uyabilecek ${count} destek var`}
    </p>
  );
}
