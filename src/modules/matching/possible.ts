import type { ProgramMatchResult } from "./evaluate-program-match";

/** Uygun ya da tek engeli henüz verilmemiş bilgi olan destek: şimdiki bilgilerle elenmemiş demektir */
export const isPossible = (r: Pick<ProgramMatchResult, "status" | "failedRules">) =>
  r.status === "ELIGIBLE" || r.failedRules.every((f) => f.reason === "MISSING_INFO");
