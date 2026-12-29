// Testler için gerçek veri dosyalarından (prisma/data, prisma/seed/reference.ts) motor bağlamı kurar.
import fs from "node:fs";
import path from "node:path";
import type { MatchContext } from "@/modules/matching/evaluate-program-match";
import { programDefinitionSchema, formatIssues, type ProgramDefinition } from "@/modules/programs/definition/schema";
import { INVESTMENT_REGIONS, PROVINCES, SME_THRESHOLDS } from "../../prisma/seed/reference";

const DATA = path.join(process.cwd(), "prisma/data");
const readJson = (f: string) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));

export function loadProgram(file: string): ProgramDefinition {
  const r = programDefinitionSchema.safeParse(readJson(`programs/${file}`));
  if (!r.success) throw new Error(`${file}\n${formatIssues(r.error).join("\n")}`);
  return r.data;
}

export function realContext(asOf: Date): MatchContext {
  const codeByName = new Map(PROVINCES.map(([c, n]) => [n, c]));
  return {
    asOf,
    references: {
      regionByProvince: Object.fromEntries(
        Object.entries(INVESTMENT_REGIONS).flatMap(([r, names]) => names.map((n) => [codeByName.get(n)!, Number(r)])),
      ),
      smeThresholds: SME_THRESHOLDS.rows.map((t) => ({ ...t })),
    },
    lists: Object.fromEntries(
      (readJson("reference-lists.json").lists as { code: string; items: { value: string }[] }[]).map((l) => [l.code, l.items.map((i) => i.value)]),
    ),
    factCatalog: Object.fromEntries(
      (readJson("facts.json").facts as { key: string; label: string; dataType: string; unit?: string }[]).map((f) => [f.key, f]),
    ),
    documentCatalog: Object.fromEntries(
      (readJson("documents.json").documents as { code: string; name: string; whereToGet?: string }[]).map((d) => [d.code, d]),
    ),
  };
}
