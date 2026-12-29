// DB kaydı → form varsayılanları (string)
type Dec = { toNumber(): number } | null;

const money = (d: Dec) => (d == null ? "" : new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(d.toNumber()));
const tri = (b: boolean | null) => (b == null ? "" : String(b));

export function companyToFormDefaults(c: {
  legalName: string;
  taxNumber: string | null;
  legalForm: string | null;
  provinceCode: string | null;
  primaryNaceCode: string | null;
  foundedAt: Date | null;
  employeeCount: number | null;
  annualRevenue: Dec;
  revenueYear: number | null;
  balanceSheetTotal: Dec;
  isExporter: boolean | null;
  exportRevenue: Dec;
  hasWomanFounder: boolean | null;
  hasYoungFounder: boolean | null;
  plannedInvestmentAmount: Dec;
  extraFacts?: unknown;
}): Record<string, string> {
  const extras = Object.fromEntries(
    Object.entries((c.extraFacts as Record<string, unknown>) ?? {})
      .filter(([, v]) => v !== null && v !== undefined)
      .map(([k, v]) => [`extra.${k}`, String(v)]),
  );
  return {
    ...extras,
    legalName: c.legalName,
    taxNumber: c.taxNumber ?? "",
    legalForm: c.legalForm ?? "",
    provinceCode: c.provinceCode ?? "",
    primaryNaceCode: c.primaryNaceCode ?? "",
    foundedAt: c.foundedAt ? c.foundedAt.toISOString().slice(0, 10) : "",
    employeeCount: c.employeeCount?.toString() ?? "",
    annualRevenue: money(c.annualRevenue),
    revenueYear: c.revenueYear?.toString() ?? "",
    balanceSheetTotal: money(c.balanceSheetTotal),
    isExporter: tri(c.isExporter),
    exportRevenue: money(c.exportRevenue),
    hasWomanFounder: tri(c.hasWomanFounder),
    hasYoungFounder: tri(c.hasYoungFounder),
    plannedInvestmentAmount: money(c.plannedInvestmentAmount),
  };
}
