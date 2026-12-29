import { buttonClass, cn } from "@/shared/ui";
import { CONSULTANCY as C, serviceFor } from "./config";

const ext = { target: "_blank", rel: "sponsored noopener noreferrer" };

/** İçerik arasına giren kart. Metin, bulunduğu yere göre verilir. */
export function AdCard({ title, text, programCode, className }: { title: string; text: string; programCode?: string; className?: string }) {
  return (
    <aside aria-label={C.name} className={cn("flex flex-col rounded-2xl bg-accent p-5 text-white sm:p-6", className)}>
      <p className="text-sm font-semibold">{C.name}</p>
      <p className="mt-3 text-xl font-bold leading-snug tracking-tight">{title}</p>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed">{text}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-5">
        <a href={C.assessmentUrl} {...ext} className={buttonClass("secondary")}>
          Ücretsiz ön değerlendirme
        </a>
        <a href={programCode ? serviceFor(programCode).url : C.contactUrl} {...ext} className="text-sm font-semibold underline underline-offset-4">
          {programCode ? "Hizmeti incele" : "Soru sor"}
        </a>
      </div>
    </aside>
  );
}

/** Tam genişlikte bant */
export function AdBand({ title, text }: { title: string; text: string }) {
  return (
    <aside aria-label={C.name} className="bleed bg-accent text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold">{C.name}</p>
          <p className="mt-3 text-3xl font-bold leading-tight tracking-tight">{title}</p>
          <p className="mt-3 leading-relaxed">{text}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <a href={C.assessmentUrl} {...ext} className={buttonClass("secondary", "px-6 text-base")}>
            Ücretsiz ön değerlendirme
          </a>
          <a href={C.contactUrl} {...ext} className="inline-flex min-h-11 items-center rounded-lg px-5 font-semibold ring-1 ring-inset ring-white/70 hover:bg-white/10">
            Soru sor
          </a>
        </div>
      </div>
    </aside>
  );
}
