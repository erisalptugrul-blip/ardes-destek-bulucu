"use client";

import { useState } from "react";
import { computeSmeScale, type SmeThreshold } from "@/modules/eligibility/facts";
import { cn } from "@/shared/ui";
import { shortTL } from "@/modules/programs/public";
import { parseTurkishNumber } from "@/shared/utils/format";
import { groupQuestions, isNeed, type ExtraFieldDef, type FieldErrors, type Tri, type WizardState } from "../state";
import type { NaceOption } from "@/modules/company/nace";
import { NacePicker } from "./NacePicker";
import { ChoiceCards, DateInput, errorProps, Field, inputClass, MoneyInput, TriToggle } from "./fields";

export interface WizardOptions {
  provinces: { code: string; name: string; region: number | null }[];
  naceCodes: NaceOption[];
  extraFields: ExtraFieldDef[];
  /** "Beni arayın" formu açık mı (KVKK bilgileri girilmiş mi) */
  leadForm: boolean;
  smeThresholds: SmeThreshold[];
}

interface StepProps {
  state: WizardState;
  errors: FieldErrors;
  set: <K extends keyof WizardState>(key: K, value: WizardState[K]) => void;
  setExtra: (name: string, value: string) => void;
  options: WizardOptions;
}

const LEGAL_FORMS = [
  { value: "SAHIS", label: "Şahıs", hint: "İşletme" },
  { value: "LIMITED", label: "Limited", hint: "Ltd. Şti." },
  { value: "ANONIM", label: "Anonim", hint: "A.Ş." },
  { value: "KOOPERATIF", label: "Kooperatif", hint: "S.S." },
];

// ── Adım 1: Temel & Lokasyon ─────────────────────────────────

/** compact: ana sayfadaki kısa hali; isteğe bağlı unvan sorulmaz */
export function StepBasics({ state, errors, set, options, compact }: StepProps & { compact?: boolean }) {
  const province = options.provinces.find((p) => p.code === state.provinceCode);
  return (
    <div className="space-y-6">
      {!compact && <Field label="Şirket unvanı" htmlFor="legalName" optional hint="Sadece sonuç raporunun başlığında kullanılır.">
        <input id="legalName" value={state.legalName} onChange={(e) => set("legalName", e.target.value)} placeholder="Örn. Trakya Hassas Metal Ltd. Şti." className={inputClass} autoComplete="organization" />
      </Field>}

      <ChoiceCards name="legalForm" label="Hukuki yapı" value={state.legalForm} onChange={(v) => set("legalForm", v)} options={LEGAL_FORMS} error={errors.legalForm} />

      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label="İl"
          htmlFor="provinceCode"
          error={errors.provinceCode}
          hint={province?.region ? `Yatırım teşvik bölgesi: ${province.region}. bölge` : "Faaliyet gösterdiğiniz il"}
        >
          <select id="provinceCode" value={state.provinceCode} onChange={(e) => set("provinceCode", e.target.value)} className={inputClass} {...errorProps("provinceCode", errors.provinceCode)}>
            <option value="">Seçin</option>
            {options.provinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Kuruluş tarihi" htmlFor="foundedAt" error={errors.foundedAt} hint="Vergi levhası veya ticaret sicil tarihi">
          <DateInput id="foundedAt" value={state.foundedAt} onChange={(v) => set("foundedAt", v)} error={errors.foundedAt} />
        </Field>
      </div>

      <Field label="Ana faaliyet alanı" htmlFor="primaryNaceCode" error={errors.primaryNaceCode} hint="Yaptığınız işi yazın ya da vergi levhanızdaki faaliyet kodunu girin.">
        <NacePicker id="primaryNaceCode" value={state.primaryNaceCode} onChange={(v) => set("primaryNaceCode", v)} options={options.naceCodes} error={errors.primaryNaceCode} />
      </Field>
    </div>
  );
}

// ── Adım 2: Finansal & Ölçek ─────────────────────────────────

const SCALE_LABEL = { MIKRO: "Mikro işletme", KUCUK: "Küçük işletme", ORTA: "Orta büyüklükte işletme", BUYUK: "Büyük işletme" } as const;

export function StepFinance({ state, errors, set, options }: StepProps) {
  const n = (v: string) => {
    const x = parseTurkishNumber(v);
    return x !== null && Number.isFinite(x) ? x : null;
  };
  const employees = state.employeeCount.trim() === "" ? null : Number(state.employeeCount.replace(/\./g, ""));
  const { scale } = computeSmeScale(
    {
      legalForm: null, provinceCode: null, primaryNaceCode: null, foundedAt: null, isExporter: null, exportRevenue: null,
      hasWomanFounder: null, hasYoungFounder: null, plannedInvestmentAmount: null,
      employeeCount: Number.isFinite(employees) ? employees : null,
      annualRevenue: n(state.annualRevenue),
      balanceSheetTotal: n(state.balanceSheetTotal),
    },
    options.smeThresholds,
  );
  const orta = options.smeThresholds.find((t) => t.scale === "ORTA");

  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Çalışan sayısı" htmlFor="employeeCount" error={errors.employeeCount} hint="SGK'lı ortalama çalışan sayısı">
          <input id="employeeCount" inputMode="numeric" value={state.employeeCount} onChange={(e) => set("employeeCount", e.target.value)} placeholder="Örn. 18" className={cn(inputClass, "tabular-nums")} {...errorProps("employeeCount", errors.employeeCount)} />
        </Field>
        <Field label="Yıllık net satış hasılatı" htmlFor="annualRevenue" error={errors.annualRevenue} hint="Son kapanmış mali yıl">
          <MoneyInput id="annualRevenue" value={state.annualRevenue} onChange={(v) => set("annualRevenue", v)} error={errors.annualRevenue} placeholder="42.000.000" />
        </Field>
      </div>
      <Field label="Mali bilanço toplamı" htmlFor="balanceSheetTotal" optional error={errors.balanceSheetTotal} hint="Ciro sınırı aşılıyorsa KOBİ statüsünü bilanço belirler.">
        <MoneyInput id="balanceSheetTotal" value={state.balanceSheetTotal} onChange={(v) => set("balanceSheetTotal", v)} error={errors.balanceSheetTotal} />
      </Field>

      <div aria-live="polite" className="rounded-xl bg-slate-100 p-5">
        <p className="text-sm text-slate-700">Tahmini KOBİ ölçeği</p>
        <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          {scale ? SCALE_LABEL[scale] : employees === null ? "Çalışan sayısını girin" : "Ciro veya bilanço bilgisi gerekli"}
        </p>
        {orta && (
          <p className="mt-1 text-sm text-slate-700">
            KOBİ sınırı: 250 çalışandan az ve ciro veya bilanço {shortTL(orta.maxRevenue)} altı.
          </p>
        )}
      </div>
    </div>
  );
}

