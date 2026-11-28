import { measure, summarizeProgram } from "../program-review/metrics.ts";
import type { GrantFinanceLine, GrantPerformance, Seed } from "../../lib/data/types.ts";

export function selectGrantMonth(
  seed: Pick<Seed, "schools" | "financeLines" | "evidence">,
  performance: GrantPerformance,
) {
  const { grantId, reportingMonth, coveredDistricts } = performance;
  const matchesReport = (row: { grantId: string; reportingMonth: string }) =>
    row.grantId === grantId && row.reportingMonth === reportingMonth;
  const districts = new Set(coveredDistricts);
  const schoolRows = seed.schools.filter(
    (school) => school.reportingMonth === reportingMonth && districts.has(school.district),
  );
  return {
    schoolRows,
    outcomes: summarizeProgram(schoolRows),
    financeLines: seed.financeLines.filter(matchesReport),
    evidence: seed.evidence.filter(matchesReport),
  };
}

export function summarizeFinance(lines: readonly GrantFinanceLine[]) {
  let approved = 0;
  let monthly = 0;
  let cumulative = 0;

  for (const line of lines) {
    approved += line.approvedBudgetUnits;
    monthly += line.monthlyUtilizedUnits;
    cumulative += line.cumulativeUtilizedUnits;
  }

  return { monthly, utilization: measure(cumulative, approved) };
}
