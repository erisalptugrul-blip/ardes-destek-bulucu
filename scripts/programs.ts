// Program tanımları CLI
//   npm run programs:validate             → tüm JSON'ları doğrular (DB'ye yazmaz)
//   npm run programs:import               → değişen programlar için yeni kural seti versiyonu yayınlar
//   npm run programs:import -- dosya.json → yalnızca verilen dosyalar
//   npm run programs:schema               → editör otomatik tamamlama için JSON Schema üretir

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { importProgramDefinition } from "../src/modules/programs/definition/importer";
import { programDefinitionSchema } from "../src/modules/programs/definition/schema";

const DIR = path.join(process.cwd(), "prisma/data/programs");

function files(args: string[]) {
  if (args.length) return args.map((f) => path.resolve(f));
  return fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(DIR, f));
}

async function run(mode: "validate" | "import", args: string[]) {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  let failed = 0;
  try {
    for (const file of files(args)) {
      const name = path.relative(process.cwd(), file);
      let raw: unknown;
      try {
        raw = JSON.parse(fs.readFileSync(file, "utf8"));
      } catch (e) {
        failed++;
        console.error(`✗ ${name}\n    JSON okunamadı: ${(e as Error).message}`);
        continue;
      }
      const r = await importProgramDefinition(db, raw, { dryRun: mode === "validate" });
      if (!r.ok) {
        failed++;
        console.error(`✗ ${name}\n${r.errors.map((e) => `    • ${e}`).join("\n")}`);
        continue;
      }
      const verb = {
        created: mode === "validate" ? "yeni program olarak eklenecek" : "eklendi",
        new_version: mode === "validate" ? `yeni versiyon (v${r.version}) yayınlanacak` : `yeni versiyon yayınlandı (v${r.version})`,
        unchanged: `değişiklik yok (v${r.version})`,
      }[r.action];
      console.log(`✓ ${r.code.padEnd(16)} ${verb}`);
    }
  } finally {
    await db.$disconnect();
  }
  if (failed) {
    console.error(`\n${failed} dosyada hata var.`);
    process.exit(1);
  }
}

function writeJsonSchema() {
  const schema = z.toJSONSchema(programDefinitionSchema, { io: "input", unrepresentable: "any" });
  const out = path.join(process.cwd(), "prisma/data/program-definition.schema.json");
  fs.writeFileSync(out, JSON.stringify(schema, null, 2) + "\n");
  console.log(`✓ ${path.relative(process.cwd(), out)} yazıldı`);
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "schema") writeJsonSchema();
else if (cmd === "validate" || cmd === "import") run(cmd, rest);
else {
  console.error("Kullanım: tsx scripts/programs.ts <validate|import|schema> [dosyalar…]");
  process.exit(1);
}
