"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { cn } from "@/shared/ui";

interface Props {
  href: string;
  className?: string;
  children: ReactNode;
}

function Marked({ href, className, children }: Props) {
  const path = usePathname();
  const here = path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={here ? "page" : undefined} className={cn(className, here && "font-bold text-slate-900 underline decoration-accent decoration-[3px] underline-offset-8")}>
      {children}
    </Link>
  );
}

/** Bulunulan sayfanın bağlantısı işaretli durur. Adresi değişken sayfalarda önce düz bağlantı çizilir. */
export function NavLink(p: Props) {
  return (
    <Suspense fallback={<Link href={p.href} className={p.className}>{p.children}</Link>}>
      <Marked {...p} />
    </Suspense>
  );
}
