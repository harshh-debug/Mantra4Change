import { classifyRisk } from "../program-review/metrics.ts";
import type { Seed, GrantPerformance } from "../../lib/data/types.ts";
import { selectGrantMonth, summarizeFinance } from "./selection.ts";

export type GrantFacts = ReturnType<typeof assembleGrantFacts>;
export type GrantSearch = Record<string, string | string[] | undefined>;

export function parseGrantSelection(seed: Pick<Seed, "grantPerformance" | "months">, search: GrantSearch) {
  const errors: string[] = [];
  const first = [...seed.grantPerformance].sort((a, b) => a.grantId.localeCompare(b.grantId))[0];
  const read = (key: string, fallback: string) => {
    const value = search[key];
    if (Array.isArray(value)) { errors.push(`Choose one ${key}.`); return ""; }
    return value || fallback;
  };
  const grantId = read("grant", first?.grantId ?? "");
  const month = read("month", seed.months.at(-1) ?? "");
  if (!seed.grantPerformance.some((item) => item.grantId === grantId)) errors.push("The selected grant is unavailable.");
  if (!seed.months.includes(month)) errors.push("The selected month is unavailable.");
  const performance = seed.grantPerformance.find((item) => item.grantId === grantId && item.reportingMonth === month);
  if (!performance && errors.length === 0) errors.push("No report is available for this grant and month.");
  return { grantId, month, performance, errors };
}

export function assembleGrantFacts(seed: Seed, performance: GrantPerformance) {
  const selection = selectGrantMonth(seed, performance);
  const finance = summarizeFinance(selection.financeLines);
  const historicalLines = seed.financeLines.filter((line) =>
    line.grantId === performance.grantId && line.reportingMonth <= performance.reportingMonth);
  const monthlyRollup = historicalLines.reduce((sum, line) => sum + line.monthlyUtilizedUnits, 0);
  const lineDiscrepancies = selection.financeLines.map((line) => {
    const monthlyTotal = historicalLines.filter((other) => other.budgetLine === line.budgetLine)
      .reduce((sum, other) => sum + other.monthlyUtilizedUnits, 0);
    const rate = line.approvedBudgetUnits === 0 ? null : line.cumulativeUtilizedUnits / line.approvedBudgetUnits;
    return { line, monthlyTotal, rate, cumulativeDiffers: monthlyTotal !== line.cumulativeUtilizedUnits,
      rateDiffers: rate === null || Math.abs(rate - line.suppliedUtilizationRate) > 0.00005 + Number.EPSILON };
  });
  const indicators = [
    { label: "Participation", measure: selection.outcomes.participation },
    { label: "Evidence submission", measure: selection.outcomes.evidence },
    { label: "Attendance", measure: selection.outcomes.attendance },
  ].filter((item) => item.measure.rate !== null).sort((a, b) => a.measure.rate! - b.measure.rate!);
  const lowest = indicators[0];
  const sourceRows = seed.schools.filter((row) => row.reportingMonth === performance.reportingMonth &&
    performance.coveredDistricts.includes(row.district));
  return {
    performance, ...selection, finance, monthlyRollup, lineDiscrepancies,
    risk: lowest ? { ...lowest, band: classifyRisk(lowest.measure.rate)! } : null,
    schoolSources: [...new Set(sourceRows.map((row) => row.source.file))],
  };
}
