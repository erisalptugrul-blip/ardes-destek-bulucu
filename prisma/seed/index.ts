// Referans verileri ve destekleri yükler ya da GÜNCELLER. Hiçbir firma, başvuru ya da eşleştirme sonucunu silmez;
// istediğiniz kadar tekrar çalıştırabilirsiniz.
//   npm run db:seed    → yükle / güncelle
//   npm run db:sifirla → ÖNCE BÜTÜN VERİYİ SİLER, sonra yükler (geliştirme ve testler için)
//
// Yönetim panelinden düzenlenmiş destekler atlanır; panelde yapılan değişiklik ezilmez.
// Dosyadaki haline döndürmek için: npm run programs:import -- prisma/data/programs/<dosya>.json
//
// Veri kaynakları: prisma/seed/reference.ts (iller, bölgeler, KOBİ eşikleri), prisma/seed/nace.ts,
// prisma/data/{facts,documents,institutions,reference-lists}.json, prisma/data/programs/*.json

import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../../src/generated/prisma/client";
import type { FactDataType, FactSource, InstitutionType, RuleOperator } from "../../src/generated/prisma/enums";
import { importProgramDefinition } from "../../src/modules/programs/definition/importer";
import { INVESTMENT_REGIONS, NACE, PROVINCES, REGION_SCHEME, REGION_VALID_FROM, SME_THRESHOLDS } from "./reference";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const DATA = path.join(process.cwd(), "prisma/data");
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(DATA, file), "utf8")) as T;

async function wipe() {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length) await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
}

async function seedGeography() {
  const provinceNames = new Map((await db.province.findMany()).map((p) => [p.code, p.name]));
  await db.province.createMany({ data: PROVINCES.filter(([code]) => !provinceNames.has(code)).map(([code, name]) => ({ code, name })) });
  for (const [code, name] of PROVINCES) if (provinceNames.has(code) && provinceNames.get(code) !== name) await db.province.update({ where: { code }, data: { name } });

  const codeByName = new Map(PROVINCES.map(([code, name]) => [name, code]));
  const regionRows = Object.entries(INVESTMENT_REGIONS).flatMap(([region, names]) =>
    names.map((name) => {
      const code = codeByName.get(name);
      if (!code) throw new Error(`Bölge listesinde bilinmeyen il: ${name}`);
      return { scheme: REGION_SCHEME, provinceCode: code, region: Number(region), validFrom: new Date(REGION_VALID_FROM) };
    }),
  );
  if (regionRows.length !== 81) throw new Error(`Bölge eşlemesi 81 il olmalı, ${regionRows.length} bulundu`);
  await db.$transaction([db.provinceRegion.deleteMany({ where: { scheme: REGION_SCHEME } }), db.provinceRegion.createMany({ data: regionRows })]);

  // Eski sürümdeki 6 haneli örnek kodlar, onları kullanan firma yoksa kaldırılır (listede çift görünmesin)
  await db.naceCode.deleteMany({ where: { code: { notIn: NACE.map((n) => n.code) }, primaryOf: { none: {} }, secondaryOf: { none: {} } } });
  // Uzak veritabanında her sorgu yol süresi kadar bekler: yenileri toplu ekle, yalnız değişenleri güncelle
  const naces = NACE.map((n) => ({ code: n.code, title: n.title, level: n.level, section: n.section, keywords: n.keywords ?? "", parentCode: n.level === 1 ? null : n.section }));
  const present = new Map((await db.naceCode.findMany()).map((n) => [n.code, n]));
  const missing = naces.filter((n) => !present.has(n.code));
  for (const top of [true, false]) await db.naceCode.createMany({ data: missing.filter((n) => (n.level === 1) === top) });
  for (const n of naces) {
    const old = present.get(n.code);
    if (old && (Object.keys(n) as (keyof typeof n)[]).some((k) => old[k] !== n[k])) await db.naceCode.update({ where: { code: n.code }, data: n });
  }

  await db.$transaction([
    db.thresholdSet.deleteMany({ where: { code: "KOBI_OLCEK" } }),
    db.thresholdSet.createMany({
      data: SME_THRESHOLDS.rows.map((t) => ({
        code: "KOBI_OLCEK", scale: t.scale, maxEmployees: t.maxEmployees,
        maxRevenue: t.maxRevenue, maxBalance: t.maxBalance, validFrom: new Date(SME_THRESHOLDS.validFrom),
      })),
    }),
  ]);
}

