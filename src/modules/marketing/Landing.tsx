"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { StepBasics, type WizardOptions } from "@/modules/match-wizard/components/Steps";
import { CountStatus, MatchCircles, MeterBar, usePossibleCount } from "@/modules/match-wizard/components/MatchMeter";
import { basicsProgress, clearSavedResult, INITIAL_STATE, loadDraft, saveDraft, validateStep, type FieldErrors, type WizardState } from "@/modules/match-wizard/state";
import { Button } from "@/shared/ui";

function Shell({ progress = 0, count = null, total, children }: { progress?: number; count?: number | null; total?: number; children: ReactNode }) {
  return (
    <section data-home className="bleed -my-10 overflow-x-clip bg-slate-900 text-white">
      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl content-center items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_30rem] lg:gap-16 lg:py-14">
        <div>
          <h1 className="text-[2.5rem] font-bold leading-[1.04] tracking-tight sm:text-6xl">Şirketinize uygun devlet desteklerini öğrenin.</h1>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-200 lg:mt-6">Formu doldurun, yalnızca size uyan destekleri gösterelim.</p>
          <div className="mt-12 hidden lg:block">
            <MatchCircles count={count} progress={progress} total={total} />
          </div>
        </div>
        <MeterBar className="-my-3 border-b border-slate-700 lg:hidden" count={count} progress={progress} step={1} />
        <div className="rounded-3xl bg-white p-5 text-slate-900 sm:p-8">{children}</div>
      </div>
    </section>
  );
}

export function LandingFallback({ programCount }: { programCount?: number }) {
  return (
    <Shell count={programCount} total={programCount}>
      <div className="h-[31rem] space-y-6" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none" />
        ))}
      </div>
    </Shell>
  );
}

const noopSubscribe = () => () => {};

/** Ana sayfa formun ilk adımıdır; geri kalanı /eslestir'de aynı taslakla sürer */
export function Landing(props: { options: WizardOptions; programCount: number }) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false); // taslak yalnız tarayıcıda okunur
  return isClient ? <HomeForm {...props} /> : <LandingFallback programCount={props.programCount} />;
}

function HomeForm({ options, programCount }: { options: WizardOptions; programCount: number }) {
  const router = useRouter();
  const [state, setState] = useState<WizardState>(() => loadDraft()?.state ?? INITIAL_STATE);
  const [errors, setErrors] = useState<FieldErrors>({});

  const count = usePossibleCount(state, 1, options.extraFields, programCount);

  useEffect(() => saveDraft(state, 1), [state]);

  const submit = () => {
    const errs = validateStep(1, state, options.extraFields);
    setErrors(errs);
    const first = Object.keys(errs).find((k) => errs[k as keyof FieldErrors]);
    if (first) return document.getElementById(first)?.focus();
    clearSavedResult();
    saveDraft(state, 2);
    router.push("/eslestir");
  };

  return (
    <Shell progress={basicsProgress(state)} count={count} total={programCount}>
      <CountStatus count={count} />
      <form
        noValidate
        aria-label="Destek formu"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <StepBasics
          compact
          state={state}
          errors={errors}
          set={(key, value) => {
            setState((s) => ({ ...s, [key]: value }));
            setErrors((e) => ({ ...e, [key]: undefined }));
          }}
          setExtra={() => {}}
          options={options}
        />
        <Button type="submit" variant="accent" className="mt-7 min-h-13 w-full text-base">
          Devam et
        </Button>
        <p className="mt-3 text-center text-sm text-slate-600">Üyelik gerekmez.</p>
      </form>
    </Shell>
  );
}
