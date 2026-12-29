import { formatTL } from "@/shared/utils/format";

// Herkese açık sayfaların kullandığı sade program biçimi (sunucu ve önizleme aynı tipi üretir).

export interface PublicCall {
  title: string | null;
  opensAt: string | null;
  closesAt: string | null;
  isContinuous: boolean;
  note: string | null;
}
export interface PublicProgram {
  code: string;
  slug: string;
  name: string;
  summary: string;
  institution: string;
  supportTypes: string[];
  calls: PublicCall[];
  /** Kurallarda kullanılan alan anahtarları (hazırlık rehberi için) */
  facts: string[];
  /** Tek kalemde en yüksek üst sınır (TL); tutarı belli değilse null */
  max: number | null;
  /** Yalnızca belli illerde veriliyorsa il kodları */
  provinces: string[] | null;
}

/** Kalemlerin en yüksek üst sınırı. Kalemler birbirinin yerine geçebildiği için toplanmaz. */
export const topAmount = (benefits: { max?: number | null }[]) => benefits.reduce<number | null>((a, b) => (b.max != null && (a === null || b.max > a) ? b.max : a), null);

/** Kısa tutar: "10 milyon TL", "1,5 milyon TL", "97.500 TL" */
export const shortTL = (n: number) => (n >= 1e9 ? `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(n / 1e9)} milyar\u00a0TL` : n >= 1e6 ? `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: n >= 1e7 ? 0 : 1 }).format(n / 1e6)} milyon\u00a0TL` : formatTL(n));

/** Listede önce en çok aranan kurumlar gelir */
const INSTITUTION_ORDER = ["KOSGEB", "TUBITAK", "SANAYI", "YTB", "TB", "TICARET", "HIZMET", "SGK", "ISKUR", "TKDK", "AJANS", "TARIM", "GIB"];
const rankOf = (p: PublicProgram) => {
  const i = INSTITUTION_ORDER.indexOf(p.code.split("-")[0]);
  return i < 0 ? INSTITUTION_ORDER.length : i;
};

export const SORTS = { onerilen: "Önerilen", tarih: "Son günü yaklaşan", tutar: "Tutarı yüksek", ad: "A'dan Z'ye" } as const;
export type SortKey = keyof typeof SORTS;
export type Row = { p: PublicProgram; i: CallInfo };

const STATE_RANK: Record<CallState, number> = { open: 0, continuous: 0, upcoming: 1, closed: 2, unknown: 2 };
const isCredit = (p: PublicProgram) => p.supportTypes.includes("KREDI");
export function sortRows(rows: Row[], key: SortKey): Row[] {
  const byName = (a: Row, b: Row) => a.p.name.localeCompare(b.p.name, "tr");
  const by: Record<SortKey, (a: Row, b: Row) => number> = {
    ad: byName,
    tutar: (a, b) => (b.p.max ?? -1) - (a.p.max ?? -1) || byName(a, b),
    tarih: (a, b) => (a.i.state === "open" ? (a.i.days ?? 1e8) : 1e9) - (b.i.state === "open" ? (b.i.days ?? 1e8) : 1e9) || STATE_RANK[a.i.state] - STATE_RANK[b.i.state] || byName(a, b),
    onerilen: (a, b) => Number(isCredit(a.p)) - Number(isCredit(b.p)) || STATE_RANK[a.i.state] - STATE_RANK[b.i.state] || rankOf(a.p) - rankOf(b.p) || (b.p.max ?? 0) - (a.p.max ?? 0) || byName(a, b),
  };
  return [...rows].sort(by[key]);
}

/** Aynı işe yarayan destekler: ortak plan, ortak tür, aynı kurum */
export function similarPrograms(self: { code: string; institution: string; supportTypes: string[] }, all: PublicProgram[], now: number, limit = 3): PublicProgram[] {
  const me = all.find((p) => p.code === self.code);
  const needs = new Set(me?.facts.filter((f) => f.startsWith("extra.need_")));
  return all
    .filter((p) => p.code !== self.code && isCredit(p) === self.supportTypes.includes("KREDI"))
    .map((p) => ({
      p,
      score:
        p.facts.filter((f) => needs.has(f)).length * 4 +
        p.supportTypes.filter((t) => self.supportTypes.includes(t)).length * 2 +
        Number(p.institution === self.institution) -
        STATE_RANK[callInfo(p.calls, now).state] -
        Number(p.provinces !== null) * 3,
    }))
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name, "tr"))
    .slice(0, limit)
    .map((x) => x.p);
}