type FactJson = {
  key: string; label: string; dataType: FactDataType; source: FactSource; unit?: string; description?: string;
  operators: string[]; enumValues?: string[]; derivation?: object; showInForm?: boolean; formOrder?: number;
};

async function seedCatalog() {
  for (const f of read<{ facts: FactJson[] }>("facts.json").facts) {
    const data = {
      label: f.label, dataType: f.dataType, source: f.source, unit: f.unit ?? null, description: f.description ?? null,
      allowedOperators: f.operators.map((o) => o.toUpperCase() as RuleOperator),
      enumValues: f.enumValues ?? Prisma.JsonNull,
      derivation: (f.derivation as Prisma.InputJsonValue) ?? Prisma.JsonNull,
      showInForm: f.showInForm ?? false,
      formOrder: f.formOrder ?? 0,
    };
    await db.factDefinition.upsert({ where: { key: f.key }, create: { key: f.key, ...data }, update: data });
  }

  const { documents } = read<{ documents: { code: string; name: string; whereToGet?: string; validityDays?: number }[] }>("documents.json");
  for (const { code, ...d } of documents) await db.document.upsert({ where: { code }, create: { code, ...d }, update: d });

  const { institutions } = read<{ institutions: { code: string; name: string; type: InstitutionType; websiteUrl?: string; provinceCodes?: string[] }[] }>("institutions.json");
  for (const { code, ...i } of institutions) await db.institution.upsert({ where: { code }, create: { code, ...i }, update: i });

  const { lists } = read<{ lists: { code: string; name: string; items: { value: string; note?: string }[] }[] }>("reference-lists.json");
  for (const l of lists) {
    await db.referenceList.upsert({
      where: { code: l.code },
      create: { code: l.code, name: l.name, items: { create: l.items } },
      update: { name: l.name, items: { deleteMany: {}, create: l.items } },
    });
  }
}

async function seedPrograms() {
  const edited = new Set((await db.auditLog.findMany({ where: { entity: "support_program" }, select: { entityId: true } })).map((a) => a.entityId));
  const idByCode = new Map((await db.supportProgram.findMany({ select: { id: true, code: true } })).map((p) => [p.code, p.id]));
  const dir = path.join(DATA, "programs");
  const count = { created: 0, new_version: 0, unchanged: 0 };
  const load = async (file: string) => {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as { code: string };
    if (edited.has(idByCode.get(raw.code) ?? "")) {
      console.log(`  • ${raw.code}: yönetim panelinden düzenlenmiş, atlandı`);
      return;
    }
    const r = await importProgramDefinition(db, raw);
    if (!r.ok) throw new Error(`${file}:\n  ${r.errors.join("\n  ")}`);
    count[r.action]++;
  };
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  for (let i = 0; i < files.length; i += 8) await Promise.all(files.slice(i, i + 8).map(load));
  console.log(`  ${count.created} yeni, ${count.new_version} güncellendi, ${count.unchanged} değişmedi`);
}

/** Yalnızca ilk kurulumda: organizasyon ve örnek firma */
async function seedDemo() {
  if (await db.organization.count()) return;
  const org = await db.organization.create({ data: { name: "Demo Danışmanlık" } });
  const user = await db.user.create({ data: { email: "demo@example.com", name: "Demo Kullanıcı", isPlatformAdmin: true } });
  await db.membership.create({ data: { userId: user.id, organizationId: org.id, role: "OWNER" } });
  await db.company.create({
    data: {
      organizationId: org.id,
      legalName: "Trakya Hassas Metal Ltd. Şti. (örnek)",
      legalForm: "LIMITED",
      provinceCode: "22",
      primaryNaceCode: "C.25.62",
      foundedAt: new Date("2024-04-10"),
      employeeCount: 18,
      annualRevenue: 42_000_000,
      revenueYear: 2025,
      isExporter: false,
      hasWomanFounder: true,
      hasYoungFounder: false,
      plannedInvestmentAmount: 2_400_000,
      extraFacts: { founder_share_pct: 60, kosgeb_registered: true, kosgeb_gdp_used: false },
    },
  });
}

async function main() {
  if (process.argv.includes("--sifirla")) {
    console.log("BÜTÜN VERİ siliniyor…");
    await wipe();
  }
  console.log("İller, faaliyet kodları, KOBİ eşikleri…");
  await seedGeography();
  console.log("Alan sözlüğü, belgeler, kurumlar, listeler…");
  await seedCatalog();
  console.log("Destekler…");
  await seedPrograms();
  await seedDemo();
  console.log("Tamam.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
