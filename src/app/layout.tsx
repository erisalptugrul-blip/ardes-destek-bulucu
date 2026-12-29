import type { Metadata } from "next";
import { SITE } from "@/modules/site/config";
import { SiteFooter, SiteHeader } from "@/modules/site/SiteChrome";
import { siteUrl } from "@/modules/site/url";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  openGraph: { siteName: SITE.name, locale: "tr_TR", type: "website", images: [{ url: "/og.png", width: 1200, height: 630, alt: "Şirketinize uygun devlet desteklerini öğrenin" }] },
  title: { default: `${SITE.name} · ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: "Formu doldurun, şirketinize uyan devlet desteklerini, hibeleri ve teşvikleri görün.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
