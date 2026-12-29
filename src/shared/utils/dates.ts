// Takvim günü ↔ zaman damgası dönüşümleri — Türkiye saatine göre.
//
// Başvuru dönemleri gibi "gün" ile ifade edilen tarihler Türkiye'de geçerlidir:
// "son başvuru 31 Ekim" = 31 Ekim 23:59 (İstanbul). UTC ile kaydetmek ekranda tarihi bir gün kaydırır.
// Türkiye 2016'dan beri yaz saati uygulamaz, sabit UTC+3'tür.

export const TR_TIMEZONE = "Europe/Istanbul";
const TR_OFFSET = "+03:00";

/** "2026-10-12" → 12 Ekim 00:00:00 (İstanbul) */
export const trStartOfDay = (isoDay: string) => new Date(`${isoDay}T00:00:00${TR_OFFSET}`);

/** "2026-10-31" → 31 Ekim 23:59:59.999 (İstanbul) */
export const trEndOfDay = (isoDay: string) => new Date(`${isoDay}T23:59:59.999${TR_OFFSET}`);

const dayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: TR_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** Zaman damgasının İstanbul'daki takvim günü: "YYYY-AA-GG" */
export const trDay = (d: Date) => dayFormatter.format(d);
