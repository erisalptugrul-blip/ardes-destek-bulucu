// İçe aktarıcının veritabanı aşaması — Prisma yerine bellekteki sahte veriyle.
import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { loadProgram } from "@/test-utils/real-data";
import { parseDefinition, validateAgainstDb } from "../importer";
import facts from "../../../../../prisma/data/facts.json";
import docs from "../../../../../prisma/data/documents.json";

const fakeDb = {
  factDefinition: { findMany: async () => facts.facts.map((f) => ({ key: f.key, dataType: f.dataType, allowedOperators: f.operators.map((o) => o.toUpperCase()) })) },
  referenceList: { findMany: async () => [{ code: "TESVIK_KONULARI" }] },
  document: { findMany: async () => docs.documents.map((d) => ({ code: d.code })) },
  institution: { findUnique: async ({ where }: { where: { code: string } }) => (["KOSGEB", "SANAYI", "TICARET"].includes(where.code) ? { id: "x" } : null) },
} as unknown as PrismaClient;

describe("validateAgainstDb", () => {
  it("hazır 3 program hatasız", async () => {
    for (const f of ["kosgeb-gdp-is-gelistirme.json", "ytb-9903-bolgesel.json", "ticaret-yurt-disi-fuar.json"])
      expect(await validateAgainstDb(fakeDb, loadProgram(f))).toEqual([]);
  });

  it("destek kalemi koşulunda alanın tipine uymayan operatörü yakalar", async () => {
    const def = loadProgram("kosgeb-gdp-is-gelistirme.json");
    const mod = def.benefits[0].modifiers[0].when as { any: { fact: string; operator: string; value?: unknown }[] };
    mod.any[0] = { fact: "company.woman_founder", operator: "eq", value: true };
    const errors = await validateAgainstDb(fakeDb, def);
    expect(errors).toEqual([expect.stringContaining('benefits.0.modifiers.0.when.any.0.operator: "eq" operatörü "company.woman_founder"')]);
  });

  it("belge koşulunda tanımsız alanı yoluyla bildirir", async () => {
    const def = loadProgram("ticaret-yurt-disi-fuar.json");
    def.documents[0].when = { fact: "extra.yok_boyle", operator: "is_true" };
    expect(await validateAgainstDb(fakeDb, def)).toEqual([`documents.0.when.fact: "extra.yok_boyle" alanı fact_definitions'da yok`]);
  });
});

describe("tanım şeması", () => {
  const base = () => structuredClone(loadProgram("ticaret-yurt-disi-fuar.json")) as Record<string, unknown> & { eligibility: { items: unknown[] } };
  const errors = (patch: (d: ReturnType<typeof base>) => void) => {
    const d = base();
    patch(d);
    const r = parseDefinition(d);
    return "errors" in r ? r.errors.join("\n") : "";
  };
  const rule = { type: "rule", fact: "company.is_exporter", operator: "is_true", label: "İhracat", severity: "scoring" };

  it("takvimde olmayan, ters ya da eksik tarihleri reddeder", () => {
    expect(errors(() => {})).toBe("");
    expect(errors((d) => (d.effectiveFrom = "2026-13-45"))).toContain("effectiveFrom");
    expect(errors((d) => (d.effectiveFrom = "2027-02-31"))).toContain("effectiveFrom");
    expect(errors((d) => Object.assign(d, { effectiveFrom: "2026-02-01", effectiveTo: "2026-01-01" }))).toContain("effectiveTo");
    expect(errors((d) => (d.calls = [{ opensAt: "2026-02-01", closesAt: "2026-01-01" }]))).toContain("calls.0.closesAt");
    expect(errors((d) => (d.calls = [{ title: "Tarihsiz" }]))).toContain("calls.0");
  });

  it("sessizce yok sayılacak tanımları reddeder", () => {
    expect(errors((d) => d.eligibility.items.push({ type: "group", logic: "all", severity: "fixable", items: [rule] }))).toContain("severity");
    expect(errors((d) => d.eligibility.items.push({ type: "group", logic: "any", messages: { fail: "Olmadı" }, items: [rule] }))).toContain("Puan");
    expect(errors((d) => d.eligibility.items.push({ ...rule, fact: "company.nace", operator: "nace_prefix_in", value: [""] }))).toContain("boş metin");
  });
});
