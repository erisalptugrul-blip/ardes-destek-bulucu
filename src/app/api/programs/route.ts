// GET /api/programs — aktif destek programlarını filtreleyerek listeler.
//
// Sorgu parametreleri (hepsi opsiyonel):
//   q            ad/özet içinde arama              ?q=fuar
//   institution  kurum kodu (virgülle çoklu)       ?institution=KOSGEB,TICARET
//   supportType  destek türü (virgülle çoklu)      ?supportType=HIBE
//   callStatus   OPEN | CONTINUOUS | CLOSED | UNKNOWN
//   verified     true | false
//   page, pageSize (varsayılan 1, 20; en fazla 200)

import type { NextRequest } from "next/server";
import { listProgramsForApi, listProgramsQuerySchema } from "@/modules/programs/api";
import { ok, parseQuery, withApi } from "@/shared/api/http";

export const GET = withApi(async (req: NextRequest) => {
  const query = parseQuery(req, listProgramsQuerySchema);
  const { items, meta } = await listProgramsForApi(query, new Date());
  return ok(items, meta);
});
