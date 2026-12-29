"use client";

import { useActionState, useState } from "react";
import { Button, cn } from "@/shared/ui";
import { saveCallsAction, type CallsState } from "../actions";

export interface CallRow {
  title: string;
  opensAt: string;
  closesAt: string;
  continuous: boolean;
  note: string;
}

const input = "block w-full rounded-lg border-0 px-3 py-2 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-slate-900 aria-[invalid=true]:ring-rose-400";
const empty: CallRow = { title: "", opensAt: "", closesAt: "", continuous: false, note: "" };

/** Başvuru dönemleri ve son başvuru tarihi — JSON'a dokunmadan hızlı güncelleme */
export function CallsEditor({ programId, initial }: { programId: string; initial: CallRow[] }) {
  const [state, action, pending] = useActionState<CallsState, FormData>(saveCallsAction.bind(null, programId), {});
  const [rows, setRows] = useState<CallRow[]>(initial);
  // Dönemler başka yerden (JSON kaydı) değişirse güncel veriyi al. Render sırasında senkronize edilir;
  // bileşen yeniden kurulmadığı için kayıt sonrası başarı mesajı korunur.
  const initialSig = JSON.stringify(initial);
  const [prevSig, setPrevSig] = useState(initialSig);
  if (initialSig !== prevSig) {
    setPrevSig(initialSig);
    setRows(initial);
  }
  const err = (i: number, f: string) => state.errors?.[`calls.${i}.${f}`];
  // Kontrollü alanlar: React 19 eylem sonrası formu sıfırladığında girilen değerler kaybolmaz
  const update = (i: number, patch: Partial<CallRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="rowCount" value={rows.length} />
      {rows.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">Tanımlı başvuru dönemi yok. Kaydederseniz çağrı durumu &quot;bilgi yok&quot; görünür.</p>}
      {rows.map((r, i) => (
        <fieldset key={i} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-12">
          <legend className="sr-only">Dönem {i + 1}</legend>
          <label className="sm:col-span-4">
            <span className="text-xs font-medium text-slate-600">Dönem adı</span>
            <input name={`calls.${i}.title`} value={r.title} onChange={(e) => update(i, { title: e.target.value })} placeholder="2027 1. dönem" className={cn(input, "mt-1")} />
          </label>
          <label className="sm:col-span-3">
            <span className="text-xs font-medium text-slate-600">Açılış</span>
            <input type="date" name={`calls.${i}.opensAt`} value={r.opensAt} onChange={(e) => update(i, { opensAt: e.target.value })} disabled={r.continuous} className={cn(input, "mt-1 disabled:bg-slate-50")} aria-invalid={!!err(i, "opensAt")} />
          </label>
          <label className="sm:col-span-3">
            <span className="text-xs font-medium text-slate-600">Son başvuru</span>
            <input type="date" name={`calls.${i}.closesAt`} value={r.closesAt} onChange={(e) => update(i, { closesAt: e.target.value })} disabled={r.continuous} className={cn(input, "mt-1 disabled:bg-slate-50")} aria-invalid={!!err(i, "closesAt")} />
          </label>
          <div className="flex items-end justify-between gap-2 sm:col-span-2 sm:flex-col sm:items-start">
            <label className="flex items-center gap-2 py-2 text-sm text-slate-700">
              <input type="checkbox" name={`calls.${i}.continuous`} checked={r.continuous} onChange={(e) => update(i, { continuous: e.target.checked, ...(e.target.checked ? { opensAt: "", closesAt: "" } : {}) })} className="size-4 rounded border-slate-300" />
              Sürekli
            </label>
            <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="rounded-md px-2 py-1 text-sm text-rose-700 hover:bg-rose-50" aria-label={`Dönem ${i + 1}'i sil`}>
              Sil
            </button>
          </div>
          <label className="sm:col-span-12">
            <span className="text-xs font-medium text-slate-600">Not</span>
            <input name={`calls.${i}.note`} value={r.note} onChange={(e) => update(i, { note: e.target.value })} placeholder="Örn. Başvurular e-Hizmetler üzerinden" className={cn(input, "mt-1")} />
          </label>
          {(err(i, "closesAt") || err(i, "opensAt") || err(i, "title") || err(i, "note")) && (
            <p role="alert" className="text-sm text-rose-700 sm:col-span-12">
              {err(i, "closesAt") ?? err(i, "opensAt") ?? err(i, "title") ?? err(i, "note")}
            </p>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" onClick={() => setRows((r) => [...r, empty])} className="px-3 text-sm">
          + Dönem ekle
        </Button>
        <div className="flex items-center gap-3">
          {state.message && (
            <span role="status" className={cn("text-sm", state.ok ? "text-emerald-700" : "text-rose-700")}>
              {state.message}
            </span>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? "Kaydediliyor…" : "Dönemleri kaydet"}
          </Button>
        </div>
      </div>
    </form>
  );
}
