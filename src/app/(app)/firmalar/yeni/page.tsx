import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { createCompany } from "@/modules/company/actions";
import { CompanyForm } from "@/modules/company/components/CompanyForm";
import { getFormOptions } from "@/modules/company/queries";
import { PageHeader, PageSkeleton } from "@/shared/ui";

export const metadata: Metadata = { title: "Yeni firma" };

async function Form() {
  await connection();
  const options = await getFormOptions();
  return <CompanyForm action={createCompany} options={options} submitLabel="Firmayı kaydet" />;
}

export default function NewCompanyPage() {
  return (
    <>
      <PageHeader
        title="Yeni firma"
        description="Ne kadar çok alan doldurursanız sonuç o kadar kesin olur. Boş bıraktığınız alanlar “bilgi eksik” olarak değerlendirilir."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Form />
      </Suspense>
    </>
  );
}
