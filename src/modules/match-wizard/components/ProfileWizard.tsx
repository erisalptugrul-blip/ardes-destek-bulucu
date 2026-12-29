"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { MatchResponse } from "@/modules/matching/schemas";
import type { ApiErrorBody } from "@/shared/api/http";
import { Button, cn } from "@/shared/ui";
import {
  basicsProgress,
  clearDraft,
  clearSavedResult,
  closeQuestions,
  followUpQuestions,
  INITIAL_STATE,
  loadDraft,
  pathToField,
  RESULT_KEY,
  saveDraft,
  stepOfField,
  STEPS,
  toCompanyPayload,
  validateStep,
  type ExtraFieldDef,
  type FieldErrors,
  type WizardState,
} from "../state";
import { CountStatus, MeterBar, usePossibleCount } from "./MatchMeter";
import { ResultsPanel, ResultsSkeleton } from "./results";
import { StepBasics, StepFinance, StepFollowUp, StepGoals, type WizardOptions } from "./Steps";

type Phase =
  | { kind: "form" }
  | { kind: "loading" }
  | { kind: "results"; data: MatchResponse }
  | { kind: "error"; final: boolean; message: string; requestId?: string };

const noopSubscribe = () => () => {};

/**
 * Taslak sessionStorage'da durduğu için sihirbaz yalnızca tarayıcıda çizilir.
 * Sunucuda ve ilk hydration'da iskelet gösterilir; böylece sunucu/istemci uyumsuzluğu olmaz.
 */
export function ProfileWizard({ options }: { options: WizardOptions }) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!isClient) return <WizardSkeleton />;
  return <WizardInner options={options} />;
}

function loadSavedResult(): MatchResponse | null {
  try {
    const saved = sessionStorage.getItem(RESULT_KEY);
    return saved ? (JSON.parse(saved) as MatchResponse) : null;
  } catch {
    return null;
  }
}

