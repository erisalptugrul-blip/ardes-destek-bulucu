import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminSecret, checkSecret, createSessionToken, SESSION_TTL_SECONDS, verifySessionToken } from "../session";

const SECRET = "dogru-sifre-1234567890";
let saved: string | undefined;
beforeEach(() => {
  saved = process.env.ADMIN_SECRET;
  process.env.ADMIN_SECRET = SECRET;
});
afterEach(() => {
  if (saved === undefined) delete process.env.ADMIN_SECRET;
  else process.env.ADMIN_SECRET = saved;
});

describe("admin oturumu", () => {
  it("doğru şifreyi kabul eder, yanlışı reddeder", async () => {
    expect(await checkSecret(SECRET)).toBe(true);
    expect(await checkSecret("yanlis")).toBe(false);
    expect(await checkSecret(SECRET + " ")).toBe(false);
  });

  it("imzalı jeton doğrulanır ve şifreyi içermez", async () => {
    const t = await createSessionToken();
    expect(t).not.toContain(SECRET);
    expect(await verifySessionToken(t)).toBe(true);
  });

  it("imzası değiştirilmiş veya süresi uzatılmış jetonu reddeder", async () => {
    const t = await createSessionToken();
    const [exp, sig] = t.split(".");
    expect(await verifySessionToken(`${exp}.${sig.slice(0, -2)}xx`)).toBe(false);
    expect(await verifySessionToken(`${Number(exp) + 999999}.${sig}`)).toBe(false);
    expect(await verifySessionToken("abc")).toBe(false);
    expect(await verifySessionToken("")).toBe(false);
    expect(await verifySessionToken(undefined)).toBe(false);
  });

  it("süresi dolan jetonu reddeder", async () => {
    const t = await createSessionToken(Date.now());
    expect(await verifySessionToken(t, Date.now() + (SESSION_TTL_SECONDS + 1) * 1000)).toBe(false);
  });

  it("ADMIN_SECRET değişince eski oturumlar geçersiz olur", async () => {
    const t = await createSessionToken();
    process.env.ADMIN_SECRET = "yeni-sifre-0987654321xx";
    expect(await verifySessionToken(t)).toBe(false);
  });

  it("şifre tanımlı değilse veya 16 karakterden kısaysa panel kapalıdır", async () => {
    delete process.env.ADMIN_SECRET;
    expect(adminSecret()).toBeNull();
    expect(await checkSecret("")).toBe(false);
    await expect(createSessionToken()).rejects.toThrow();
    process.env.ADMIN_SECRET = "kisa";
    expect(adminSecret()).toBeNull();
    expect(await checkSecret("kisa")).toBe(false);
  });
});

describe("yeni program şablonu", () => {
  it("şema doğrulamasından doğrudan geçer", async () => {
    const { vi } = await import("vitest");
    vi.doMock("server-only", () => ({}));
    vi.doMock("../guard", () => ({ requireAdmin: async () => {} }));
    const { newProgramTemplate } = await import("../queries");
    const { programDefinitionSchema, formatIssues } = await import("@/modules/programs/definition/schema");
    const r = programDefinitionSchema.safeParse(JSON.parse(newProgramTemplate()));
    expect(r.success ? [] : formatIssues(r.error)).toEqual([]);
  });
});
