import Link from "next/link";
import { AdBand } from "@/modules/consultancy/ArAd";
import { PageBand } from "./PageBand";
import type { PublicProgram } from "@/modules/programs/public";

/** Her hazırlık adımı bir kural alanına bağlıdır; hangi destekleri açtığı verilerden hesaplanır. */
const STEPS = [
  { fact: "extra.kosgeb_registered", title: "KOSGEB kaydınızı ve işletme beyanınızı güncelleyin", text: "e-Devlet üzerinden yapılır. Beyan güncel değilse KOSGEB başvurusu ilerlemez." },
  { fact: "extra.no_public_debt", title: "SGK ve vergi borcunuzu kapatın ya da yapılandırın", text: "Düzenli ödenen yapılandırma engel sayılmaz. Taksiti aksatmak ise hakkı düşürebilir." },
  { fact: "company.legal_form", title: "Hukuki yapınızı kontrol edin", text: "Bazı destekler şahıs işletmelerine kapalıdır. Tür değişikliğinin vergi sonucu olur; önce mali müşavirinize danışın." },
  { fact: "extra.industry_registry", title: "Sanayi sicil belgenizi alın", text: "İmalat yapan işletmeler içindir. Belgenin başvuru günü geçerli olması gerekir." },
  { fact: "extra.teknogirisim_badge", title: "Teknogirişim rozeti alın", text: "Teknoloji tabanlı girişimler içindir. Rozetin başvuru günü geçerli olması gerekir." },
  { fact: "extra.digital_maturity_report", title: "Dijital dönüşüm raporu alın", text: "TÜSSİDE, MEXT veya İHKİM merkezinden alınır. Başvuru raporun geçerlilik süresi içinde yapılmalıdır." },
  { fact: "extra.turkish_trademark", title: "Markanızı Türkiye'de tescil ettirin", text: "Yurt dışı marka desteğinin ön koşuludur. Başvuru TÜRKPATENT'e yapılır." },
  { fact: "extra.advanced_entrepreneur_training", title: "İleri girişimcilik eğitimini tamamlayın", text: "KOSGEB'in iş geliştirme desteğine başvurmadan önce bitmiş olmalıdır." },
];

const SHOWN = 5;

function ProgramLinks({ items }: { items: PublicProgram[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((p) => (
        <li key={p.code}>
          <Link href={`/destekler/${p.slug}`} className="underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">
            {p.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function PrepGuide({ programs }: { programs: PublicProgram[] }) {
  const steps = STEPS.map((s) => ({ ...s, opens: programs.filter((p) => p.facts.includes(s.fact)) }))
    .filter((s) => s.opens.length > 0)
    .sort((a, b) => b.opens.length - a.opens.length);
  return (
    <div className="-mb-10">
      <PageBand title="Çağrı açılmadan hazır olun" lead="Aşağıdaki adımlar en çok desteğin kapısını açandan başlayarak sıralandı." />
      <ol className="mt-4 [&>li:first-child]:border-t-0">
        {steps.map((s) => (
          <li key={s.fact} className="grid gap-4 border-t border-slate-200 py-7 md:grid-cols-[7rem_minmax(0,1.2fr)_minmax(0,1fr)] md:gap-8">
            <p className="flex items-baseline gap-2 md:block">
              <strong className="text-6xl font-bold leading-[0.85] tracking-tight text-accent">{s.opens.length}</strong>
              <span className="text-sm text-slate-600 md:mt-1 md:block">destekte isteniyor</span>
            </p>
            <div>
              <h2 className="text-xl font-bold leading-snug tracking-tight">{s.title}</h2>
              <p className="mt-2 leading-relaxed text-slate-700">{s.text}</p>
            </div>
            <div className="text-sm">
              <ProgramLinks items={s.opens.slice(0, SHOWN)} />
              {s.opens.length > SHOWN && (
                <details className="group mt-1.5">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-semibold text-slate-900 underline underline-offset-4 group-open:hidden [&::-webkit-details-marker]:hidden">
                    {s.opens.length - SHOWN} desteği daha göster
                  </summary>
                  <ProgramLinks items={s.opens.slice(SHOWN)} />
                </details>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="mb-14 rounded-2xl bg-slate-100 p-5 leading-relaxed text-slate-800">
        <strong>Harcamadan önce sorun.</strong> Bazı programlarda başvurudan önce yapılan harcama desteklenmez, ihracat desteklerinde ise başvuru harcamadan sonra yapılır.
      </p>
      <AdBand title="Eksiklerinizi birlikte kapatın" text="AR Danışmanlık hangi belgenin eksik olduğunu çıkarır, dosyanızı çağrı açılmadan hazırlar." />
    </div>
  );
}
