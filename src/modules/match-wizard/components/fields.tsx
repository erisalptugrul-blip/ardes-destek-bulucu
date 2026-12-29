"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/shared/ui";
import { parseTurkishNumber } from "@/shared/utils/format";
import { showDate, typeDate } from "../date-input";
import type { Tri } from "../state";

export const inputClass =
  "block w-full rounded-lg border-0 bg-white px-3.5 py-2.5 text-[15px] text-slate-900 shadow-xs ring-1 ring-inset ring-slate-300 placeholder:text-slate-500 transition focus:ring-2 focus:ring-inset focus:ring-slate-900 aria-[invalid=true]:ring-rose-400";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-sm font-medium text-slate-800">
          {label}
        </label>
        {optional && <span className="text-xs text-slate-600">İsteğe bağlı</span>}
      </div>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1.5 text-sm text-rose-700">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const errorProps = (id: string, error?: string) =>
  error ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` } : {};

/** Tutar alanı: yazarken serbest, alandan çıkınca "42.000.000" biçimine getirir. */
export function MoneyInput({
  id,
  value,
  onChange,
  error,
  placeholder,
  suffix = "TL",
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  placeholder?: string;
  suffix?: string;
}) {
  const format = () => {
    const n = parseTurkishNumber(value);
    if (n !== null && Number.isFinite(n)) onChange(new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n));
  };
  return (
    <div className="relative">
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={format}
        className={cn(inputClass, "pr-12 tabular-nums")}
        {...errorProps(id, error)}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-slate-400">{suffix}</span>
    </div>
  );
}

/** Tarayıcı diline bağlı kalmayan tarih alanı (gg.aa.yyyy) */
export function DateInput({ id, value, onChange, error }: { id: string; value: string; onChange: (v: string) => void; error?: string }) {
  const shown = showDate(value);
  return <input id={id} inputMode="numeric" autoComplete="off" placeholder="gg.aa.yyyy" value={shown} onChange={(e) => onChange(typeDate(e.target.value, shown))} className={cn(inputClass, "tabular-nums")} {...errorProps(id, error)} />;
}

/** Evet / Hayır / Bilmiyorum — "bilinmiyor" ile "hayır" farklıdır, bu yüzden üç seçenek */
export function TriToggle({
  name,
  label,
  value,
  onChange,
  hint,
}: {
  name: string;
  label: string;
  value: Tri;
  onChange: (v: Tri) => void;
  hint?: string;
}) {
  const id = useId();
  const options: { v: Tri; label: string }[] = [
    { v: "true", label: "Evet" },
    { v: "false", label: "Hayır" },
    { v: "", label: "Bilmiyorum" },
  ];
  return (
    <fieldset>
      <legend id={id} className="text-sm font-medium text-slate-800">
        {label}
      </legend>
      <div role="radiogroup" aria-labelledby={id} className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
        {options.map((o) => (
          <label
            key={o.label}
            className={cn(
              "cursor-pointer rounded-md px-2 py-2 text-center text-sm font-medium transition has-focus-visible:outline-2 has-focus-visible:outline-slate-900",
              value === o.v ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800",
            )}
          >
            <input type="radio" name={name} value={o.v} checked={value === o.v} onChange={() => onChange(o.v)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </fieldset>
  );
}

/** Seçenek kartları (hukuki yapı gibi az seçenekli alanlar için) */
export function ChoiceCards({
  name,
  label,
  value,
  onChange,
  options,
  optional,
  error,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; hint?: string }[];
  optional?: boolean;
  error?: string;
}) {
  const id = useId();
  return (
    <fieldset id={name} tabIndex={-1} className="outline-none">
      <div className="flex items-baseline justify-between">
        <legend id={id} className="text-sm font-medium text-slate-800">
          {label}
        </legend>
        {optional && <span className="text-xs text-slate-600">İsteğe bağlı</span>}
      </div>
      <div role="radiogroup" aria-labelledby={id} className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map((o) => {
          const active = value === o.value;
          return (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer flex-col rounded-lg px-3 py-2.5 text-left ring-1 ring-inset transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-slate-900",
                active ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-800 ring-slate-300 hover:ring-slate-400",
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={active}
                onChange={() => onChange(active ? "" : o.value)}
                onClick={() => active && onChange("")}
                className="sr-only"
              />
              <span className="text-sm font-semibold">{o.label}</span>
              {o.hint && <span className={cn("text-xs", active ? "text-slate-300" : "text-slate-500")}>{o.hint}</span>}
            </label>
          );
        })}
      </div>
      {error && (
        <p role="alert" id={`${name}-error`} className="mt-1.5 text-sm text-rose-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}
