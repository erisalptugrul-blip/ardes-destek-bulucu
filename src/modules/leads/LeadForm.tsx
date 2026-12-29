"use client";

import Link from "next/link";
import { useState } from "react";
import { CONSULTANCY } from "@/modules/consultancy/config";
import { errorProps, Field, inputClass } from "@/modules/match-wizard/components/fields";
import type { ApiErrorBody } from "@/shared/api/http";
import { Button } from "@/shared/ui";
import { contactSchema } from "./schema";

type Errors = Partial<Record<string, string>>;

/** Sonuç sayfasındaki geri arama formu. Şirket bilgileri formdan otomatik eklenir. */
export function LeadForm({ company, companyName }: { company: unknown; companyName: string }) {
  const [v, setV] = useState({ contactName: "", phone: "", email: "", companyName, message: "", website: "" });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => {
    setV((s) => ({ ...s, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined, form: undefined }));
  };

  const show = (errs: Errors) => {
    setErrors(errs);
    const first = Object.keys(errs).find((k) => k !== "form");
    if (first) document.getElementById(`lead-${first}`)?.focus();
  };

  const submit = async () => {
    const r = contactSchema.safeParse({ ...v, consent });
    if (!r.success) return show(Object.fromEntries([...r.error.issues].reverse().map((i) => [String(i.path[0]), i.message])));
    setState("sending");
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...v, consent, company }) });
      if (res.ok) return setState("sent");
      const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
      setState("idle");
      show({ form: body?.error.message ?? "Gönderilemedi. Biraz sonra tekrar deneyin." });
    } catch {
      setState("idle");
      show({ form: "Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin." });
    }
  };

  return (
    <section id="basvuru-formu" aria-labelledby="lead-title" className="mt-12 scroll-mt-6 rounded-2xl bg-accent p-5 text-white sm:p-8 print:hidden">
      {state === "sent" ? (
        <div role="status">
          <h2 id="lead-title" className="text-2xl font-bold tracking-tight">Talebiniz alındı</h2>
          <p className="mt-2 max-w-2xl leading-relaxed">{CONSULTANCY.name} sizi arayıp listenizdeki destekleri konuşacak. Bu sayfayı PDF olarak kaydederseniz görüşmede elinizin altında olur.</p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-12">
          <div>
            <h2 id="lead-title" className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">Başvurunuzu birlikte hazırlayalım</h2>
            <p className="mt-3 leading-relaxed">
              Telefonunuzu bırakın, {CONSULTANCY.name} sizi arasın. Hangi başvurunun önce yapılacağını planlar, belgeleri toplar ve kurumla süreci takip eder.
            </p>
          </div>
          <form
            noValidate
            aria-label="Danışman beni arasın"
            onSubmit={(e) => {
              e.preventDefault();
              if (state === "idle") void submit();
            }}
            className="rounded-2xl bg-white p-5 text-slate-900 sm:p-6"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Ad soyad" htmlFor="lead-contactName" error={errors.contactName}>
                <input id="lead-contactName" autoComplete="name" value={v.contactName} onChange={set("contactName")} className={inputClass} {...errorProps("lead-contactName", errors.contactName)} />
              </Field>
              <Field label="Telefon" htmlFor="lead-phone" error={errors.phone}>
                <input id="lead-phone" type="tel" autoComplete="tel" placeholder="05xx xxx xx xx" value={v.phone} onChange={set("phone")} className={inputClass} {...errorProps("lead-phone", errors.phone)} />
              </Field>
              <Field label="Şirket" htmlFor="lead-companyName" optional error={errors.companyName}>
                <input id="lead-companyName" autoComplete="organization" value={v.companyName} onChange={set("companyName")} className={inputClass} {...errorProps("lead-companyName", errors.companyName)} />
              </Field>
              <Field label="E-posta" htmlFor="lead-email" optional error={errors.email}>
                <input id="lead-email" type="email" autoComplete="email" value={v.email} onChange={set("email")} className={inputClass} {...errorProps("lead-email", errors.email)} />
              </Field>
            </div>
            <Field label="Eklemek istediğiniz" htmlFor="lead-message" optional error={errors.message} className="mt-5">
              <textarea id="lead-message" rows={2} value={v.message} onChange={set("message")} className={inputClass} {...errorProps("lead-message", errors.message)} />
            </Field>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden value={v.website} onChange={set("website")} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
              <input
                id="lead-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  setErrors((x) => ({ ...x, consent: undefined }));
                }}
                className="mt-0.5 size-5 shrink-0 accent-slate-900"
                {...errorProps("lead-consent", errors.consent)}
              />
              <span>İletişim bilgilerimin ve formda verdiğim şirket bilgilerinin {CONSULTANCY.name} ile paylaşılmasını ve bu konuda aranmayı kabul ediyorum.</span>
            </label>
            {errors.consent && <p id="lead-consent-error" role="alert" className="mt-1.5 text-sm text-rose-700">{errors.consent}</p>}
            {errors.form && <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{errors.form}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button type="submit" variant="accent" disabled={state === "sending"} className="px-6 text-base">
                {state === "sending" ? "Gönderiliyor…" : "Beni arayın"}
              </Button>
              <Link href="/kvkk" target="_blank" className="text-sm text-slate-700 underline underline-offset-4">Kişisel verilerinizi nasıl kullanıyoruz?</Link>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
