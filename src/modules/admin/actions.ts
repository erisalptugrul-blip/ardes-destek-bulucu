"use server";

// Admin sunucu eylemleri. Her eylem İLK İŞ olarak oturumu doğrular (proxy'ye güvenmez):
// server action'lar doğrudan POST ile çağrılabilir.

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { exportProgramDefinition, importProgramDefinition } from "@/modules/programs/definition/importer";
import { allow, clientIp } from "@/shared/api/rate-limit";
import { db } from "@/shared/lib/db";
import { requireAdmin } from "./guard";
import { ADMIN_COOKIE, adminSecret, checkSecret, createSessionToken, SESSION_TTL_SECONDS } from "./session";
import { trEndOfDay, trStartOfDay } from "@/shared/utils/dates";
import { formatDate } from "@/shared/utils/format";

async function audit(entityId: string, action: string, diff?: unknown) {
  await db.auditLog.create({
    data: { entity: "support_program", entityId, action, diff: diff === undefined ? undefined : (diff as Prisma.InputJsonValue) },
  });
}

const revalidateProgramPages = () => {
  revalidatePath("/admin/programs", "layout");
  revalidatePath("/destekler", "layout");
};

// ── Giriş / çıkış ─────────────────────────────────────────────

export type LoginState = { error?: string };

/** Yalnızca yönetim sayfalarına yönlendir (açık yönlendirme açığını önler) */
function safeNext(raw: FormDataEntryValue | null) {
  const v = typeof raw === "string" ? raw : "";
  return /^\/(admin|firmalar)(\/|\?|$)/.test(v) && !v.includes("\\") ? v : "/admin/programs";
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!adminSecret()) return { error: "Yönetim paneli kapalı: sunucuda ADMIN_SECRET (en az 16 karakter) tanımlı değil." };
  if (!allow(`login:${clientIp(await headers())}`, 30, 15 * 60_000)) return { error: "Çok fazla deneme yapıldı. 15 dakika sonra tekrar deneyin." };
  const secret = String(formData.get("secret") ?? "");
  if (!(await checkSecret(secret))) {
    // Kaba kuvvet denemelerini yavaşlat
    await new Promise((r) => setTimeout(r, 800));
    return { error: "Şifre hatalı." };
  }
  (await cookies()).set(ADMIN_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  redirect(safeNext(formData.get("next")));
}

export async function logoutAction() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

// ── Program tanımı (JSON kural seti) ─────────────────────────

export type DefinitionState = {
  /** Her yanıtta benzersiz: istemci yeni yanıtı nesne kimliğine değil buna göre ayırt eder */
  nonce?: string;
  intent?: "validate" | "save";
  ok?: boolean;
  message?: string;
  errors?: string[];
  json?: string;
};

/** JSON.parse hatasını satır/sütun bilgisiyle anlaşılır hale getirir */
function parseJsonWithPosition(text: string): { value: unknown } | { error: string } {
  try {
    return { value: JSON.parse(text) };
  } catch (e) {
    const m = /position (\d+)/.exec((e as Error).message);
    if (m) {
      const pos = Number(m[1]);
      const before = text.slice(0, pos);
      const line = before.split("\n").length;
      const col = pos - before.lastIndexOf("\n");
      return { error: `JSON sözdizimi hatası: satır ${line}, sütun ${col}. (Eksik virgül, tırnak veya parantez olabilir.)` };
    }
    return { error: `JSON sözdizimi hatası: ${(e as Error).message}` };
  }
}

export async function definitionAction(programId: string | null, prev: DefinitionState, formData: FormData): Promise<DefinitionState> {
  const result = await runDefinitionAction(programId, prev, formData);
  return { ...result, nonce: crypto.randomUUID() };
}

async function runDefinitionAction(programId: string | null, _prev: DefinitionState, formData: FormData): Promise<DefinitionState> {
  await requireAdmin();
  const intent = formData.get("intent") === "save" ? "save" : "validate";
  const json = String(formData.get("definition") ?? "");
  const parsed = parseJsonWithPosition(json);
  if ("error" in parsed) return { intent, ok: false, errors: [parsed.error], json };

  const raw = parsed.value as { code?: unknown; slug?: unknown };
  const errors: string[] = [];

  // Kimlik kuralları: düzenlemede kod değiştirilemez; yeni programda kod/slug boş olmalı
  if (programId) {
    const current = await db.supportProgram.findUnique({ where: { id: programId }, select: { code: true } });
    if (!current) return { intent, ok: false, errors: ["Program bulunamadı."], json };
    if (raw.code !== current.code) errors.push(`code: Program kodu değiştirilemez ("${current.code}" olmalı). Yeni program için "Yeni program" sayfasını kullanın.`);
  } else if (typeof raw.code === "string" && (await db.supportProgram.findUnique({ where: { code: raw.code } }))) {
    errors.push(`code: "${raw.code}" kodlu bir program zaten var. Düzenlemek için listeden açın.`);
  }
  if (typeof raw.slug === "string") {
    const owner = await db.supportProgram.findUnique({ where: { slug: raw.slug }, select: { id: true } });
    if (owner && owner.id !== programId) errors.push(`slug: "${raw.slug}" başka bir program tarafından kullanılıyor.`);
  }
  if (errors.length) return { intent, ok: false, errors, json };

  const result = await importProgramDefinition(db, parsed.value, { dryRun: intent === "validate" });
  if (!result.ok) return { intent, ok: false, errors: result.errors, json };

  if (intent === "validate") {
    const what = {
      created: "Kaydedilirse yeni program olarak eklenecek (v1).",
      new_version: `Kaydedilirse kural setinin yeni versiyonu yayınlanacak (v${result.version}).`,
      unchanged: "Kural setinde değişiklik yok; kaydedilirse yalnızca program bilgileri ve başvuru dönemleri güncellenir.",
    }[result.action];
    return { intent, ok: true, message: `Tanım geçerli. ${what}`, json };
  }

  const program = await db.supportProgram.findUniqueOrThrow({ where: { code: result.code }, select: { id: true } });
  await audit(program.id, result.action === "created" ? "create" : result.action === "new_version" ? "publish_version" : "update_metadata", {
    version: result.version,
  });
  revalidateProgramPages();

  if (!programId) redirect(`/admin/programs/${program.id}?kaydedildi=yeni`);
  // Veritabanındaki standart hali geri döndür (Zod varsayılanları eklenmiş olabilir); düzenleyici bunu temel alır.
  const canonical = await exportProgramDefinition(db, program.id);
  return {
    intent,
    ok: true,
    json: canonical ? JSON.stringify(canonical, null, 2) : json,
    message:
      result.action === "new_version"
        ? canonical?.effectiveFrom && trStartOfDay(canonical.effectiveFrom) > new Date()
          ? `Kaydedildi: kural seti v${result.version} ${formatDate(trStartOfDay(canonical.effectiveFrom))} günü yürürlüğe girecek. O güne kadar mevcut şartlar geçerli kalır.`
          : `Kaydedildi: kural seti v${result.version} yayınlandı. Önceki versiyon emekliye ayrıldı; eski eşleştirme sonuçları kendi versiyonlarına bağlı kalır.`
        : "Kaydedildi: kural setinde değişiklik yoktu; program bilgileri ve başvuru dönemleri güncellendi.",
  };
}

