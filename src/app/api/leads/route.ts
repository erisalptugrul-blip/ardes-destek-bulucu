// POST /api/leads — sonuç sayfasındaki "danışman arasın" formu.
import { after, type NextRequest } from "next/server";
import { dataController } from "@/modules/leads/config";
import { notifyNewLead } from "@/modules/leads/notify";
import { leadRequestSchema } from "@/modules/leads/schema";
import { createLead } from "@/modules/leads/service";
import { ApiError, ok, parseJsonBody, withApi } from "@/shared/api/http";
import { allow, clientIp } from "@/shared/api/rate-limit";

export const POST = withApi(async (req: NextRequest) => {
  if (!dataController()) throw new ApiError("NOT_FOUND", "Başvuru formu şu an kapalı.");
  const body = await parseJsonBody(req, leadRequestSchema);
  if (body.website) return ok({ received: true }); // otomatik doldurulmuş; kaydedilmez, belli edilmez
  if (!allow(`lead:${clientIp(req.headers)}`, 5, 60 * 60_000)) throw new ApiError("TOO_MANY_REQUESTS", "Kısa sürede çok fazla başvuru gönderildi. Bir saat sonra tekrar deneyin.");
  const programCount = await createLead(body, new Date());
  after(() => notifyNewLead(programCount)); // ziyaretçi e-postayı beklemez
  return ok({ received: true }, undefined, { status: 201 });
});
