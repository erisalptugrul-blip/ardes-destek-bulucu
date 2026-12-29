import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluateProgramMatch } from "@/modules/matching/evaluate-program-match";
import { loadProgram, realContext } from "@/test-utils/real-data";
import lists from "../../../../prisma/data/reference-lists.json";
import { NACE } from "../../../../prisma/seed/nace";
import { searchNace } from "../nace";

const classes = NACE.filter((n) => n.level === 4);
const first = (q: string) => searchNace(classes, q)[0]?.code;

describe("faaliyet kodu listesi", () => {
  it("kodlar tekil ve kurallardaki her önek listedeki ayrıntıyla karar verilebilir", () => {
    expect(new Set(NACE.map((n) => n.code)).size).toBe(NACE.length);
    const dir = "prisma/data/programs";
    const text = fs.readdirSync(dir).map((f) => fs.readFileSync(`${dir}/${f}`, "utf8")).join("\n");
    const prefixes = [...text.matchAll(/"([A-U]\.\d{2}(?:\.\d{1,2})*)"/g)].map((m) => m[1]).concat(lists.lists.flatMap((l) => l.items.map((i) => i.value)));
    expect(prefixes.length).toBeGreaterThan(100);
    // Hiçbir sınıfla eşleşmeyen önek, o şartın kimsede tutmayacağı ya da "bilinmiyor" kalacağı anlamına gelir
    const orphan = [...new Set(prefixes)].filter((p) => !classes.some((c) => c.code.startsWith(p)));
    expect(orphan).toEqual([]);
  });

  it("günlük sözcükle, Türkçe karaktersiz ve levhadaki kodla bulur", () => {
    expect(first("torna")).toBe("C.25.62");
    expect(first("KUAFOR")).toBe("S.96.02");
    expect(first("yazılım")).toBe("J.62.01");
    expect(first("eczane")).toBe("G.47.73");
    expect(first("mobilya imalatı")).toMatch(/^C\.31/);
    expect(searchNace(classes, "25.62.01").map((o) => o.code)).toEqual(["C.25.62"]);
    expect(searchNace(classes, "256201").map((o) => o.code)).toEqual(["C.25.62"]);
    expect(searchNace(classes, "62.10.01").map((o) => o.code)).toContain("J.62.01"); // Rev.2.1 kodu: aynı bölüm önerilir
    expect(searchNace(classes, "qwerty")).toEqual([]);
  });
});

describe("Yatırım Teşvik Belgesi: Karar EK-3 konuları", () => {
  const ytb = loadProgram("ytb-9903-bolgesel.json");
  const run = (primaryNaceCode: string, plannedInvestmentAmount: number, provinceCode = "22") =>
    evaluateProgramMatch(
      { legalForm: "LIMITED", provinceCode, primaryNaceCode, foundedAt: null, employeeCount: 20, annualRevenue: 1e8, balanceSheetTotal: null, isExporter: null, exportRevenue: null, hasWomanFounder: null, hasYoungFounder: null, plannedInvestmentAmount },
      ytb,
      realContext(new Date("2026-12-23T09:00:00Z")),
    ).status;

  it("listede olmayan sektörlere önermez", () => {
    for (const code of ["G.47.11", "I.56.10", "F.41.20", "S.96.02", "M.70.22", "L.68.10", "C.23.63", "C.23.70", "C.33.12"]) expect([code, run(code, 50e6)]).toEqual([code, "NOT_ELIGIBLE"]);
    for (const code of ["C.25.62", "C.10.51", "I.55.10", "Q.86.10", "J.62.01", "E.38.32"]) expect([code, run(code, 50e6)]).toEqual([code, "ELIGIBLE"]);
  });
  it("plastik, kağıt ve çağrı merkezinin ek şartını uygular", () => {
    expect(run("C.22.22", 50e6)).toBe("NOT_ELIGIBLE");
    expect(run("C.22.22", 100e6)).toBe("ELIGIBLE");
    expect(run("C.17.21", 20e6)).toBe("NOT_ELIGIBLE");
    expect(run("C.17.21", 20e6, "63")).toBe("ELIGIBLE");
    expect(run("N.82.20", 20e6)).toBe("NOT_ELIGIBLE");
    expect(run("N.82.20", 20e6, "63")).toBe("ELIGIBLE");
  });
});
