import type { ReactNode } from "react";

/** Sayfaların ortak lacivert başlık bandı */
export function PageBand({ title, lead, children }: { title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="bleed -mt-10 bg-slate-900 text-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="max-w-4xl text-4xl font-bold leading-[1.06] tracking-tight sm:text-5xl">{title}</h1>
        {lead && <p className="mt-3 max-w-2xl text-lg leading-relaxed text-pretty text-slate-200">{lead}</p>}
        {children}
      </div>
    </div>
  );
}
