import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { ProgramBrowser, type BrowserQuery } from "@/modules/programs/components/ProgramBrowser";
import { listPublicPrograms } from "@/modules/programs/queries";
import { PageSkeleton } from "@/shared/ui";

export const metadata: Metadata = { title: "Destekler", description: "Devlet desteklerini kuruma, türe ve başvuru durumuna göre filtreleyin.", alternates: { canonical: "/destekler" } };

async function Content({ searchParams }: { searchParams: PageProps<"/destekler">["searchParams"] }) {
  await connection();
  const query = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => typeof v === "string")) as BrowserQuery;
  const now = new Date();
  return <ProgramBrowser programs={await listPublicPrograms(now)} now={now.getTime()} initial={query} />;
}

export default function Page({ searchParams }: PageProps<"/destekler">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
