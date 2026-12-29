import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminGate } from "@/modules/admin/components/AdminGate";

export const metadata: Metadata = { robots: { index: false } };

/** Kayıtlı firmaların vergi no, ciro gibi bilgileri vardır; yalnızca yönetici görebilir. */
export default function CompaniesLayout({ children }: { children: ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
