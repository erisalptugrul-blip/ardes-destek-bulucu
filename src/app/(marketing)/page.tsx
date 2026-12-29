import { Suspense } from "react";
import { connection } from "next/server";
import { Landing, LandingFallback } from "@/modules/marketing/Landing";
import { getWizardOptions } from "@/modules/match-wizard/options";
import { listPublicPrograms } from "@/modules/programs/queries";

async function Content() {
  await connection();
  const now = new Date();
  const [options, programs] = await Promise.all([getWizardOptions(now), listPublicPrograms(now)]);
  return <Landing options={options} programCount={programs.length} />;
}

export default function Page() {
  return (
    <Suspense fallback={<LandingFallback />}>
      <Content />
    </Suspense>
  );
}