// ── Adım 3: Planlar ──────────────────────────────────────────

/** Her grubun ilk seçenekleri en sık yapılan planlardır; kalanı "daha göster" ile açılır */
const NEED_GROUPS: { title: string; names: string[] }[] = [
  { title: "Yatırım ve geliştirme", names: ["need_investment_loan", "need_rd_project", "need_consulting", "need_green_project", "need_ai", "need_rural_investment", "need_patent_license", "need_foreign_patent", "need_capital", "need_sponsorship", "need_heritage"] },
  { title: "Yurt dışı", names: ["need_foreign_fair", "need_ecommerce_export", "need_foreign_trademark", "need_foreign_promotion", "need_market_entry_cert", "need_market_research", "need_market_project", "need_foreign_unit", "need_global_supplier", "need_brand_acquisition"] },
  { title: "Çalışan", names: ["need_hire_youth_women", "need_trainee", "need_hire_disabled", "need_hire_benefit", "need_workers_abroad"] },
];
const FIRST = 4;

function NeedGroup({ title, items, state, setExtra }: { title: string; items: ExtraFieldDef[]; state: WizardState; setExtra: StepProps["setExtra"] }) {
  // Kapalı kısımda işaretli plan varsa grup açık başlar; seçim gizli kalmaz
  const [open, setOpen] = useState(() => items.slice(FIRST).some((f) => state.extra[f.name] === "true"));
  const picked = items.filter((f) => state.extra[f.name] === "true").length;
  const rest = items.length - FIRST;
  return (
    <div className="mt-7 first-of-type:mt-5">
      <div className="flex items-baseline justify-between gap-3 border-b border-slate-300 pb-2">
        <p className="text-base font-bold text-slate-900">{title}</p>
        {picked > 0 && <span className="text-sm font-semibold text-accent">{picked} seçildi</span>}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {(open || rest < 2 ? items : items.slice(0, FIRST)).map((f) => (
          <CheckCard key={f.name} field={f} on={state.extra[f.name] === "true"} onChange={(v) => setExtra(f.name, v)} />
        ))}
      </div>
      {!open && rest > 1 && (
        <button type="button" onClick={() => setOpen(true)} className="mt-1 min-h-11 text-sm font-semibold text-slate-900 underline underline-offset-4">
          {title}: {rest} seçenek daha
        </button>
      )}
    </div>
  );
}

function CheckCard({ field: f, on, onChange }: { field: ExtraFieldDef; on: boolean; onChange: (v: string) => void }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg p-3.5 ring-1 ring-inset transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-slate-900",
        on ? "bg-accent-soft ring-2 ring-slate-900" : "bg-white ring-slate-300 hover:ring-slate-500",
      )}
    >
      <input type="checkbox" id={`extra.${f.name}`} checked={on} onChange={(e) => onChange(e.target.checked ? "true" : "")} className="mt-0.5 size-5 shrink-0 accent-slate-900" />
      <span>
        <span className="block text-sm font-semibold leading-snug text-slate-900">{f.label}</span>
        {f.description && <span className="mt-0.5 block text-xs text-slate-600">{f.description}</span>}
      </span>
    </label>
  );
}

