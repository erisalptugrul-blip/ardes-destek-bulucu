// API ortak katmanı: tek tip hata zarfı, Zod hatalarının dönüştürülmesi, güvenli gövde okuma.
//
// Başarılı yanıt:  { "data": ..., "meta"?: ... }
// Hata yanıtı:     { "error": { "code", "message", "details"?, "requestId" } }

import { connection, type NextRequest } from "next/server";
import { z } from "zod";

export type ErrorCode =
  | "INVALID_JSON"
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "TOO_MANY_REQUESTS"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

const STATUS: Record<ErrorCode, number> = {
  INVALID_JSON: 400,
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  TOO_MANY_REQUESTS: 429,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

export interface ErrorDetail {
  /** Hatalı alanın yolu, örn. "company.employeeCount" */
  path: string;
  message: string;
}

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; details?: ErrorDetail[]; requestId: string };
}

export interface ApiSuccessBody<T, M = undefined> {
  data: T;
  meta?: M;
}

/** Bilinçli olarak fırlatılan, istemciye gösterilebilir hata */
export class ApiError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = "ApiError";
  }
  get status() {
    return STATUS[this.code];
  }
}

export function zodDetails(error: z.ZodError, prefix?: string): ErrorDetail[] {
  return error.issues.map((i) => ({
    path: [prefix, ...i.path.map(String)].filter(Boolean).join(".") || "(kök)",
    message: i.message,
  }));
}

export function ok<T, M = undefined>(data: T, meta?: M, init?: ResponseInit) {
  const body: ApiSuccessBody<T, M> = meta === undefined ? { data } : { data, meta };
  return Response.json(body, init);
}

/** Veritabanına ulaşılamıyor mu? (Prisma 7 + pg adapter hata biçimleri) */
function isDatabaseUnavailable(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  const code = (e as { code?: string }).code;
  return (
    e.name === "PrismaClientInitializationError" ||
    code === "P1001" ||
    code === "P1002" ||
    /DatabaseNotReachable|Can't reach database server|ECONNREFUSED/i.test(e.message)
  );
}

export function errorResponse(e: unknown, requestId: string): Response {
  let err: ApiError;
  if (e instanceof ApiError) err = e;
  else if (e instanceof z.ZodError) err = new ApiError("VALIDATION_ERROR", "İstek doğrulanamadı.", zodDetails(e));
  else if (isDatabaseUnavailable(e)) err = new ApiError("SERVICE_UNAVAILABLE", "Veritabanına şu an ulaşılamıyor. Lütfen biraz sonra tekrar deneyin.");
  else err = new ApiError("INTERNAL_ERROR", "Beklenmeyen bir hata oluştu.");

  // Beklenmeyen hatalar sunucu loguna tam olarak yazılır; istemciye iç ayrıntı sızdırılmaz.
  if (err.status >= 500) console.error(`[api] ${requestId}`, e);

  const body: ApiErrorBody = {
    error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}), requestId },
  };
  return Response.json(body, {
    status: err.status,
    headers: { "x-request-id": requestId, ...(err.status === 503 ? { "retry-after": "10" } : {}) },
  });
}

/**
 * Route handler sarmalayıcı: istek kimliği, try/catch ve tek tip hata yanıtı.
 * connection() try'ın DIŞINDA çağrılır — Next'in prerender sinyalleri hata olarak yakalanmamalı.
 */
export function withApi<Ctx>(handler: (req: NextRequest, ctx: Ctx, requestId: string) => Promise<Response>) {
  return async (req: NextRequest, ctx: Ctx): Promise<Response> => {
    await connection();
    const requestId = crypto.randomUUID();
    try {
      const res = await handler(req, ctx, requestId);
      res.headers.set("x-request-id", requestId);
      res.headers.set("cache-control", "no-store");
      return res;
    } catch (e) {
      return errorResponse(e, requestId);
    }
  };
}

/** Sorgu parametrelerini Zod şemasıyla doğrular. Tekrarlanan parametreler (?a=1&a=2) dizi olarak gelir. */
export function parseQuery<S extends z.ZodType>(req: NextRequest, schema: S): z.infer<S> {
  const raw: Record<string, string | string[]> = {};
  for (const key of new Set(req.nextUrl.searchParams.keys())) {
    const all = req.nextUrl.searchParams.getAll(key);
    raw[key] = all.length > 1 ? all : all[0];
  }
  const r = schema.safeParse(raw);
  if (!r.success) throw new ApiError("VALIDATION_ERROR", "Sorgu parametreleri geçersiz.", zodDetails(r.error, "query"));
  return r.data;
}

/** JSON gövdeyi boyut sınırıyla okur ve Zod şemasıyla doğrular. */
export async function parseJsonBody<S extends z.ZodType>(req: NextRequest, schema: S, maxBytes = 64 * 1024): Promise<z.infer<S>> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json"))
    throw new ApiError("UNSUPPORTED_MEDIA_TYPE", "İstek gövdesi application/json olmalı.");

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new ApiError("PAYLOAD_TOO_LARGE", `İstek gövdesi en fazla ${maxBytes / 1024} KB olabilir.`);

  const text = await req.text();
  if (Buffer.byteLength(text) > maxBytes) throw new ApiError("PAYLOAD_TOO_LARGE", `İstek gövdesi en fazla ${maxBytes / 1024} KB olabilir.`);

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError("INVALID_JSON", "İstek gövdesi geçerli bir JSON değil.");
  }
  const r = schema.safeParse(json);
  if (!r.success) throw new ApiError("VALIDATION_ERROR", "İstek gövdesi doğrulanamadı.", zodDetails(r.error));
  return r.data;
}
