// GET /api/programs/[id] — tek bir desteğin detayı ve başvuru şartları.
// [id] program UUID'si ya da slug'ı olabilir: /api/programs/yatirim-tesvik-belgesi-9903

import type { NextRequest } from "next/server";
import { getProgramDetailForApi, programIdParamSchema } from "@/modules/programs/api";
import { ApiError, ok, withApi, zodDetails } from "@/shared/api/http";

export const GET = withApi(async (_req: NextRequest, ctx: RouteContext<"/api/programs/[id]">) => {
  const { id } = await ctx.params;
  const parsed = programIdParamSchema.safeParse(decodeURIComponent(id));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", "Program kimliği geçersiz.", zodDetails(parsed.error, "id"));

  const program = await getProgramDetailForApi(parsed.data, new Date());
  if (!program) throw new ApiError("NOT_FOUND", "Aktif bir destek programı bulunamadı.");
  return ok(program);
});
