/** Verilen anda yürürlükte olan yayınlanmış kural setini seçen Prisma filtresi. Bütün sorgular bunu kullanır. */
export const effectiveRuleSet = (now: Date) => ({
  status: "PUBLISHED" as const,
  AND: [
    { OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: now } }] },
    { OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }] },
  ],
});

/** Aynı kuralın bellekteki karşılığı */
export const isEffective = (r: { status: string; effectiveFrom: Date | null; effectiveTo: Date | null }, now: Date) =>
  r.status === "PUBLISHED" && (!r.effectiveFrom || r.effectiveFrom <= now) && (!r.effectiveTo || r.effectiveTo >= now);
