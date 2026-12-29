import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CONSENT_VERSION, dataController } from "@/modules/leads/config";
import { PrivacyNotice } from "@/modules/leads/PrivacyNotice";
import { PageSkeleton } from "@/shared/ui";

export const metadata: Metadata = { title: "Kişisel verileriniz", description: "Formda verdiğiniz bilgilerin nasıl kullanıldığı ve haklarınız." };

async function Content() {
  await connection(); // .env değeri derleme anında değil, istek anında okunur
  return <PrivacyNotice controller={dataController()} version={CONSENT_VERSION} />;
}

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
