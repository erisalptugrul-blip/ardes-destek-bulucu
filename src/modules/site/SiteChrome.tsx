import Link from "next/link";
import type { ReactNode } from "react";
import { CONSULTANCY } from "@/modules/consultancy/config";
import { NAV, SITE } from "./config";
import { Wordmark } from "./Logo";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";

const ext = { target: "_blank", rel: "sponsored noopener noreferrer" };

function MenuLinks() {
  const item = "inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 text-slate-700 hover:bg-slate-100 hover:text-slate-900";
  return (
    <>
      {NAV.map((n) => (
        <NavLink key={n.href} href={n.href} className={item}>
          {n.label}
        </NavLink>
      ))}
      <a href={CONSULTANCY.contactUrl} {...ext} className={item}>
        Danışmana sor
      </a>
    </>
  );
}

/** Solda logo, en sağda menü; telefonda menü sağdaki düğmeye toplanır */
export function SiteHeader() {
  return (
    <header className="border-b border-slate-200 bg-white print:hidden">
      <div className="flex min-h-16 items-center gap-1 px-3 min-[400px]:gap-2 min-[400px]:px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label={SITE.name} className="mr-auto grid shrink-0 gap-1 text-slate-900">
          <Wordmark className="h-[1.35rem] w-auto min-[400px]:h-[1.6rem]" />
          <span className="text-[0.8rem] font-semibold leading-none text-slate-700">Destek Bulucu</span>
        </Link>
        <Link href="/eslestir" className="header-cta inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-accent px-3 min-[400px]:px-4 text-sm font-semibold text-white hover:bg-accent-strong sm:max-md:hidden">
          Formu doldur
        </Link>
        <nav aria-label="Ana menü" className="-mr-2.5 hidden gap-1 text-sm font-medium sm:flex">
          <MenuLinks />
        </nav>
        <MobileMenu>
          <MenuLinks />
        </MobileMenu>
      </div>
    </header>
  );
}

export function SiteFooter({ extra }: { extra?: ReactNode }) {
  return (
    <footer className="border-t border-slate-200 bg-white print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 text-sm leading-relaxed text-slate-700 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="max-w-xl space-y-4">
          <strong className="block text-base text-slate-900">{SITE.name}</strong>
          <p>
            Bu site bir kamu kurumuna ait değildir. Başvuru danışmanlığını iş ortağımız{" "}
            <a href={CONSULTANCY.siteUrl} {...ext} className="underline underline-offset-4">
              {CONSULTANCY.name}
            </a>{" "}
            verir. Sonuçlar ön değerlendirmedir; nihai karar ilgili kurumundur.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/hazirlik" className="underline underline-offset-4">
              Hazırlık rehberi
            </Link>
            <Link href="/kvkk" className="underline underline-offset-4">
              Kişisel verileriniz
            </Link>
            {extra}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:gap-1.5">
          <span className="font-medium text-slate-700">Geliştiren</span>
          {/* eslint-disable-next-line @next/next/no-img-element -- küçük, hazır boyutlandırılmış dosya */}
          <img src="/satt-logo.webp" alt={SITE.madeBy} width={528} height={484} loading="lazy" className="h-auto w-32" />
        </div>
      </div>
    </footer>
  );
}
