import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { updateCompany } from "@/modules/company/actions";
import { CompanyForm } from "@/modules/company/components/CompanyForm";
import { companyToFormDefaults } from "@/modules/company/form-defaults";
import { getCompany, getFormOptions } from "@/modules/company/queries";
import { PageHeader, PageSkeleton } from "@/shared/ui";

async function EditForm({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  const [company, options] = await Promise.all([getCompany(companyId), getFormOptions()]);
  if (!company) notFound();
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`/firmalar/${company.id}`} className="hover:underline">
            ← {company.legalName}
          </Link>
        }
        title="Profili düzenle"
      />
      <CompanyForm
        action={updateCompany.bind(null, company.id)}
        options={options}
        defaults={companyToFormDefaults(company)}
        submitLabel="Değişiklikleri kaydet"
      />
    </>
  );
}

export default function EditCompanyPage({ params }: PageProps<"/firmalar/[companyId]/duzenle">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditForm params={params} />
    </Suspense>
  );
}
