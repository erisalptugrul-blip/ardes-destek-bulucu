import { describe, expect, it } from "vitest";
import { allow } from "@/shared/api/rate-limit";
import { contactSchema, normalizePhone } from "../schema";

describe("başvuru formu", () => {
  it("Türkiye telefonunu farklı yazımlardan tek biçime çevirir", () => {
    for (const p of ["0555 000 11 22", "+90 (555) 000 11 22", "5550001122", "0090 555 000 11 22"]) expect(normalizePhone(p)).toBe("+905550001122");
    expect(normalizePhone("0212 000 11 22")).toBe("+902120001122");
    for (const p of ["", "12345", "0155 000 11 22", "055500011223"]) expect(normalizePhone(p)).toBeNull();
  });
  it("onay işaretlenmeden kabul etmez", () => {
    const base = { contactName: "Ayşe Yılmaz", phone: "0555 000 11 22" };
    expect(contactSchema.safeParse({ ...base, consent: false }).success).toBe(false);
    expect(contactSchema.parse({ ...base, consent: true, email: "" })).toMatchObject({ email: null, companyName: null });
  });
  it("istek sınırı pencere geçince sıfırlanır", () => {
    expect([1, 2, 3].map((t) => allow("deneme", 2, 1000, t))).toEqual([true, true, false]);
    expect(allow("deneme", 2, 1000, 1500)).toBe(true);
  });
});
