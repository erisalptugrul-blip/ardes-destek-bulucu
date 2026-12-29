import type { AnchorHTMLAttributes } from "react";

declare const STATIC_SITE: boolean;

// next/link yerine. Sunucusuz sitede sayfalar "#/destekler" adresleriyle açılır; önizlemede değişim bellekte yapılır.
export default function Link({ href, onClick, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  if (STATIC_SITE) return <a {...p} href={`#${href}`} onClick={onClick} />;
  return (
    <a
      {...p}
      href="#"
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
        window.dispatchEvent(new CustomEvent("preview:go", { detail: href }));
      }}
    />
  );
}
