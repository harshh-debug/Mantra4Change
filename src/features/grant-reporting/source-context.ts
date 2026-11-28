import { monthLabel, number, percent } from "../../lib/format.ts";
import { thresholds } from "../program-review/review.ts";
import type { GrantFacts } from "./facts.ts";

function rowRanges(rows: number[]) {
  const ranges: { start: number; end: number }[] = [];
  for (const row of [...new Set(rows)].sort((a, b) => a - b)) {
    const previous = ranges.at(-1);
    if (previous && row === previous.end + 1) previous.end = row;
    else ranges.push({ start: row, end: row });
  }
  return ranges.map(({ start, end }) => start === end ? String(start) : `${start}–${end}`).join(", ");
}

export function sourceContext(facts: GrantFacts) {
  const { performance, schoolRows, historicalLines, risk } = facts;
  const periods = [...new Set(historicalLines.map((line) => line.reportingMonth))].sort();
  return {
    outcomes: [
      "Participation and evidence submission each divide the relevant school count by the number of eligible schools in the covered districts. Attendance divides session attendance by enrollment × 2 subject slots.",
      ...performance.coveredDistricts.map((district) => {
        const rows = schoolRows.filter((row) => row.district === district).map((row) => row.source.row);
        return `${district} · ${rows.length ? `rows ${rowRanges(rows)}` : "no matching rows"}`;
      }),
    ],
    finance: [
      "Utilization divides the stored cumulative units by the approved units from the selected snapshot. The monthly rollup adds the monthly entries through that period.",
      ...periods.map((period) => `${monthLabel(period)} · rows ${
        rowRanges(historicalLines.filter((line) => line.reportingMonth === period).map((line) => line.source.row))
      } · ${period === performance.reportingMonth ? "selected snapshot and monthly rollup" : "monthly rollup"}`),
    ],
    status: [
      "The grant performance record supplies the reporting status, due date, milestones, and source risk label. Computed risk uses the lowest available outcome rate.",
      ...(risk ? [`${risk.label} drives the ${risk.band} band at ${percent(risk.measure.rate)} (${number(risk.measure.numerator)} / ${number(risk.measure.denominator)}). Threshold ${thresholds[risk.band]}.`] : []),
    ],
  };
}
