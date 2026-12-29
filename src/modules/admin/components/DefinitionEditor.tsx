"use client";

import { useActionState, useRef, useState } from "react";
import { Button, cn } from "@/shared/ui";
import { definitionAction, type DefinitionState } from "../actions";

/** Program tanımı (JSON kural seti) düzenleyicisi: biçimlendir → doğrula → kaydet */
export function DefinitionEditor({ programId, initialJson }: { programId: string | null; initialJson: string }) {
  const [state, action, pending] = useActionState<DefinitionState, FormData>(definitionAction.bind(null, programId), {});
  const [text, setText] = useState(initialJson);
  // baseline: düzenleyicinin "kaydedilmiş" kabul ettiği son JSON. dirty bundan türetilir.
  const [baseline, setBaseline] = useState(initialJson);
  const [externalChange, setExternalChange] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // 1) Başarılı kayıt: sunucunun döndürdüğü standart JSON yeni temel olur
  const [handledNonce, setHandledNonce] = useState<string | undefined>(undefined);
  if (state.nonce !== handledNonce) {
    setHandledNonce(state.nonce);
    if (state.ok && state.intent === "save" && state.json) {
      setText(state.json);
      setBaseline(state.json);
      setExternalChange(false);
    }
  }

  // 2) Program başka bir formdan değişti (durum, dönemler): kaydedilmemiş düzenleme yoksa güncel hali al.
  //    Aksi halde eski "status" değeriyle kaydetmek pasif yapılan programı sessizce yeniden aktif ederdi.
  const [prevInitial, setPrevInitial] = useState(initialJson);
  if (initialJson !== prevInitial) {
    setPrevInitial(initialJson);
    if (initialJson !== baseline) {
      if (text === baseline) {
        setText(initialJson);
        setBaseline(initialJson);
      } else {
        setExternalChange(true);
      }
    }
  }
  const dirty = text !== baseline;
  const ref = useRef<HTMLTextAreaElement>(null);

  const format = () => {
    try {
      setText(JSON.stringify(JSON.parse(text), null, 2));
      setLocalError(null);
    } catch (e) {
      setLocalError(`Biçimlendirilemedi — JSON hatalı: ${(e as Error).message}`);
    }
  };

  // Tab tuşu odağı kaçırmasın, iki boşluk eklesin
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Tab" || e.shiftKey) return;
    e.preventDefault();
    const el = e.currentTarget;
    const { selectionStart: s, selectionEnd: en } = el;
    const v = el.value.slice(0, s) + "  " + el.value.slice(en);
    setText(v);
    requestAnimationFrame(() => el.setSelectionRange(s + 2, s + 2));
  };

  const lines = text.split("\n").length;

  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {lines} satır · Biçim kılavuzu: <code className="rounded bg-slate-100 px-1">prisma/data/README.md</code>
          {dirty && <span className="ml-2 font-medium text-amber-700">● Kaydedilmemiş değişiklik</span>}
          {externalChange && (
            <button
              type="button"
              onClick={() => {
                setText(initialJson);
                setBaseline(initialJson);
                setExternalChange(false);
              }}
              className="ml-2 font-medium text-sky-700 underline"
            >
              Program başka yerden güncellendi — güncel hali yükle
            </button>
          )}
        </p>
        <Button type="button" variant="ghost" onClick={format} className="px-3 py-1.5 text-xs">
          Biçimlendir
        </Button>
      </div>

      <label htmlFor="definition" className="sr-only">
        Program tanımı (JSON)
      </label>
      <textarea
        ref={ref}
        id="definition"
        name="definition"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        rows={28}
        className="block w-full resize-y rounded-xl border-0 bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-100 ring-1 ring-slate-800 focus:ring-2 focus:ring-slate-500"
        aria-describedby="definition-feedback"
      />

      <div id="definition-feedback" aria-live="polite">
        {localError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200">{localError}</p>}
        {state.errors && state.errors.length > 0 && (
          <div role="alert" className="rounded-lg bg-rose-50 p-3 ring-1 ring-rose-200">
            <p className="text-sm font-semibold text-rose-900">
              {state.intent === "save" ? "Kaydedilmedi" : "Doğrulama başarısız"} — {state.errors.length} hata
            </p>
            <ul className="mt-2 space-y-1 font-mono text-xs text-rose-800">
              {state.errors.map((e) => (
                <li key={e}>• {e}</li>
              ))}
            </ul>
          </div>
        )}
        {state.ok && state.message && (
          <p role="status" className={cn("rounded-lg px-3 py-2 text-sm ring-1", state.intent === "save" ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : "bg-sky-50 text-sky-900 ring-sky-200")}>
            {state.message}
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" name="intent" value="validate" variant="secondary" disabled={pending}>
          {pending ? "…" : "Doğrula"}
        </Button>
        <Button type="submit" name="intent" value="save" disabled={pending}>
          {pending ? "Kaydediliyor…" : programId ? "Kaydet ve yayınla" : "Programı oluştur"}
        </Button>
      </div>
    </form>
  );
}