export function StepGoals({ state, errors, set, setExtra, options }: StepProps) {
  const needs = options.extraFields.filter((f) => isNeed(f.name));
  const listed = new Set(NEED_GROUPS.flatMap((g) => g.names));
  // Panelden eklenen yeni planlar ilk grubun sonuna düşer
  const groups = NEED_GROUPS.map((g, i) => ({
    title: g.title,
    items: [...g.names.map((n) => needs.find((f) => f.name === n)).filter((f) => f !== undefined), ...(i === 0 ? needs.filter((f) => !listed.has(f.name)) : [])],
  }));
  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="text-sm font-medium text-slate-800">Neler yapmayı planlıyorsunuz?</legend>
        <p className="mt-1 text-xs text-slate-500">Birden fazla seçebilirsiniz. Seçmediklerinize ait destekleri göstermeyiz.</p>
        {groups.map((g) => (
          <NeedGroup key={g.title} title={g.title} items={g.items} state={state} setExtra={setExtra} />
        ))}
      </fieldset>

      <Field
        label="Planlanan yatırım tutarı"
        htmlFor="plannedInvestmentAmount"
        optional
        error={errors.plannedInvestmentAmount}
        hint="Makine, ekipman, bina ve yazılım toplamı. Yatırımınız yoksa boş bırakın."
      >
        <MoneyInput id="plannedInvestmentAmount" value={state.plannedInvestmentAmount} onChange={(v) => set("plannedInvestmentAmount", v)} error={errors.plannedInvestmentAmount} placeholder="2.400.000" />
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <TriToggle name="isExporter" label="İhracat yapıyor musunuz?" value={state.isExporter} onChange={(v: Tri) => set("isExporter", v)} />
        {state.isExporter === "true" && (
          <Field label="Yıllık ihracat tutarı" htmlFor="exportRevenue" optional error={errors.exportRevenue}>
            <MoneyInput id="exportRevenue" value={state.exportRevenue} onChange={(v) => set("exportRevenue", v)} error={errors.exportRevenue} />
          </Field>
        )}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <TriToggle name="hasWomanFounder" label="Kadın girişimci" value={state.hasWomanFounder} onChange={(v) => set("hasWomanFounder", v)} hint="Bazı programlarda üst limit artar" />
        <TriToggle name="hasYoungFounder" label="Genç girişimci (35 yaş altı)" value={state.hasYoungFounder} onChange={(v) => set("hasYoungFounder", v)} />
      </div>
    </div>
  );
}

// ── Adım 4: Size özel sorular ────────────────────────────────

export function StepFollowUp({ state, errors, setExtra, questions }: Pick<StepProps, "state" | "errors" | "setExtra"> & { questions: ExtraFieldDef[] }) {
  const number = (f: ExtraFieldDef) => {
    const key = `extra.${f.name}` as const;
    return (
      <Field key={f.name} label={f.unit ? `${f.label} (${f.unit})` : f.label} htmlFor={key} error={errors[key]} hint={f.description ?? undefined}>
        <input id={key} inputMode="decimal" value={state.extra[f.name] ?? ""} onChange={(e) => setExtra(f.name, e.target.value)} className={cn(inputClass, "tabular-nums")} {...errorProps(key, errors[key])} />
      </Field>
    );
  };
  const checks = (items: ExtraFieldDef[]) => (
    <div className="grid gap-2 sm:grid-cols-2">
      {items.map((f) => (
        <CheckCard key={f.name} field={f} on={state.extra[f.name] === "true"} onChange={(v) => setExtra(f.name, v)} />
      ))}
    </div>
  );
  const isCheck = (f: ExtraFieldDef) => f.dataType === "BOOLEAN";
  const main = questions.filter((f) => !f.creditOnly);
  const credit = questions.filter((f) => f.creditOnly);
  return (
    <div className="space-y-6">
      {main.filter((f) => !isCheck(f)).map(number)}
      {groupQuestions(main.filter(isCheck), state.extra).map((g) => (
        <fieldset key={g.title}>
          <legend className="mb-2 text-sm font-bold text-slate-900">{g.title}</legend>
          {checks(g.items)}
        </fieldset>
      ))}
      {credit.length > 0 && (
        <section aria-labelledby="kredi-sorulari" className={cn("space-y-6", main.length > 0 && "border-t border-slate-200 pt-8")}>
          <div>
            <h2 id="kredi-sorulari" className="text-lg font-bold text-slate-900">Kredi seçenekleri için</h2>
            <p className="mt-1 text-sm text-slate-600">İsteğe bağlı. Yanıtlarsanız size özel kredi ve kefalet paketleri de listelenir.</p>
          </div>
          {checks(credit)}
        </section>
      )}
    </div>
  );
}
