import { describe, expect, it } from "vitest";
import { isDate, showDate, typeDate } from "../date-input";

/** Tuş tuş yazar; "<" silme tuşudur */
const type = (keys: string) =>
  [...keys].reduce((v, k) => {
    const shown = showDate(v);
    return typeDate(k === "<" ? shown.slice(0, -1) : shown + k, shown);
  }, "");

describe("Kuruluş tarihi yazımı", () => {
  it.each([
    ["15032021", "2021-03-15"],
    ["15.03.2021", "2021-03-15"],
    ["5.3.2021", "2021-03-05"],
    ["15/03/2021", "2021-03-15"],
    ["150320219<<21", "2021-03-15"], // fazla basılan rakam ve geri silme
    ["15<<<16032021", "2021-03-16"],
  ])("%s → %s", (keys, iso) => expect(type(keys)).toBe(iso));
  it("yapıştırılan ISO ve düz metin", () => {
    expect(typeDate("2021-01-10")).toBe("2021-01-10");
    expect(typeDate("10012021")).toBe("2021-01-10");
  });
  it("yarım ve takvimde olmayan tarih geçersiz", () => {
    expect(isDate(type("1503"))).toBe(false);
    expect(isDate(type("31022021"))).toBe(false);
    expect(isDate("2021-02-28")).toBe(true);
  });
});
