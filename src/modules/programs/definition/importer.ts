// Program tanımı içe aktarıcı: doğrula → (değiştiyse) yeni kural seti versiyonu yayınla.
// Next.js'e bağımlı değildir; hem CLI script'inden hem seed'den çağrılır.

import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { collectRefs, normalizeDefinition, ruleSetHash } from "./normalize";
import { formatIssues, programDefinitionSchema, type ProgramDefinition } from "./schema";
import { trDay, trEndOfDay, trStartOfDay } from "@/shared/utils/dates";

export type ImportResult =
  | { ok: true; code: string; action: "created" | "new_version" | "unchanged"; version: number }
  | { ok: false; code: string | null; errors: string[] };

const json = (v: unknown) => (v === null || v === undefined ? undefined : (v as Prisma.InputJsonValue));
// Takvim günleri Türkiye saatine göre zaman damgasına çevrilir (bkz. shared/utils/dates.ts)
const day = (d?: string, endOfDay = false) => (d ? (endOfDay ? trEndOfDay(d) : trStartOfDay(d)) : null);

/** 1. Aşama — biçim (Zod). DB gerekmez. */
export function parseDefinition(raw: unknown): { def: ProgramDefinition } | { errors: string[] } {
  const r = programDefinitionSchema.safeParse(raw);
  return r.success ? { def: r.data } : { errors: formatIssues(r.error) };
}

/** 2. Aşama — anlam: alan, operatör, liste, belge ve kurum kodları veritabanında var mı? */
export async function validateAgainstDb(db: PrismaClient, def: ProgramDefinition): Promise<string[]> {
  const errors: string[] = [];
  const n = normalizeDefinition(def);

  const [facts, lists, docs, institution] = await Promise.all([
    db.factDefinition.findMany(),
    db.referenceList.findMany({ select: { code: true } }),
    db.document.findMany({ select: { code: true } }),
    db.institution.findUnique({ where: { code: def.institution } }),
  ]);
  const factMap = new Map(facts.map((f) => [f.key, f]));
  const listCodes = new Set(lists.map((l) => l.code));
  const docCodes = new Set(docs.map((d) => d.code));

  if (!institution) errors.push(`institution: "${def.institution}" kurumu tanımlı değil`);

  // Kalem, oran artışı ve belge koşullarındaki (alan, operatör) çiftleri de aynı kurallarla denetlenir
  const condUsages: { path: string; fact: string; operator: string }[] = [];
  const sink = { facts: new Set<string>(), lists: new Set<string>(), usages: condUsages };
  def.benefits.forEach((b, i) => {
    if (b.when) collectRefs(b.when, sink, `benefits.${i}.when`);
    b.modifiers.forEach((m, j) => collectRefs(m.when, sink, `benefits.${i}.modifiers.${j}.when`));
  });
  def.documents.forEach((d, i) => d.when && collectRefs(d.when, sink, `documents.${i}.when`));

  for (const u of [...n.usages, ...condUsages]) {
    const f = factMap.get(u.fact);
    if (!f) {
      errors.push(`${u.path}.fact: "${u.fact}" alanı fact_definitions'da yok`);
      continue;
    }
    if (!f.allowedOperators.includes(u.operator.toUpperCase() as never))
      errors.push(`${u.path}.operator: "${u.operator}" operatörü "${u.fact}" (${f.dataType}) alanında kullanılamaz. İzin verilenler: ${f.allowedOperators.join(", ").toLowerCase()}`);
  }

  // Kalem / belge koşullarında geçen alanlar ve listeler
  const extraRefs = { facts: new Set<string>(), lists: new Set<string>(n.lists) };
  def.benefits.forEach((b) => {
    if (b.when) collectRefs(b.when, extraRefs);
    b.modifiers.forEach((m) => collectRefs(m.when, extraRefs));
    if (b.base) extraRefs.facts.add(b.base);
  });
  def.documents.forEach((d) => d.when && collectRefs(d.when, extraRefs));
  // (Koşullardaki alanlar yukarıda yollarıyla birlikte denetlendi; burada yalnızca baz alanlar kaldı)
  for (const k of extraRefs.facts) if (!factMap.has(k) && !condUsages.some((u) => u.fact === k)) errors.push(`benefits: "${k}" alanı fact_definitions'da yok`);
  for (const l of extraRefs.lists) if (!listCodes.has(l)) errors.push(`"${l}" referans listesi tanımlı değil`);

  def.benefits.forEach((b, i) => {
    const t = b.base ? factMap.get(b.base)?.dataType : undefined;
    if (b.base && t && t !== "MONEY" && t !== "NUMBER") errors.push(`benefits.${i}.base: "${b.base}" sayısal bir alan olmalı`);
  });
  def.documents.forEach((d, i) => {
    if (!docCodes.has(d.code)) errors.push(`documents.${i}.code: "${d.code}" belgesi tanımlı değil`);
  });

  return errors;
}

