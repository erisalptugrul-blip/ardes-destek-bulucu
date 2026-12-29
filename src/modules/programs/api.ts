// GET /api/programs ve GET /api/programs/[id] için şemalar, tipler ve sorgular.

import "server-only";
import { z } from "zod";
import { callStatus, type CallStatus } from "@/modules/eligibility";
import { db } from "@/shared/lib/db";
import { effectiveRuleSet } from "./effective";
import { getDisplayNames } from "./queries";
import { describeRule } from "./describe";

// ── İstek şemaları ────────────────────────────────────────────

const SUPPORT_TYPES = ["HIBE", "GERI_ODEMELI", "FAIZ_DESTEGI", "VERGI_INDIRIMI", "SGK_DESTEGI", "KDV_ISTISNASI", "GUMRUK_MUAFIYETI", "KREDI", "DIGER"] as const;
const CALL_STATUSES = ["OPEN", "CONTINUOUS", "CLOSED", "UNKNOWN"] as const;

/** "a,b" ya da ?x=a&x=b → ["a","b"] */
const csv = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (v) => (v === undefined ? undefined : (Array.isArray(v) ? v : [v]).flatMap((s) => String(s).split(",")).map((s) => s.trim()).filter(Boolean)),
    z.array(item).min(1).optional(),
  );

export const listProgramsQuerySchema = z
  .object({
    /** Ad ve özette arama (büyük/küçük harf duyarsız) */
    q: z.string().trim().min(2, "Arama en az 2 karakter olmalı").max(100).optional(),
    /** Kurum kodu: KOSGEB, SANAYI, TICARET… (virgülle birden fazla) */
    institution: csv(z.string().regex(/^[A-Z0-9_]+$/, "Kurum kodu büyük harf olmalı (örn. KOSGEB)")),
    supportType: csv(z.enum(SUPPORT_TYPES)),
    /** Başvuru durumu: OPEN, CONTINUOUS, CLOSED, UNKNOWN (virgülle birden fazla) */
    callStatus: csv(z.enum(CALL_STATUSES)),
    /** Sadece uzman tarafından doğrulanmış programlar */
    verified: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(500).default(20),
  })
  .strict();
export type ListProgramsQuery = z.infer<typeof listProgramsQuerySchema>;

/** Program kimliği UUID ya da slug olabilir */
export const programIdParamSchema = z.union([
  z.uuid(),
  z.string().regex(/^[a-z0-9-]{3,120}$/, "Geçerli bir program kimliği ya da slug girin"),
]);

// ── Yanıt tipleri ─────────────────────────────────────────────

export interface ProgramSummaryDTO {
  id: string;
  code: string;
  slug: string;
  name: string;
  summary: string;
  institution: { code: string; name: string };
  supportTypes: string[];
  callStatus: CallStatus;
  verified: boolean;
  lastVerifiedAt: string | null;
  ruleSetVersion: number | null;
  officialUrl: string | null;
  links: { self: string; page: string };
}

export interface ListProgramsMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  asOf: string;
}

export type RequirementNode =
  | {
      type: "group";
      logic: "ALL" | "ANY";
      severity: string;
      label: string | null;
      failMessage: string | null;
      children: RequirementNode[];
    }
  | {
      type: "rule";
      label: string;
      severity: string;
      field: { key: string; label: string; unit: string | null };
      operator: string;
      value: unknown;
      /** İnsan diliyle şart, örn. "Firma yaşı en fazla 3 yıl" */
      description: string;
      failMessage: string;
      unknownMessage: string | null;
      hint: string | null;
    };