function WizardInner({ options }: { options: WizardOptions }) {
  const [draft] = useState(loadDraft);
  const [state, setState] = useState<WizardState>(draft?.state ?? INITIAL_STATE);
  const [step, setStep] = useState(Math.min(draft?.step ?? 1, 3)); // 4. adımın soruları sunucudan gelir
  const [questions, setQuestions] = useState<ExtraFieldDef[]>([]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [phase, setPhase] = useState<Phase>(() => {
    const saved = loadSavedResult();
    return saved ? { kind: "results", data: saved } : { kind: "form" };
  });
  const count = usePossibleCount(state, step, options.extraFields);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    saveDraft(state, step);
  }, [state, step]);

  const set = useCallback(<K extends keyof WizardState>(key: K, value: WizardState[K]) => {
    setState((s) => ({ ...s, [key]: value }));
    setErrors((e) => (e[key as keyof FieldErrors] ? { ...e, [key]: undefined } : e));
  }, []);
  const setExtra = useCallback((name: string, value: string) => {
    setState((s) => ({ ...s, extra: { ...s.extra, [name]: value } }));
    setErrors((e) => ({ ...e, [`extra.${name}`]: undefined }));
  }, []);

  const goTo = (n: number) => {
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  };

  /** İlk hatalı alana odaklan (erişilebilirlik) */
  const focusFirstError = (errs: FieldErrors) => {
    const first = Object.keys(errs).find((k) => errs[k as keyof FieldErrors]);
    if (first) requestAnimationFrame(() => document.getElementById(first)?.focus());
  };

  const next = () => {
    const errs = validateStep(step, state, options.extraFields);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return focusFirstError(errs);
    if (step < 3) goTo(step + 1);
    else void submit(step === 4);
  };

  /** final=false: önce gerekiyorsa size özel sorular sorulur, sonra sonuç gösterilir */
  const submit = async (final: boolean, s: WizardState = state, quiet = false) => {
    if (busy) return;
    // Son kez tüm adımları doğrula; hatalı ilk adıma geri dön
    for (const st of STEPS) {
      const errs = validateStep(st.id, s, options.extraFields);
      if (Object.values(errs).some(Boolean)) {
        setErrors(errs);
        setPhase({ kind: "form" });
        goTo(st.id);
        return focusFirstError(errs);
      }
    }
    // Boş bırakılan sorular "hayır" olarak taslağa da yazılır; sayfa yenilense de sonuç aynı kalır
    const sent = final ? closeQuestions(s, questions) : s;
    if (final) setState(sent);
    setBusy(true);
    if (final && !quiet) {
      setPhase({ kind: "loading" });
      window.scrollTo({ top: 0 });
    }
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ company: toCompanyPayload(sent, options.extraFields), sortBy: "score" }),
      });
      const body = (await res.json().catch(() => null)) as { data: MatchResponse } | ApiErrorBody | null;

      if (res.ok && body && "data" in body) {
        const qs = followUpQuestions(body.data.results, options.extraFields, s);
        if (!final && qs.length > 0) {
          setQuestions(qs);
          setPhase({ kind: "form" });
          return goTo(4);
        }
        try {
          sessionStorage.setItem(RESULT_KEY, JSON.stringify(body.data));
        } catch {}
        setPhase({ kind: "results", data: body.data });
        return;
      }
      if (body && "error" in body && body.error.code === "VALIDATION_ERROR" && body.error.details?.length) {
        // Sunucu bir alanı reddettiyse ilgili adıma götür ve hatayı alanın altında göster
        const errs: FieldErrors = {};
        for (const d of body.error.details) errs[pathToField(d.path)] = d.message;
        setErrors(errs);
        setPhase({ kind: "form" });
        goTo(stepOfField(Object.keys(errs)[0]));
        return focusFirstError(errs);
      }
      setPhase({
        kind: "error",
        final,
        message: body && "error" in body ? body.error.message : "Sunucuya ulaşılamadı.",
        requestId: body && "error" in body ? body.error.requestId : undefined,
      });
    } catch {
      setPhase({ kind: "error", final, message: "Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip tekrar deneyin." });
    } finally {
      setBusy(false);
    }
  };

  /** Sonuç sayfasında yanıtlanan eksik bilgi: liste yerinde yenilenir */
  const answer = (name: string, yes: boolean) => {
    if (busy) return;
    const s = { ...state, extra: { ...state.extra, [name]: String(yes) } };
    setState(s);
    void submit(true, s, true);
  };

  const restart = () => {
    clearDraft();
    clearSavedResult();
    setState(INITIAL_STATE);
    setErrors({});
    setStep(1);
    setPhase({ kind: "form" });
  };

  const edit = () => {
    clearSavedResult();
    setPhase({ kind: "form" });
    goTo(1);
  };

  // ── Görünümler ──

  if (phase.kind === "loading") return <ResultsSkeleton />;
  if (phase.kind === "results")
    return <ResultsPanel data={phase.data} companyName={state.legalName} company={options.leadForm ? toCompanyPayload(closeQuestions(state, followUpQuestions(phase.data.results, options.extraFields, state)), options.extraFields) : null} onEdit={edit} onRestart={restart} extraFields={options.extraFields} busy={busy} onAnswer={answer} />;
  if (phase.kind === "error")
    return (
      <div role="alert" className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <p className="font-semibold text-slate-900">Listeniz şu an hazırlanamadı</p>
        <p className="mt-2 text-sm text-slate-600">{phase.message}</p>
        {phase.requestId && <p className="mt-2 font-mono text-xs text-slate-400">Hata kodu: {phase.requestId}</p>}
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={() => void submit(phase.final)} disabled={busy}>Tekrar dene</Button>
          <Button variant="secondary" onClick={() => setPhase({ kind: "form" })}>
            Forma dön
          </Button>
        </div>
      </div>
    );

  const current = STEPS[step - 1];
  const StepView = step === 1 ? StepBasics : step === 2 ? StepFinance : StepGoals;

  return (
    <div data-wizard className="mx-auto -mb-10 flex min-h-[calc(100svh-6.5rem)] max-w-2xl flex-col">
      <MeterBar className="-mt-10 mb-8" count={count} progress={step === 1 ? basicsProgress(state) : 1} step={step} />
      <CountStatus count={count} />
      <p className="text-sm font-medium text-slate-500">
        Adım {step} / {STEPS.length}
      </p>
      <h1 ref={headingRef} tabIndex={-1} className="mt-1 text-2xl font-bold tracking-tight text-slate-900 outline-none sm:text-3xl">
        {current.title}
      </h1>
      <p className="mt-2 text-slate-600">{current.description}</p>

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
        noValidate
      >
        {step === 4 ? (
          <StepFollowUp state={state} errors={errors} setExtra={setExtra} questions={questions} />
        ) : (
          <StepView state={state} errors={errors} set={set} setExtra={setExtra} options={options} />
        )}
        {/* Enter ile ilerlemek için görünmez gönder düğmesi */}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>

      {/* Alt ilerleme çubuğu: ekranın altında durur, sayfa sonunda alt bilginin üstünde kalır */}
      <div aria-hidden className="min-h-12 flex-1" />
      <div className="bleed sticky bottom-0 z-20 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
          <ol className="grid grid-cols-4 gap-2" aria-label="İlerleme">
            {STEPS.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={s.id > step}
                  onClick={() => s.id < step && goTo(s.id)}
                  aria-current={s.id === step ? "step" : undefined}
                  className="group w-full text-left disabled:cursor-default"
                >
                  <span className={cn("block h-1.5 rounded-full transition-colors", s.id <= step ? "bg-slate-900" : "bg-slate-200")} />
                  <span className={cn("mt-1.5 block truncate text-xs", s.id === step ? "font-semibold text-slate-900" : s.id < step ? "text-slate-600 group-hover:text-slate-900" : "text-slate-400")}>
                    <span className="sm:hidden">{s.short}</span>
                    <span className="hidden sm:inline">
                      {s.id}. {s.title}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-3 flex items-center justify-between gap-3">
            <Button type="button" variant="ghost" onClick={() => goTo(step - 1)} disabled={step === 1} className={cn(step === 1 && "invisible")}>
              Geri
            </Button>
            <Button type="button" onClick={next} disabled={busy}>
              {busy ? "Kontrol ediliyor…" : step >= 3 ? "Bana özel destekleri hazırla" : "Devam et"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WizardSkeleton() {
  return (
    <div className="mx-auto max-w-2xl" aria-busy="true">
      <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
      <div className="mt-2 h-8 w-64 animate-pulse rounded bg-slate-200" />
      <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-slate-200" />
      <div className="mt-8 space-y-6 rounded-2xl border border-slate-200 bg-white p-8">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
            <div className="mt-2 h-10 animate-pulse rounded-lg bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