/** 3. Aşama — yaz. İçerik değişmediyse yeni versiyon açmaz. */
export async function importProgramDefinition(
  db: PrismaClient,
  raw: unknown,
  opts: { dryRun?: boolean } = {},
): Promise<ImportResult> {
  const parsed = parseDefinition(raw);
  if ("errors" in parsed) {
    const code = typeof raw === "object" && raw && "code" in raw ? String((raw as { code: unknown }).code) : null;
    return { ok: false, code, errors: parsed.errors };
  }
  const def = parsed.def;
  const semantic = await validateAgainstDb(db, def);
  if (semantic.length) return { ok: false, code: def.code, errors: semantic };

  const hash = ruleSetHash(def);
  const load = async (client: Prisma.TransactionClient) => {
    const existing = await client.supportProgram.findUnique({
      where: { code: def.code },
      include: { ruleSets: { orderBy: { version: "desc" } } },
    });
    // Yayında birden çok set olabilir: yürürlükteki ve ileri tarihli olan. En yeni versiyon esas alınır.
    const published = existing?.ruleSets.filter((r) => r.status === "PUBLISHED") ?? [];
    return { existing, published, current: published[0], latestVersion: existing?.ruleSets[0]?.version ?? 0 };
  };

  if (opts.dryRun) {
    const { existing, current, latestVersion } = await load(db);
    const action = !existing ? "created" : current?.sourceHash === hash ? "unchanged" : "new_version";
    return { ok: true, code: def.code, action, version: action === "unchanged" ? latestVersion : latestVersion + 1 };
  }

  const n = normalizeDefinition(def);
  const institution = await db.institution.findUniqueOrThrow({ where: { code: def.institution } });
  const documents = new Map((await db.document.findMany()).map((d) => [d.code, d.id]));

  const programData = {
    institutionId: institution.id,
    slug: def.slug,
    name: def.name,
    summary: def.summary,
    supportTypes: def.supportTypes,
    officialUrl: def.officialUrl ?? null,
    legislationRef: def.legislationRef ?? null,
    sourceNotes: def.sources.length
      ? def.sources.map((s) => `${s.title}${s.url ? ` — ${s.url}` : ""}${s.accessedAt ? ` (erişim ${s.accessedAt})` : ""}`).join("\n")
      : null,
    status: def.status.toUpperCase() as "DRAFT" | "ACTIVE" | "ARCHIVED",
    lastVerifiedAt: day(def.verifiedAt),
  };

  const now = new Date();
  return db.$transaction(async (tx) => {
    // Aynı programı aynı anda kaydeden iki istek sıraya girer; sürüm numarası çakışmaz.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${def.code}))`;
    const { existing, published, current, latestVersion } = await load(tx);
    // Program bilgileri ve çağrı dönemleri versiyonsuzdur: her içe aktarmada güncellenir.
    const program = existing
      ? await tx.supportProgram.update({ where: { id: existing.id }, data: programData })
      : await tx.supportProgram.create({ data: { ...programData, code: def.code } });
    await tx.programCall.deleteMany({ where: { programId: program.id } });
    if (def.calls.length) {
      await tx.programCall.createMany({
        data: def.calls.map((c) => ({
          programId: program.id,
          title: c.title,
          note: c.note,
          isContinuous: c.continuous,
          opensAt: day(c.opensAt),
          closesAt: day(c.closesAt, true),
        })),
      });
    }

    if (current?.sourceHash === hash) {
      // Şartlar aynı; kaynaklar ve değişiklik notu gibi versiyon açtırmayan bilgiler yine de saklanır.
      await tx.ruleSet.update({ where: { id: current.id }, data: { definition: def as unknown as Prisma.InputJsonValue, changeNote: def.changeNote ?? null } });
      return { ok: true as const, code: def.code, action: "unchanged" as const, version: current.version };
    }

    // Yeni set hemen geçerliyse eskiler emekliye ayrılır. İleri tarihliyse yürürlükteki set o güne kadar yayında kalır;
    // henüz başlamamış eski bir plan varsa yenisi onun yerini alır.
    const startsAt = day(def.effectiveFrom);
    const scheduled = startsAt !== null && startsAt > now;
    for (const old of published) {
      const upcoming = old.effectiveFrom !== null && old.effectiveFrom > now;
      if (scheduled && !upcoming) {
        const own = day((old.definition as ProgramDefinition | null)?.effectiveTo, true); // önceki planın kısalttığı süre değil, setin kendi bitişi
        const until = new Date(startsAt.getTime() - 1);
        await tx.ruleSet.update({ where: { id: old.id }, data: { effectiveTo: own && own < until ? own : until } });
      } else {
        await tx.ruleSet.update({ where: { id: old.id }, data: { status: "RETIRED", ...(upcoming ? {} : { effectiveTo: now }) } });
      }
    }
    const version = latestVersion + 1;
    const ruleSet = await tx.ruleSet.create({
      data: {
        programId: program.id,
        version,
        status: "PUBLISHED",
        publishedAt: now,
        effectiveFrom: startsAt,
        effectiveTo: day(def.effectiveTo, true),
        changeNote: def.changeNote,
        sourceHash: hash,
        definition: def as unknown as Prisma.InputJsonValue,
        benefitComponents: {
          create: n.benefits.map((b, i) => ({
            name: b.name,
            kind: b.kind as never,
            calcType: b.calcType,
            baseFactKey: b.baseFactKey,
            rate: b.rate,
            minAmount: b.minAmount,
            maxAmount: b.maxAmount,
            condition: json(b.condition),
            modifiers: b.modifiers as unknown as Prisma.InputJsonValue,
            countsInTotal: b.countsInTotal,
            notes: b.notes,
            sortOrder: i,
          })),
        },
        programDocuments: {
          create: n.documents.map((d) => ({
            documentId: documents.get(d.code)!,
            isMandatory: d.isMandatory,
            stage: d.stage,
            condition: json(d.condition),
          })),
        },
      },
    });

    // Gruplar sırayla (ebeveyn önce gelir) — geçici kimlikleri gerçek UUID'lere eşle.
    const idMap = new Map<string, string>();
    for (const g of n.groups) {
      const created = await tx.ruleGroup.create({
        data: {
          ruleSetId: ruleSet.id,
          parentGroupId: g.parentGroupId ? idMap.get(g.parentGroupId)! : null,
          logic: g.logic,
          severity: g.severity,
          label: g.label,
          messageFail: g.messageFail,
          messageUnknown: g.messageUnknown,
          ref: g.ref,
          sortOrder: g.sortOrder ?? 0,
        },
      });
      idMap.set(g.id, created.id);
    }
    await tx.eligibilityRule.createMany({
      data: n.rules.map((r) => ({
        ruleSetId: ruleSet.id,
        groupId: idMap.get(r.groupId)!,
        factKey: r.factKey,
        operator: r.operator,
        value: json(r.value),
        severity: r.severity,
        weight: r.weight,
        label: r.label,
        messageFail: r.messageFail,
        messageUnknown: r.messageUnknown,
        fixHint: r.fixHint,
        ref: r.ref,
        sortOrder: r.sortOrder ?? 0,
      })),
    });

    return { ok: true as const, code: def.code, action: existing ? ("new_version" as const) : ("created" as const), version };
  }, { timeout: 60_000, maxWait: 60_000 }); // uzak veritabanında varsayılan 5 saniye yetmeyebilir
}

