import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { ProfileWizard, WizardSkeleton } from "@/modules/match-wizard/components/ProfileWizard";
import { getWizardOptions } from "@/modules/match-wizard/options";

export const metadata: Metadata = {
  title: "Size özel destek formu",
  description: "Formu doldurun, şirketinize uyan hibe ve teşvikleri birlikte çıkaralım.",
};

async function Wizard() {
  await connection();
  return <ProfileWizard options={await getWizardOptions(new Date())} />;
}

export default function MatchWizardPage() {
  return (
    <Suspense fallback={<WizardSkeleton />}>
      <Wizard />
    </Suspense>
  );
}
