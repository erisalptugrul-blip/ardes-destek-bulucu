import { CONSULTANCY } from "@/modules/consultancy/config";
import type { MatchResultItem } from "@/modules/matching/schemas";
import { callInfo, callText } from "@/modules/programs/public";
import { SITE } from "@/modules/site/config";
import { formatDate, formatTL } from "@/shared/utils/format";

/** Yalnızca yazdırırken / PDF kaydederken görünen sade rapor */
export function PrintReport({ groups, companyName, asOf, amount }: { groups: { title: string; items: MatchResultItem[] }[]; companyName: string; asOf: string; amount: (r: MatchResultItem) => string }) {
  const now = Date.parse(asOf);
  return (
    <div className="hidden text-[11pt] leading-snug text-black print:block">
      <p className="flex justify-between border-b border-black pb-2 text-[10pt]">
        <strong>{SITE.name}</strong>
        <span>{formatDate(new Date(asOf))}</span>
      </p>
      <p className="mt-5 text-[20pt] font-bold">{companyName || "Şirketiniz"} için uygun destekler</p>
      {groups
        .filter((g) => g.items.length > 0)
        .map((g) => (
          <section key={g.title} className="mt-6">
            <h2 className="break-after-avoid text-[14pt] font-bold">
              {g.title} ({g.items.length})
            </h2>
            {g.items.map((r) => (
              <div key={r.program.id} className="break-inside-avoid border-t border-slate-300 py-3 first-of-type:mt-2">
                <p className="flex justify-between gap-6 font-bold">
                  <span>{r.program.name}</span>
                  <span className="shrink-0">{amount(r)}</span>
                </p>
                <p className="flex justify-between gap-6 text-[10pt]">
                  <span>{r.program.institution}</span>
                  <span className="shrink-0">{callText(callInfo(r.program.calls, now))}</span>
                </p>
                <p className="mt-1">{r.program.summary}</p>
                {r.benefits
                  .filter((b) => b.note)
                  .map((b) => (
                    <p key={b.name} className="mt-1 text-[10pt]">
                      <strong>{b.name}</strong>
                      {b.max != null && r.benefits.length > 1 && ` (en fazla ${formatTL(b.max)})`}: {b.note}
                    </p>
                  ))}
                {r.missingDocuments.length > 0 && <p className="mt-1 text-[10pt]">Belgeler: {r.missingDocuments.map((d) => d.name).join("; ")}.</p>}
              </div>
            ))}
          </section>
        ))}
      <p className="mt-6 break-inside-avoid border-t border-black pt-3 text-[10pt]">
        Bu bir ön değerlendirmedir; nihai kararı ilgili kurum verir. Başvurudan önce güncel duyuruyu kontrol edin. Başvuru danışmanlığı: {CONSULTANCY.name},{" "}
        {CONSULTANCY.siteUrl.replace("https://", "")}
      </p>
    </div>
  );
}
