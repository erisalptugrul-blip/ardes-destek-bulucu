// POST /api/match — şirket profilini doğrular, kural motorunu çalıştırır ve sonuçları skor sırasıyla döndürür.
// Kayıt tutmaz: veritabanına hiçbir şey yazılmaz.
//
// Örnek gövde:
// {
//   "company": {
//     "legalForm": "LIMITED", "provinceCode": "22", "primaryNaceCode": "C.25.62.01",
//     "foundedAt": "2024-04-10", "employeeCount": 18, "annualRevenue": 42000000,
//     "hasWomanFounder": true, "plannedInvestmentAmount": 2400000,
//     "extraFacts": { "founder_share_pct": 60 }, "documents": { "VERGI_LEVHASI": "VAR" }
//   },
//   "sortBy": "score"
// }

import type { NextRequest } from "next/server";
import { matchCompanyProfile, matchRequestSchema } from "@/modules/matching/api";
import { ok, parseJsonBody, withApi } from "@/shared/api/http";

export const POST = withApi(async (req: NextRequest) => {
  const body = await parseJsonBody(req, matchRequestSchema);
  const result = await matchCompanyProfile(body, new Date());
  return ok(result);
});
