const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export const isDate = (v: string) => ISO.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
/** "2021-03-15" → "15.03.2021"; yarım yazılan metin olduğu gibi kalır */
export const showDate = (v: string) => v.replace(ISO, "$3.$2.$1");

/** Yazılanı saklanacak değere çevirir: tarih tamamsa ISO, değilse noktaları eklenmiş metin. */
export function typeDate(raw: string, shown = ""): string {
  if (ISO.test(raw)) return raw;
  const text = raw.replace(/[^\d.]+/g, ".").replace(/\.{2,}/g, ".").replace(/^\./, "").replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{1,2}\.\d{2})(\d)/, "$1.$2").slice(0, 10);
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  if (raw.length < shown.length) return text; // siliyor: nokta geri eklenmez
  return /^(\d{2}|\d{1,2}\.\d{2})$/.test(text) ? `${text}.` : text;
}
