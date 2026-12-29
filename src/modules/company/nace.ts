// Faaliyet kodu arama: "torna", "kuafor" ya da vergi levhasındaki "25.62.01" gibi yazımlarla çalışır.

export interface NaceOption {
  code: string;
  title: string;
  keywords?: string;
}

/** Türkçe karakter ve büyük/küçük harf farkını kaldırır: "KUAFÖR" → "kuafor" */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşüâîû]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" })[c]!)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const digitsOf = (code: string) => code.replace(/\D/g, "");

/**
 * Kod yazıldıysa: tam sınıf → öneki tutanlar → hiçbiri yoksa aynı bölümün (ilk 2 hane) kodları.
 * Sonuncusu, NACE Rev.2.1'de değişen kodlar içindir (örn. 62.10 → 62.01 ve komşuları).
 */
export function searchNace(options: NaceOption[], query: string, limit = 50): NaceOption[] {
  const q = fold(query);
  if (!q) return options.slice(0, limit);
  const digits = digitsOf(q);
  if (digits && /^[a-u]?[\d ]+$/.test(q)) {
    const key = digits.slice(0, 4);
    const direct = options.filter((o) => digitsOf(o.code).startsWith(key));
    return (direct.length || key.length < 3 ? direct : options.filter((o) => digitsOf(o.code).startsWith(key.slice(0, 2)))).slice(0, limit);
  }
  const words = q.split(" ");
  // Puan: başlık o sözcükle başlıyor > başlıkta sözcük başı > anahtar sözcük başı > ortada geçiyor
  const wordScore = (o: NaceOption, w: string): number => {
    const t = ` ${fold(o.title)}`;
    const k = ` ${fold(o.keywords ?? "")}`;
    if (t.startsWith(` ${w}`)) return 4;
    if (k.includes(` ${w} `) || k.endsWith(` ${w}`)) return 3.5;
    if (t.includes(` ${w}`)) return 3;
    if (k.includes(` ${w}`)) return 2;
    return w.length > 3 && (t.includes(w) || k.includes(w)) ? 1 : 0;
  };
  return options
    .map((o) => ({ o, s: words.map((w) => wordScore(o, w)) }))
    .filter((x) => x.s.every((n) => n > 0))
    .sort((a, b) => b.s.reduce((x, y) => x + y, 0) - a.s.reduce((x, y) => x + y, 0))
    .slice(0, limit)
    .map((x) => x.o);
}