// ── Aktif / pasif ────────────────────────────────────────────

export async function setProgramStatusAction(programId: string, formData: FormData) {
  await requireAdmin();
  const status = z.enum(["ACTIVE", "ARCHIVED"]).parse(formData.get("status"));
  const before = await db.supportProgram.findUniqueOrThrow({ where: { id: programId }, select: { status: true } });
  await db.supportProgram.update({ where: { id: programId }, data: { status } });
  await audit(programId, "set_status", { from: before.status, to: status });
  revalidateProgramPages();
}

// ── Başvuru dönemleri / son başvuru tarihi ────────────────────

export type CallsState = { ok?: boolean; message?: string; errors?: Record<string, string> };

const isoDate = z.union([z.literal(""), z.iso.date("Geçerli bir tarih girin")]);
const callRowSchema = z
  .object({
    title: z.string().trim().max(120, "En fazla 120 karakter"),
    opensAt: isoDate,
    closesAt: isoDate,
    continuous: z.boolean(),
    note: z.string().trim().max(300, "En fazla 300 karakter"),
    remove: z.boolean(),
  })
  .superRefine((r, ctx) => {
    if (r.opensAt && r.closesAt && r.closesAt < r.opensAt)
      ctx.addIssue({ code: "custom", path: ["closesAt"], message: "Son başvuru tarihi açılış tarihinden önce olamaz" });
    if (!r.continuous && !r.opensAt && !r.closesAt && !r.remove && (r.title || r.note))
      ctx.addIssue({ code: "custom", path: ["closesAt"], message: "Tarih girin ya da 'Sürekli başvuru'yu işaretleyin" });
  });

export async function saveCallsAction(programId: string, _prev: CallsState, formData: FormData): Promise<CallsState> {
  await requireAdmin();
  const count = Math.min(Number(formData.get("rowCount") ?? 0), 50);
  const rows = Array.from({ length: count }, (_, i) => ({
    title: String(formData.get(`calls.${i}.title`) ?? ""),
    opensAt: String(formData.get(`calls.${i}.opensAt`) ?? ""),
    closesAt: String(formData.get(`calls.${i}.closesAt`) ?? ""),
    continuous: formData.get(`calls.${i}.continuous`) === "on",
    note: String(formData.get(`calls.${i}.note`) ?? ""),
    remove: formData.get(`calls.${i}.remove`) === "on",
  }));

  const errors: Record<string, string> = {};
  const valid: z.infer<typeof callRowSchema>[] = [];
  rows.forEach((row, i) => {
    const r = callRowSchema.safeParse(row);
    if (!r.success) for (const issue of r.error.issues) errors[`calls.${i}.${String(issue.path[0])}`] = issue.message;
    else valid.push(r.data);
  });
  if (Object.keys(errors).length) return { ok: false, errors, message: "Bazı satırlar hatalı." };

  // Tamamen boş ve silinmek istenen satırlar atılır
  const keep = valid.filter((r) => !r.remove && (r.continuous || r.opensAt || r.closesAt || r.title));
  const before = await db.programCall.findMany({ where: { programId } });
  await db.$transaction([
    db.programCall.deleteMany({ where: { programId } }),
    db.programCall.createMany({
      data: keep.map((r) => ({
        programId,
        title: r.title || null,
        note: r.note || null,
        isContinuous: r.continuous,
        opensAt: r.opensAt ? trStartOfDay(r.opensAt) : null,
        closesAt: r.closesAt ? trEndOfDay(r.closesAt) : null,
      })),
    }),
  ]);
  await audit(programId, "update_calls", {
    before: before.map((c) => ({ opensAt: c.opensAt, closesAt: c.closesAt, continuous: c.isContinuous })),
    after: keep.map((c) => ({ opensAt: c.opensAt || null, closesAt: c.closesAt || null, continuous: c.continuous })),
  });
  revalidateProgramPages();
  return { ok: true, message: `Başvuru dönemleri kaydedildi (${keep.length} dönem).` };
}
