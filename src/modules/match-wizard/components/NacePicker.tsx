"use client";

import { useId, useMemo, useRef, useState } from "react";
import { searchNace, type NaceOption } from "@/modules/company/nace";
import { cn } from "@/shared/ui";
import { errorProps, inputClass } from "./fields";

const show = (o: NaceOption) => `${o.title} (${o.code.slice(2)})`;

/** Yazarak aranan faaliyet alanı seçimi (ARIA combobox) */
export function NacePicker({ id, value, onChange, options, error }: { id: string; value: string; onChange: (code: string) => void; options: NaceOption[]; error?: string }) {
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const selected = options.find((o) => o.code === value);
  const [query, setQuery] = useState<string | null>(null); // null: yazılmıyor, seçili olan görünür
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => (open ? searchNace(options, query ?? "") : []), [open, options, query]);

  const close = () => {
    setOpen(false);
    setQuery(null);
  };
  const pick = (o: NaceOption) => {
    onChange(o.code);
    close();
  };
  const move = (to: number) => {
    const next = Math.max(0, Math.min(results.length - 1, to));
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={query ?? (selected ? show(selected) : value)}
        placeholder="Örn. mobilya, yazılım ya da 25.62"
        onFocus={(e) => {
          setOpen(true);
          setActive(0);
          e.currentTarget.select();
          // Telefonda klavye açılınca sonuçlar altında kalmasın
          if (window.innerWidth < 640) e.currentTarget.scrollIntoView({ block: "start", behavior: "smooth" });
        }}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
          listRef.current?.scrollTo({ top: 0 });
          if (value) onChange(""); // metin değiştiyse eski seçim geçersizdir
        }}
        onBlur={() => {
          // Tek sonuç kaldıysa (ör. levhadaki kod yazıldı) seçim kendiliğinden yapılır
          if (query && results.length === 1) pick(results[0]);
          else close();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) setOpen(true);
            else move(active + (e.key === "ArrowDown" ? 1 : -1));
          } else if (e.key === "Enter" && open && results[active]) {
            e.preventDefault();
            pick(results[active]);
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            close();
          }
        }}
        className={cn(inputClass, "text-ellipsis")}
        {...errorProps(id, error)}
      />
      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-lg bg-white shadow-lg ring-1 ring-slate-300">
          <ul ref={listRef} id={listId} role="listbox" aria-label="Faaliyet alanları" className="max-h-64 overflow-y-auto overscroll-contain py-1">
            {results.map((o, i) => (
              <li
                key={o.code}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.code === value}
                data-code={o.code}
                onMouseDown={(e) => e.preventDefault()} // odağı kaybetmeden tıklansın
                onClick={() => pick(o)}
                onMouseMove={() => i !== active && setActive(i)}
                className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-sm text-slate-900", i === active && "bg-slate-100", o.code === value && "font-semibold")}
              >
                <span>{o.title}</span>
                <span className="shrink-0 text-slate-600">{o.code.slice(2)}</span>
              </li>
            ))}
          </ul>
          {results.length === 0 && <p className="px-3.5 pb-3 text-sm text-slate-700">Sonuç yok. Yaptığınız işi tek sözcükle ya da vergi levhanızdaki kodla arayın.</p>}
        </div>
      )}
    </div>
  );
}
