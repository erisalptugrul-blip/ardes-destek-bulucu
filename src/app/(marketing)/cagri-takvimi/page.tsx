import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CallCalendar } from "@/modules/programs/components/CallCalendar";
import { listPublicPrograms } from "@/modules/programs/queries";
import { PageSkeleton } from "@/shared/ui";

export const metadata: Metadata = { title: "Çağrı takvimi", description: "Açık, yaklaşan ve kapanan destek çağrılarının son başvuru tarihleri." };

async function Content() {
  await connection();
  const now = new Date().getTime();
  return <CallCalendar programs={await listPublicPrograms(new Date())} now={now} />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
