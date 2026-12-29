// Veritabanısız önizleme: gerçek sihirbaz + sonuç paneli + kural motoru, tarayıcıda çalışır.
// Yalnızca /api/match isteği sunucu yerine aynı saf motorla (evaluateProgramMatch) yanıtlanır.
import { Fragment, useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import facts from "../prisma/data/facts.json";
import docs from "../prisma/data/documents.json";
import { isPossible } from "../src/modules/matching/possible";
import insts from "../prisma/data/institutions.json";
import lists from "../prisma/data/reference-lists.json";
import rawPrograms from "virtual:programs";
import { INVESTMENT_REGIONS, NACE, PROVINCES, SME_THRESHOLDS } from "../prisma/seed/reference";
import { Landing } from "@/modules/marketing/Landing";
import { ProfileWizard } from "@/modules/match-wizard/components/ProfileWizard";
import { evaluateProgramMatch, type MatchContext } from "@/modules/matching/evaluate-program-match";
import { matchRequestSchema, type MatchResultItem } from "@/modules/matching/schemas";
import { describeRule, labelSaysItAll } from "@/modules/programs/describe";
import { CallCalendar } from "@/modules/programs/components/CallCalendar";
import { ProgramBrowser } from "@/modules/programs/components/ProgramBrowser";
import { ProgramDetailView, type ConditionView } from "@/modules/programs/components/ProgramDetailView";
import { similarPrograms, topAmount, type PublicCall, type PublicProgram } from "@/modules/programs/public";
import { PrivacyNotice } from "@/modules/leads/PrivacyNotice";
import { PrepGuide } from "@/modules/site/PrepGuide";
import { ProvinceExplorer } from "@/modules/site/ProvinceExplorer";
import { SiteFooter, SiteHeader } from "@/modules/site/SiteChrome";
import { trEndOfDay, trStartOfDay } from "@/shared/utils/dates";
import { programDefinitionSchema, type DefNode, type ProgramDefinition } from "@/modules/programs/definition/schema";

declare const STATIC_SITE: boolean; // build.mjs: sunucusuz site (docs/) mi, tek dosyalık önizleme mi
declare const PREVIEW_URL: string;
if (!STATIC_SITE && PREVIEW_URL) (globalThis as { __shareUrl?: string }).__shareUrl = PREVIEW_URL;
const programs = rawPrograms.map((p) => programDefinitionSchema.parse(p));
const publicCalls = (p: ProgramDefinition): PublicCall[] =>
  p.calls.map((c) => ({
    title: c.title ?? null,
    opensAt: c.opensAt ? trStartOfDay(c.opensAt).toISOString() : null,
    closesAt: c.closesAt ? trEndOfDay(c.closesAt).toISOString() : null,
    isContinuous: !!c.continuous,
    note: c.note ?? null,
  }));
const factKeys = (n: DefNode): string[] => (n.type === "rule" ? [n.fact] : n.items.flatMap(factKeys));
const instName = Object.fromEntries(insts.institutions.map((i) => [i.code, i.name]));
const factMap = Object.fromEntries(facts.facts.map((f) => [f.key, { ...f, unit: "unit" in f ? (f.unit as string) : null }]));
const listNames = Object.fromEntries(lists.lists.map((l) => [l.code, l.name]));
const naceNames = Object.fromEntries(NACE.map((n) => [n.code, n.title]));
const provinceNames: Record<string, string> = Object.fromEntries(PROVINCES);
const codeByName = new Map(PROVINCES.map(([c, n]) => [n, c]));
const regionByProvince = Object.fromEntries(
  Object.entries(INVESTMENT_REGIONS).flatMap(([r, names]) => names.map((n) => [codeByName.get(n)!, Number(r)])),
);
const smeThresholds = SME_THRESHOLDS.rows.map((t) => ({ ...t }));
const context = (): MatchContext => ({
  asOf: new Date(),
  references: { regionByProvince, smeThresholds },
  lists: Object.fromEntries(lists.lists.map((l) => [l.code, l.items.map((i) => i.value)])),
  factCatalog: factMap,
  documentCatalog: Object.fromEntries(docs.documents.map((d) => [d.code, d])),
  provinceNames,
  listNames,
});

const RANK = { ELIGIBLE: 0, PARTIAL: 1, NOT_ELIGIBLE: 2 } as const;
const realFetch = window.fetch.bind(window);
window.fetch = async (url, init) => {
  if (url === "/api/leads") return Response.json({ data: { received: true } }); // önizleme: hiçbir yere gönderilmez
  if (url !== "/api/match" && url !== "/api/match/count") return realFetch(url as RequestInfo, init);
  await new Promise((r) => setTimeout(r, url === "/api/match" ? 250 : 0));
  const { company: c } = matchRequestSchema.parse(JSON.parse(String(init?.body)));
  const profile = {
    legalForm: c.legalForm ?? null, provinceCode: c.provinceCode ?? null, primaryNaceCode: c.primaryNaceCode ?? null,
    foundedAt: c.foundedAt ? new Date(`${c.foundedAt}T00:00:00Z`) : null, employeeCount: c.employeeCount ?? null,
    annualRevenue: c.annualRevenue ?? null, balanceSheetTotal: c.balanceSheetTotal ?? null, isExporter: c.isExporter ?? null,
    exportRevenue: c.exportRevenue ?? null, hasWomanFounder: c.hasWomanFounder ?? null, hasYoungFounder: c.hasYoungFounder ?? null,
    plannedInvestmentAmount: c.plannedInvestmentAmount ?? null, extraFacts: c.extraFacts, documents: c.documents,
  };
  const ctx = context();
  const results: MatchResultItem[] = programs.map((p) => ({
    program: { id: p.code, code: p.code, slug: p.slug, name: p.name, summary: p.summary, institution: instName[p.institution], supportTypes: p.supportTypes, verified: !!p.verifiedAt, calls: publicCalls(p) },
    ...evaluateProgramMatch(profile, p, ctx),
  }));
  results.sort((a, b) => Number(a.status === "NOT_ELIGIBLE") - Number(b.status === "NOT_ELIGIBLE") || b.matchScore - a.matchScore || RANK[a.status] - RANK[b.status] || (b.estimatedSupport.max ?? 0) - (a.estimatedSupport.max ?? 0));
  if (url === "/api/match/count") return Response.json({ data: { possible: results.filter(isPossible).length, total: results.length } });
  const n = (s: string) => results.filter((r) => r.status === s).length;
  return Response.json({
    data: { asOf: ctx.asOf.toISOString(), engineVersion: "onizleme", results,
      summary: { evaluated: results.length, eligible: n("ELIGIBLE"), partial: n("PARTIAL"), notEligible: n("NOT_ELIGIBLE") } },
  });
};

const options = {
  provinces: PROVINCES.map(([code, name]) => ({ code, name, region: regionByProvince[code] })).sort((a, b) => a.name.localeCompare(b.name, "tr")),
  naceCodes: NACE.filter((n) => n.level > 1),
  extraFields: facts.facts
    .filter((f) => "showInForm" in f && f.showInForm)
    .map((f) => ({ name: f.key.slice(6), label: f.label, dataType: f.dataType, unit: "unit" in f ? (f.unit as string) : null, description: "description" in f ? (f.description as string) : null })),
  smeThresholds,
  leadForm: false, // önizleme paylaşılabilir: kayıt almayan bir "beni arayın" formu gösterilmez
};

const toView = (n: DefNode): ConditionView =>
  n.type === "rule"
    ? { type: "rule", label: n.label, severity: n.severity.toUpperCase(), detail: labelSaysItAll(n.operator) ? null : describeRule({ operator: n.operator.toUpperCase(), value: n.value, fact: factMap[n.fact] }, listNames, provinceNames, naceNames) }
    : { type: "group", label: n.label ?? null, any: n.logic === "any", severity: n.severity.toUpperCase(), children: n.items.map(toView) };

const topProvinces = (p: ProgramDefinition) => {
  const r = p.eligibility.items.find((n) => n.type === "rule" && n.fact === "company.province" && n.operator === "in");
  return r?.type === "rule" ? (r.value as string[]) : null;
};
const publicPrograms: PublicProgram[] = programs
  .map((p) => ({ code: p.code, slug: p.slug, name: p.name, summary: p.summary, institution: instName[p.institution], supportTypes: p.supportTypes, calls: publicCalls(p), facts: [...new Set(p.eligibility.items.flatMap(factKeys))], max: topAmount(p.benefits), provinces: topProvinces(p) }))
  .sort((a, b) => a.institution.localeCompare(b.institution, "tr") || a.name.localeCompare(b.name, "tr"));
const docByCode = Object.fromEntries(docs.documents.map((d) => [d.code, d]));

function ProgramPage({ slug, now }: { slug: string; now: number }) {
  const p = programs.find((x) => x.slug === slug);
  if (!p) return <p>Sayfa bulunamadı.</p>;
  return (
    <ProgramDetailView
      similar={similarPrograms({ code: p.code, institution: instName[p.institution], supportTypes: p.supportTypes }, publicPrograms, now)}
      p={{
        code: p.code, slug: p.slug, name: p.name, summary: p.summary, institution: instName[p.institution], supportTypes: p.supportTypes, verified: !!p.verifiedAt, calls: publicCalls(p),
        benefits: p.benefits.map((b) => ({ name: b.name, rate: b.rate ?? null, min: b.min ?? null, max: b.max ?? null, notes: b.notes ?? null, conditional: !!b.when })),
        conditions: p.eligibility.items.map(toView),
        documents: p.documents.map((d) => ({ name: docByCode[d.code].name, mandatory: d.mandatory, conditional: !!d.when, whereToGet: docByCode[d.code].whereToGet ?? null })),
        sources: p.sources.map((s) => ({ title: s.title, url: s.url ?? null, accessedAt: s.accessedAt ?? null })),
        legislationRef: p.legislationRef ?? null, officialUrl: p.officialUrl ?? null,
      }}
    />
  );
}

// ── Sunucusuz sitede adres "#/yol"dur: geri tuşu, yeni sekme ve paylaşılan bağlantı çalışır ──
const hashPath = () => (location.hash.startsWith("#/") ? decodeURI(location.hash.slice(1)) : "/");
const scrolls = new Map<string, number>();
let linkClicked = false;
if (STATIC_SITE) {
  history.scrollRestoration = "manual";
  let current = hashPath();
  window.addEventListener("scroll", () => scrolls.set(current, window.scrollY), { passive: true });
  window.addEventListener("click", (e) => { linkClicked = !!(e.target as Element).closest?.("a[href^='#/']"); }, true);
  window.addEventListener("popstate", () => {
    const next = hashPath();
    if (next === current) return;
    current = next;
    window.dispatchEvent(new CustomEvent("preview:go", { detail: next }));
  });
}
const TITLES: Record<string, string> = { "/destekler": "Destekler", "/cagri-takvimi": "Çağrı takvimi", "/iller": "İllere göre teşvikler", "/hazirlik": "Hazırlık rehberi", "/kvkk": "Kişisel verileriniz", "/eslestir": "Destek formu" };

function App() {
  const [path, setPath] = useState(STATIC_SITE ? hashPath : "/");
  const [listOpened, setListOpened] = useState(path === "/destekler");
  useEffect(() => {
    const go = (e: Event) => { document.documentElement.style.overflow = ""; const to = (e as CustomEvent<string>).detail; if (to === "/destekler") setListOpened(true); setPath(to); if (!STATIC_SITE) window.scrollTo(0, 0); };
    window.addEventListener("preview:go", go);
    return () => window.removeEventListener("preview:go", go);
  }, []);
  useLayoutEffect(() => {
    if (!STATIC_SITE) return;
    const name = TITLES[path] ?? programs.find((p) => path === `/destekler/${p.slug}`)?.name;
    document.title = name ? `${name} · ARDES Destek Bulucu` : "ARDES Destek Bulucu";
    window.scrollTo(0, linkClicked ? 0 : (scrolls.get(path) ?? 0)); // geri dönünce kaldığı yer
    linkClicked = false;
  }, [path]);
  const [now] = useState(() => Date.now());
  const slug = path.match(/^\/destekler\/(.+)/)?.[1];
  const page = slug ? <ProgramPage slug={slug} now={now} />
    : path === "/destekler" ? null
    : path === "/cagri-takvimi" ? <CallCalendar programs={publicPrograms} now={now} />
    : path === "/iller" ? <ProvinceExplorer programs={publicPrograms} provinces={options.provinces} investmentSlug="yatirim-tesvik-belgesi-9903" />
    : path === "/hazirlik" ? <PrepGuide programs={publicPrograms} />
    : path === "/kvkk" ? <PrivacyNotice controller={null} version="önizleme" />
    : path === "/eslestir" ? <ProfileWizard options={options} />
    : <Landing options={options} programCount={publicPrograms.length} />;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        {/* Liste bir kez açılınca yerinde kalır: destekten geri dönünce filtre ve sıralama kaybolmaz */}
        {listOpened && <div hidden={path !== "/destekler"}><ProgramBrowser programs={publicPrograms} now={now} /></div>}
        <Fragment key={path}>{page}</Fragment>
      </main>
      <SiteFooter extra={<p>{STATIC_SITE ? "Girdiğiniz bilgiler cihazınızdan çıkmaz, hiçbir yere gönderilmez." : "Deneme sürümüdür; girdiğiniz bilgiler hiçbir yere gönderilmez."}</p>} />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
