import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PrepGuide } from "@/modules/site/PrepGuide";
import { listPublicPrograms } from "@/modules/programs/queries";
import { PageSkeleton } from "@/shared/ui";

export const metadata: Metadata = { title: "Hazırlık rehberi", description: "Hangi belge ve kayıt kaç desteğin kapısını açıyor." };

async function Content() {
  await connection();
  return <PrepGuide programs={await listPublicPrograms(new Date())} />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
