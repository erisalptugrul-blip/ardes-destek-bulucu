// POST /api/match/count — form doldurulurken üstteki sayaç: verilen bilgilerle henüz elenmemiş destek sayısı.
// Gövde /api/match ile aynıdır, yanıt yalnızca { possible, total }. Kayıt tutmaz.
import type { NextRequest } from "next/server";
import { matchCompanyProfile, matchRequestSchema } from "@/modules/matching/api";
import { isPossible } from "@/modules/matching/possible";
import { ok, parseJsonBody, withApi } from "@/shared/api/http";

export const POST = withApi(async (req: NextRequest) => {
  const body = await parseJsonBody(req, matchRequestSchema);
  const { results } = await matchCompanyProfile(body, new Date());
  return ok({ possible: results.filter(isPossible).length, total: results.length });
});
