// Belge kontrol listesi: koşulu sağlanan program belgeleri − firmanın elindeki belgeler.

import { evaluateExpr } from "./operators";
import type { DocumentCheck, EvalContext, Facts, ProgramDocumentDTO } from "./types";

export function buildDocumentChecklist(
  docs: ProgramDocumentDTO[],
  facts: Facts,
  ctx: EvalContext,
  companyDocs: Record<string, "VAR" | "YOK" | "SURESI_DOLMUS">,
): DocumentCheck[] {
  const out: DocumentCheck[] = [];
  for (const d of docs) {
    const o = d.condition ? evaluateExpr(d.condition, facts, ctx) : "PASS";
    if (o === "FAIL") continue; // Bu firma için istenmiyor
    out.push({
      documentId: d.documentId,
      code: d.code,
      name: d.name,
      whereToGet: d.whereToGet ?? null,
      stage: d.stage,
      isMandatory: d.isMandatory,
      conditional: o === "UNKNOWN",
      status: companyDocs[d.documentId] ?? "YOK",
    });
  }
  // Eksik zorunlu belgeler önce
  const rank = (c: DocumentCheck) => (c.status === "VAR" ? 2 : c.isMandatory ? 0 : 1);
  return out.sort((a, b) => rank(a) - rank(b));
}
