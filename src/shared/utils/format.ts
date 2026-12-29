// "₺" bazı yazı tiplerinde "£" gibi göründüğü için "TL" yazılır.
const tl = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
const dateTime = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });

export const formatTL = (n: number | null | undefined) => (n == null ? "—" : `${tl.format(n)}\u00a0TL`);
export const formatNumber = (n: number | null | undefined) => (n == null ? "—" : int.format(n));
export const formatDate = (d: Date | null | undefined) => (d ? date.format(d) : "—");
export const formatDateTime = (d: Date | null | undefined) => (d ? dateTime.format(d) : "—");

export function formatRange(min: number | null, max: number | null): string {
  if (min == null && max == null) return "Hesaplanamadı";
  if (!min) return `En fazla ${formatTL(max)}`;
  if (max == null || min === max) return formatTL(min);
  return `${formatTL(min)} – ${formatTL(max)}`;
}

/** "42.000.000", "42000000,50", "42 000 000" → number */
export function parseTurkishNumber(raw: string): number | null {
  const s = raw.trim().replace(/\s|₺|TL/gi, "");
  if (!s) return null;
  const normalized = s.replace(/\./g, "").replace(",", ".");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}