// ── Düzenleme için dışa aktarma ──────────────────────────────

const STATUS_OUT = { ACTIVE: "active", ARCHIVED: "archived", DRAFT: "draft" } as const;
const isoDay = (d: Date | null) => (d ? trDay(d) : undefined);

/**
 * Bir programın düzenlenebilir JSON tanımını üretir: yayındaki kural setinin orijinal tanımı +
 * versiyonsuz alanların (durum, başvuru dönemleri, ad, özet…) veritabanındaki GÜNCEL değerleri.
 * Böylece admin panelinden ayrıca değiştirilen son başvuru tarihi veya aktif/pasif durumu JSON'da kaybolmaz.
 */
export async function exportProgramDefinition(db: PrismaClient, programId: string): Promise<ProgramDefinition | null> {
  const p = await db.supportProgram.findUnique({
    where: { id: programId },
    include: {
      institution: { select: { code: true } },
      calls: { orderBy: [{ opensAt: "asc" }, { closesAt: "asc" }] },
      ruleSets: { orderBy: { version: "desc" } },
    },
  });
  if (!p) return null;
  const rs = p.ruleSets.find((r) => r.status === "PUBLISHED") ?? p.ruleSets[0];
  const stored = rs?.definition as ProgramDefinition | null | undefined;
  if (!stored) return null;

  return {
    ...stored,
    code: p.code,
    slug: p.slug,
    name: p.name,
    institution: p.institution.code,
    summary: p.summary,
    supportTypes: p.supportTypes as ProgramDefinition["supportTypes"],
    status: STATUS_OUT[p.status],
    officialUrl: p.officialUrl ?? undefined,
    legislationRef: p.legislationRef ?? undefined,
    verifiedAt: isoDay(p.lastVerifiedAt),
    calls: p.calls.map((c) => ({
      ...(c.title ? { title: c.title } : {}),
      ...(c.opensAt ? { opensAt: isoDay(c.opensAt) } : {}),
      ...(c.closesAt ? { closesAt: isoDay(c.closesAt) } : {}),
      continuous: c.isContinuous,
      ...(c.note ? { note: c.note } : {}),
    })),
  };
}
