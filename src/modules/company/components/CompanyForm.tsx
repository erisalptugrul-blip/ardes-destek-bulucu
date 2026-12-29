"use client";

import { useActionState, type ReactNode } from "react";
import { Button, cn } from "@/shared/ui";
import { LEGAL_FORMS, type CompanyFormState } from "../schema";

type Options = {
  provinces: { code: string; name: string }[];
  naceGroups: { section: string; title: string; codes: { code: string; title: string }[] }[];
  extraFields: { key: string; label: string; dataType: string; unit: string | null; description: string | null; enumValues: string[] | null }[];
};

type Props = {
  action: (prev: CompanyFormState, formData: FormData) => Promise<CompanyFormState>;
  options: Options;
  defaults?: Record<string, string>;
  submitLabel: string;
};

const input =
  "block w-full rounded-lg border-0 bg-white px-3 py-2 text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-slate-900 sm:text-sm";

function Field({ label, name, hint, error, children, className }: { label: string; name: string; hint?: ReactNode; error?: string[]; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="block text-sm font-medium text-slate-800">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error?.length ? (
        <p className="mt-1 text-sm text-rose-700" id={`${name}-error`}>
          {error[0]}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

function TriSelect({ name, defaultValue }: { name: string; defaultValue?: string }) {
  return (
    <select id={name} name={name} defaultValue={defaultValue ?? ""} className={input}>
      <option value="">Bilinmiyor / belirtmek istemiyorum</option>
      <option value="true">Evet</option>
      <option value="false">Hayır</option>
    </select>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-8 gap-y-6 border-b border-slate-200 pb-10 md:grid-cols-3">
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 md:col-span-2">{children}</div>
    </section>
  );
}

export function CompanyForm({ action, options, defaults = {}, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = { ...defaults, ...state.values };
  const e = state.errors ?? {};
  const aria = (name: string) =>
    e[name]?.length ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {};

  return (
    <form action={formAction} className="space-y-10">
      {Object.keys(e).length > 0 && (
        <div role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-200">
          Bazı alanlar hatalı. Lütfen işaretli alanları düzeltin.
        </div>
      )}

      <Section title="Firma kimliği" description="Unvan zorunlu. Diğer alanları bildiğiniz kadarıyla doldurun.">
        <Field label="Firma unvanı *" name="legalName" error={e.legalName} className="sm:col-span-2">
          <input id="legalName" name="legalName" required defaultValue={v.legalName} className={input} {...aria("legalName")} />
        </Field>
        <Field label="Vergi / TC kimlik no" name="taxNumber" error={e.taxNumber}>
          <input id="taxNumber" name="taxNumber" inputMode="numeric" defaultValue={v.taxNumber} className={input} {...aria("taxNumber")} />
        </Field>
        <Field label="Hukuki yapı" name="legalForm" error={e.legalForm}>
          <select id="legalForm" name="legalForm" defaultValue={v.legalForm ?? ""} className={input}>
            <option value="">Seçiniz</option>
            {Object.entries(LEGAL_FORMS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="İl" name="provinceCode" error={e.provinceCode} hint="Yatırım teşvik bölgesi ilden otomatik belirlenir.">
          <select id="provinceCode" name="provinceCode" defaultValue={v.provinceCode ?? ""} className={input}>
            <option value="">Seçiniz</option>
            {options.provinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kuruluş tarihi" name="foundedAt" error={e.foundedAt}>
          <input id="foundedAt" name="foundedAt" type="date" defaultValue={v.foundedAt} className={input} {...aria("foundedAt")} />
        </Field>
        <Field
          label="Ana faaliyet (NACE)"
          name="primaryNaceCode"
          error={e.primaryNaceCode}
          className="sm:col-span-2"
          hint="Vergi levhasındaki ana faaliyet koduna en yakın olanı seçin."
        >
          <select id="primaryNaceCode" name="primaryNaceCode" defaultValue={v.primaryNaceCode ?? ""} className={input}>
            <option value="">Seçiniz</option>
            {options.naceGroups.map((g) => (
              <optgroup key={g.section} label={`${g.section} — ${g.title}`}>
                {g.codes.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
      </Section>

      <Section title="Ölçek ve finansal bilgiler" description="KOBİ ölçeği çalışan sayısı ile ciro veya bilançodan hesaplanır. Tutarları TL olarak girin.">
        <Field label="Çalışan sayısı" name="employeeCount" error={e.employeeCount}>
          <input id="employeeCount" name="employeeCount" type="number" min={0} defaultValue={v.employeeCount} className={input} {...aria("employeeCount")} />
        </Field>
        <Field label="Ciro yılı" name="revenueYear" error={e.revenueYear}>
          <input id="revenueYear" name="revenueYear" type="number" placeholder="2025" defaultValue={v.revenueYear} className={input} {...aria("revenueYear")} />
        </Field>
        <Field label="Yıllık net satış hasılatı (TL)" name="annualRevenue" error={e.annualRevenue}>
          <input id="annualRevenue" name="annualRevenue" inputMode="decimal" placeholder="42.000.000" defaultValue={v.annualRevenue} className={input} {...aria("annualRevenue")} />
        </Field>
        <Field label="Mali bilanço toplamı (TL)" name="balanceSheetTotal" error={e.balanceSheetTotal} hint="Opsiyonel. Ciro sınırı aşılıyorsa KOBİ tespiti için gerekir.">
          <input id="balanceSheetTotal" name="balanceSheetTotal" inputMode="decimal" defaultValue={v.balanceSheetTotal} className={input} {...aria("balanceSheetTotal")} />
        </Field>
        <Field label="İhracat yapıyor mu?" name="isExporter" error={e.isExporter}>
          <TriSelect name="isExporter" defaultValue={v.isExporter} />
        </Field>
        <Field label="Yıllık ihracat tutarı (TL)" name="exportRevenue" error={e.exportRevenue}>
          <input id="exportRevenue" name="exportRevenue" inputMode="decimal" defaultValue={v.exportRevenue} className={input} {...aria("exportRevenue")} />
        </Field>
      </Section>

      <Section
        title="Girişimci ve yatırım"
        description="Kurucu bilgileri bazı programlarda ek puan ve oran artışı sağlar. Bu bilgiler kişisel veridir; yalnızca eşleştirme için kullanılır."
      >
        <Field label="Kadın girişimci" name="hasWomanFounder" error={e.hasWomanFounder}>
          <TriSelect name="hasWomanFounder" defaultValue={v.hasWomanFounder} />
        </Field>
        <Field label="Genç girişimci" name="hasYoungFounder" error={e.hasYoungFounder} hint="Programların yaş tanımı farklı olabilir.">
          <TriSelect name="hasYoungFounder" defaultValue={v.hasYoungFounder} />
        </Field>
        <Field
          label="Planlanan yatırım / proje tutarı (TL)"
          name="plannedInvestmentAmount"
          error={e.plannedInvestmentAmount}
          className="sm:col-span-2"
          hint="Tahmini destek tutarı bu değer üzerinden hesaplanır."
        >
          <input id="plannedInvestmentAmount" name="plannedInvestmentAmount" inputMode="decimal" placeholder="8.000.000" defaultValue={v.plannedInvestmentAmount} className={input} {...aria("plannedInvestmentAmount")} />
        </Field>
      </Section>

      {options.extraFields.length > 0 && (
        <Section
          title="Programlara özel bilgiler"
          description="Bazı programlar ek şartlar arar. Bu alanlar destek programı tanımlarından otomatik gelir; bilmediklerinizi boş bırakın."
        >
          {options.extraFields.map((f) => (
            <Field key={f.key} label={f.unit ? `${f.label} (${f.unit})` : f.label} name={f.key} error={e[f.key]} hint={f.description ?? undefined}>
              {f.dataType === "BOOLEAN" ? (
                <TriSelect name={f.key} defaultValue={v[f.key]} />
              ) : f.dataType === "ENUM" && f.enumValues ? (
                <select id={f.key} name={f.key} defaultValue={v[f.key] ?? ""} className={input}>
                  <option value="">Bilinmiyor</option>
                  {f.enumValues.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={f.key}
                  name={f.key}
                  inputMode={f.dataType === "NUMBER" || f.dataType === "MONEY" ? "decimal" : undefined}
                  defaultValue={v[f.key]}
                  className={input}
                  {...aria(f.key)}
                />
              )}
            </Field>
          ))}
        </Section>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button type="submit" disabled={pending} className={cn(pending && "opacity-80")}>
          {pending ? "Kaydediliyor…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
