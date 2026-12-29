"use client";

import { cn } from "@/shared/ui";
import { useSaved } from "../saved";

/** Yer imi düğmesi. label verilirse yazılı, verilmezse yalnız simge */
export function SaveButton({ code, name, labelled, className }: { code: string; name: string; labelled?: boolean; className?: string }) {
  const { codes, toggle } = useSaved();
  const on = codes.includes(code);
  return (
    <button type="button" aria-pressed={on} aria-label={labelled ? undefined : `${name}: kaydet`} title={on ? "Kaydedildi" : "Kaydet"} onClick={() => toggle(code)} className={cn("inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg", className)}>
      <svg viewBox="0 0 20 20" className={cn("size-5 stroke-current", on ? "fill-current" : "fill-none")} strokeWidth="1.7" strokeLinejoin="round" aria-hidden>
        <path d="M5 3h10v14l-5-3.6L5 17V3Z" />
      </svg>
      {labelled && (on ? "Kaydedildi" : "Kaydet")}
    </button>
  );
}