export type CallState = "open" | "upcoming" | "continuous" | "closed" | "unknown";
export interface CallInfo {
  state: CallState;
  call: PublicCall | null;
  /** open: kapanışa, upcoming: açılışa kalan gün */
  days: number | null;
}

const DAY = 86_400_000;
const trDate = (t: number) => Math.floor((t + 3 * 3_600_000) / DAY); // Türkiye sabit UTC+3

/** Bir programın öne çıkarılacak dönemi: açık > yaklaşan > sürekli > son kapanan */
export function callInfo(calls: PublicCall[], now: number): CallInfo {
  const t = (s: string | null) => (s ? Date.parse(s) : null);
  const dated = calls.filter((c) => !c.isContinuous && (c.opensAt || c.closesAt)); // tarihsiz dönem "açık" sayılmaz
  const open = dated
    .filter((c) => (t(c.opensAt) ?? 0) <= now && (t(c.closesAt) ?? Infinity) >= now)
    .sort((a, b) => (t(a.closesAt) ?? Infinity) - (t(b.closesAt) ?? Infinity))[0];
  if (open) return { state: "open", call: open, days: open.closesAt ? trDate(t(open.closesAt)!) - trDate(now) : null };
  const next = dated.filter((c) => (t(c.opensAt) ?? 0) > now).sort((a, b) => t(a.opensAt)! - t(b.opensAt)!)[0];
  if (next) return { state: "upcoming", call: next, days: trDate(t(next.opensAt)!) - trDate(now) };
  const cont = calls.find((c) => c.isContinuous);
  if (cont) return { state: "continuous", call: cont, days: null };
  const last = dated.sort((a, b) => (t(b.closesAt) ?? 0) - (t(a.closesAt) ?? 0))[0];
  return last ? { state: "closed", call: last, days: null } : { state: "unknown", call: null, days: null };
}

const dayMonth = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" });
const full = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
export const formatDay = (iso: string) => dayMonth.format(new Date(iso));
export const formatFullDay = (iso: string) => full.format(new Date(iso));

/** Bugünden farklı bir yıla düşen tarihte yıl da yazılır ("3 Mart 2027") */
function shortDay(iso: string, daysAhead: number): string {
  const year = (t: number) => new Date(t + 3 * 3_600_000).getUTCFullYear();
  const t = Date.parse(iso);
  return year(t) === year(t - daysAhead * DAY) ? formatDay(iso) : formatFullDay(iso);
}

/** "Son gün 31 Aralık", "Açılış 12 Ocak 2027" gibi kısa durum metni */
export function callText(i: CallInfo): string {
  switch (i.state) {
    case "open":
      if (!i.call?.closesAt) return "Başvuru açık";
      return i.days === 0 ? "Bugün son gün" : `Son gün ${shortDay(i.call.closesAt, i.days ?? 0)}`;
    case "upcoming":
      return `Açılış ${shortDay(i.call!.opensAt!, i.days ?? 0)}`;
    case "continuous":
      return "Sürekli başvuru";
    case "closed":
      return "Yeni dönem bekleniyor";
    default:
      return "Dönemi teyit edilmeli";
  }
}

export const SUPPORT_TYPE_LABEL: Record<string, string> = {
  HIBE: "Hibe",
  GERI_ODEMELI: "Faizsiz geri ödemeli",
  FAIZ_DESTEGI: "Faiz desteği",
  VERGI_INDIRIMI: "Vergi indirimi",
  SGK_DESTEGI: "SGK desteği",
  KDV_ISTISNASI: "KDV istisnası",
  GUMRUK_MUAFIYETI: "Gümrük muafiyeti",
  KREDI: "Kredi ve kefalet",
  DIGER: "Hizmet, sigorta ve diğer",
};