export interface ProgramDetailDTO extends Omit<ProgramSummaryDTO, "links" | "ruleSetVersion"> {
  legislationRef: string | null;
  sources: string[];
  calls: { title: string | null; opensAt: string | null; closesAt: string | null; continuous: boolean; note: string | null }[];
  ruleSet: {
    id: string;
    version: number;
    publishedAt: string | null;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    changeNote: string | null;
  } | null;
  /** Uygunluk şartları ağacı. Kök her zaman "ALL" grubudur. */
  requirements: RequirementNode | null;
  benefits: {
    name: string;
    kind: string;
    calcType: string;
    rate: number | null;
    minAmount: number | null;
    maxAmount: number | null;
    conditional: boolean;
    notes: string | null;
  }[];
  documents: { code: string; name: string; mandatory: boolean; stage: string; conditional: boolean; whereToGet: string | null }[];
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

// ── Sorgular ──────────────────────────────────────────────────

export async function listProgramsForApi(query: ListProgramsQuery, now: Date): Promise<{ items: ProgramSummaryDTO[]; meta: ListProgramsMeta }> {
  const programs = await db.supportProgram.findMany({
    where: {
      status: "ACTIVE",
      ...(query.q && {
        OR: [{ name: { contains: query.q, mode: "insensitive" } }, { summary: { contains: query.q, mode: "insensitive" } }],
      }),
      ...(query.institution && { institution: { code: { in: query.institution } } }),
      ...(query.supportType && { supportTypes: { hasSome: query.supportType } }),
      ...(query.verified !== undefined && { lastVerifiedAt: query.verified ? { not: null } : null }),
    },
    include: {
      institution: true,
      calls: true,
      ruleSets: { where: effectiveRuleSet(now), select: { version: true }, take: 1 },
    },
  });

  // Çağrı durumu tarihe göre hesaplanır; program sayısı yüzlerle sınırlı olduğu için bellekte filtrelenir.
  const all = programs
    .map((p): ProgramSummaryDTO => ({
      id: p.id,
      code: p.code,
      slug: p.slug,
      name: p.name,
      summary: p.summary,
      institution: { code: p.institution.code, name: p.institution.name },
      supportTypes: p.supportTypes,
      callStatus: callStatus(p.calls, now),
      verified: p.lastVerifiedAt !== null,
      lastVerifiedAt: iso(p.lastVerifiedAt),
      ruleSetVersion: p.ruleSets[0]?.version ?? null,
      officialUrl: p.officialUrl,
      links: { self: `/api/programs/${p.id}`, page: `/destekler/${p.slug}` },
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "tr"))
    .filter((p) => !query.callStatus || query.callStatus.includes(p.callStatus));

  const start = (query.page - 1) * query.pageSize;
  return {
    items: all.slice(start, start + query.pageSize),
    meta: {
      total: all.length,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(all.length / query.pageSize)),
      asOf: now.toISOString(),
    },
  };
}

export async function getProgramDetailForApi(idOrSlug: string, now: Date): Promise<ProgramDetailDTO | null> {
  const isUuid = z.uuid().safeParse(idOrSlug).success;
  const p = await db.supportProgram.findFirst({
    where: { status: "ACTIVE", ...(isUuid ? { id: idOrSlug } : { slug: idOrSlug }) },
    include: {
      institution: true,
      calls: { orderBy: { opensAt: "asc" } },
      ruleSets: {
        where: effectiveRuleSet(now),
        take: 1,
        include: {
          groups: true,
          rules: { include: { fact: true } },
          benefitComponents: { orderBy: { sortOrder: "asc" } },
          programDocuments: { include: { document: true } },
        },
      },
    },
  });
  if (!p) return null;

  const rs = p.ruleSets[0] ?? null;
  const names = await getDisplayNames();

  const buildTree = (groupId: string): RequirementNode => {
    const g = rs!.groups.find((x) => x.id === groupId)!;
    const children = [
      ...rs!.rules
        .filter((r) => r.groupId === groupId)
        .map((r) => ({
          order: r.sortOrder,
          node: {
            type: "rule" as const,
            label: r.label,
            severity: r.severity,
            field: { key: r.factKey, label: r.fact.label, unit: r.fact.unit },
            operator: r.operator,
            value: r.value,
            description: describeRule(r, names.lists, names.provinces, names.naces),
            failMessage: r.messageFail,
            unknownMessage: r.messageUnknown,
            hint: r.fixHint,
          },
        })),
      ...rs!.groups.filter((c) => c.parentGroupId === groupId).map((c) => ({ order: c.sortOrder, node: buildTree(c.id) })),
    ].sort((a, b) => a.order - b.order);
    return { type: "group", logic: g.logic, severity: g.severity, label: g.label, failMessage: g.messageFail, children: children.map((c) => c.node) };
  };
  const root = rs?.groups.find((g) => g.parentGroupId === null);

  return {
    id: p.id,
    code: p.code,
    slug: p.slug,
    name: p.name,
    summary: p.summary,
    institution: { code: p.institution.code, name: p.institution.name },
    supportTypes: p.supportTypes,
    callStatus: callStatus(p.calls, now),
    verified: p.lastVerifiedAt !== null,
    lastVerifiedAt: iso(p.lastVerifiedAt),
    officialUrl: p.officialUrl,
    legislationRef: p.legislationRef,
    sources: p.sourceNotes ? p.sourceNotes.split("\n") : [],
    calls: p.calls.map((c) => ({ title: c.title, opensAt: iso(c.opensAt), closesAt: iso(c.closesAt), continuous: c.isContinuous, note: c.note })),
    ruleSet: rs && {
      id: rs.id,
      version: rs.version,
      publishedAt: iso(rs.publishedAt),
      effectiveFrom: iso(rs.effectiveFrom),
      effectiveTo: iso(rs.effectiveTo),
      changeNote: rs.changeNote,
    },
    requirements: root ? buildTree(root.id) : null,
    benefits: (rs?.benefitComponents ?? []).map((b) => ({
      name: b.name,
      kind: b.kind,
      calcType: b.calcType,
      rate: b.rate?.toNumber() ?? null,
      minAmount: b.minAmount?.toNumber() ?? null,
      maxAmount: b.maxAmount?.toNumber() ?? null,
      conditional: b.condition !== null,
      notes: b.notes,
    })),
    documents: (rs?.programDocuments ?? []).map((d) => ({
      code: d.document.code,
      name: d.document.name,
      mandatory: d.isMandatory,
      stage: d.stage,
      conditional: d.condition !== null,
      whereToGet: d.document.whereToGet,
    })),
  };
}
