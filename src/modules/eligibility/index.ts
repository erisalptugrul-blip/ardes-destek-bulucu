// Kural motorunun dışa açık API'si. Diğer modüller sadece buradan import eder.
export * from "./types";
export { buildFacts, computeSmeScale, ageInYears, missingSources, FACT_KEYS } from "./facts";
export type { CompanyInput, FactReferences, SmeThreshold, SmeScale } from "./facts";
export { evaluateCondition, evaluateExpr } from "./operators";
export { evaluateProgram, evaluateChecks, classify, rankEvaluations, callStatus } from "./evaluate";
export { estimateBenefit } from "./benefit";
export { buildDocumentChecklist } from "./documents";
