"use client";

import type { ReactNode } from "react";

/** Telefonda sağ üstteki menü; bir bağlantıya dokununca kapanır */
export function MobileMenu({ children }: { children: ReactNode }) {
  return (
    <details className="relative sm:hidden" onKeyDown={(e) => e.key === "Escape" && (e.currentTarget.open = false)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg px-1.5 min-[400px]:px-3 text-sm font-semibold text-slate-900 hover:bg-slate-100 [&::-webkit-details-marker]:hidden">
        Menü
        <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M3 5.5h14M3 10h14M3 14.5h14" />
        </svg>
      </summary>
      <nav
        aria-label="Telefon menüsü"
        className="absolute right-0 top-full z-30 mt-1 grid w-52 rounded-xl bg-white p-2 text-base font-medium shadow-lg ring-1 ring-slate-200"
        onClick={(e) => (e.target as HTMLElement).closest("a") && ((e.currentTarget.parentElement as HTMLDetailsElement).open = false)}
      >
        {children}
      </nav>
    </details>
  );
}
