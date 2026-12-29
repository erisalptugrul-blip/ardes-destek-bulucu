import { buttonClass } from "@/shared/ui";
import { CONSULTANCY as C, serviceFor } from "./config";

/** Teşvik detaylarında gösterilen danışmanlık yönlendirmesi */
export function ConsultancyBox({ programCode, eligible = true }: { programCode: string; eligible?: boolean }) {
  const service = serviceFor(programCode);
  const ext = { target: "_blank", rel: "sponsored noopener noreferrer" };
  return (
    <section aria-label="Danışmanlık desteği" className="rounded-xl bg-slate-900 p-5 text-slate-200">
      <p className="text-sm text-slate-200">{C.name}</p>
      <p className="mt-2 text-lg font-semibold leading-snug text-white">{eligible ? "Bu başvuruyu uzmana hazırlatın" : "Eksiklerinizi uzmanla tamamlayın"}</p>
      <p className="mt-1.5 text-sm">
        {eligible
          ? `${C.name}, ${service.title} hizmetiyle süreci baştan sona sizinle yürütür.`
          : `${C.name} eksik şartları nasıl tamamlayacağınızı ve size uygun diğer destekleri sizinle değerlendirir.`}
      </p>
      <ul className="mt-3 space-y-1.5 text-sm">
        {C.steps.map((s) => (
          <li key={s} className="flex gap-2">
            <span aria-hidden className="text-accent-light">✓</span>
            {s}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <a href={C.assessmentUrl} {...ext} className={buttonClass("accent")}>
          Ücretsiz ön değerlendirme
        </a>
        <a href={C.contactUrl} {...ext} className="text-sm font-medium text-white underline underline-offset-4">
          Soru sor
        </a>
        {C.whatsapp && (
          <a href={`https://wa.me/${C.whatsapp}`} {...ext} className="text-sm font-medium text-white underline underline-offset-4">
            WhatsApp
          </a>
        )}
        {C.phone && (
          <a href={`tel:${C.phone.replace(/\s/g, "")}`} className="text-sm font-medium text-white underline underline-offset-4">
            {C.phone}
          </a>
        )}
        <a href={service.url} {...ext} className="text-sm font-medium text-white underline underline-offset-4">
          Hizmeti incele
        </a>
      </div>
    </section>
  );
}
