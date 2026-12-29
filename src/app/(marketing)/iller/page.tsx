import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getFormOptions } from "@/modules/company/queries";
import { listPublicPrograms } from "@/modules/programs/queries";
import { loadFactReferences } from "@/modules/matching/service";
import { ProvinceExplorer } from "@/modules/site/ProvinceExplorer";
import { PageSkeleton } from "@/shared/ui";

export const metadata: Metadata = { title: "İllere göre teşvik bölgeleri", description: "81 ilin yatırım teşvik bölgesi, destek süreleri ve kalkınma ajansı." };

async function Content() {
  await connection();
  const [options, refs, programs] = await Promise.all([getFormOptions(), loadFactReferences(new Date()), listPublicPrograms(new Date())]);
  const provinces = options.provinces.map((p) => ({ ...p, region: refs.regionByProvince[p.code] ?? 0 })).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  return <ProvinceExplorer programs={programs} provinces={provinces} investmentSlug="yatirim-tesvik-belgesi-9903" />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
