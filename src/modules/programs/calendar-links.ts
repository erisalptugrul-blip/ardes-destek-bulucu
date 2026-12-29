import type { Row } from "./public";

const DAY = 86_400_000;
const stamp = (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(t).replace(/-/g, "");

/** Açık çağrıda son gün, yaklaşanda açılış günü */
export function eventOf({ p, i }: Row) {
  const opening = i.state === "upcoming";
  const t = Date.parse((opening ? i.call!.opensAt : i.call!.closesAt)!);
  return { title: `${p.name}: ${opening ? "başvuru açılıyor" : "son başvuru günü"}`, from: stamp(t), to: stamp(t + DAY), note: i.call!.note ?? "" };
}

export function googleCalendarUrl(row: Row) {
  const e = eventOf(row);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${e.from}/${e.to}`, details: e.note })}`;
}

const esc = (s: string) => s.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");
/** RFC 5545: satır 75 baytı geçmez, devamı boşlukla başlar */
function fold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (enc.encode(cur + ch).length > 74) {
      out.push(cur);
      cur = " ";
    }
    cur += ch;
  }
  return [...out, cur].join("\r\n");
}

/** Telefon ve bilgisayar takvimlerinin açtığı .ics dosyası; bir hafta önce hatırlatır */
export function calendarFile(rows: Row[], now: number): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ARDES Destek Bulucu//TR", "X-WR-CALNAME:Destek takvimi"];
  for (const row of rows) {
    const e = eventOf(row);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${row.p.code}-${e.from}@ardes`,
      `DTSTAMP:${new Date(now).toISOString().replace(/[-:]|\.\d+/g, "")}`,
      `DTSTART;VALUE=DATE:${e.from}`,
      `DTEND;VALUE=DATE:${e.to}`,
      `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc(e.note)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-P7D", `DESCRIPTION:${esc(e.title)}`, "END:VALARM",
      "END:VEVENT",
    );
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n");
}
