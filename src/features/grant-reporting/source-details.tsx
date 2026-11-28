import { monthLabel, number } from "../../lib/format";
import type { GrantFacts } from "./facts";

function rowRanges(rows: number[]) {
  const ranges: { start: number; end: number }[] = [];
  for (const row of [...new Set(rows)].sort((a, b) => a - b)) {
    const previous = ranges.at(-1);
    if (previous && row === previous.end + 1) previous.end = row;
    else ranges.push({ start: row, end: row });
  }
  return ranges.map(({ start, end }) => start === end ? String(start) : `${start}–${end}`).join(", ");
}

export function SourceDetails({ facts }: { facts: GrantFacts }) {
  const { performance, outcomes, evidence, historicalLines, schoolRows } = facts;
  const month = monthLabel(performance.reportingMonth);
  const financePeriods = [...new Set(historicalLines.map((line) => line.reportingMonth))].sort();

  return <details className="source-details" id="source-details">
    <summary>Source details</summary>
    <dl>
      <div>
        <dt>School PBL responses</dt>
        <dd>{month} · {number(outcomes.totalSchools)} school records</dd>
        {performance.coveredDistricts.map((district) => {
          const rows = schoolRows.filter((row) => row.district === district).map((row) => row.source.row);
          return <dd key={district}>{district} · {rows.length ? `Rows ${rowRanges(rows)}` : "No matching rows"}</dd>;
        })}
      </div>
      <div>
        <dt>Grant performance and milestones</dt>
        <dd>{month} · Row {performance.source.row}. Covers the grant scope, cross-check of school outcomes, report status, and milestones.</dd>
      </div>
      <div>
        <dt>Grant profile and finance</dt>
        {financePeriods.map((period) => <dd key={period}>
          {monthLabel(period)} · Rows {historicalLines.filter((line) => line.reportingMonth === period).map((line) => line.source.row).join(", ")} · {period === performance.reportingMonth ? "Selected snapshot and monthly rollup" : "Monthly rollup"}
        </dd>)}
      </div>
      <div>
        <dt>Evidence and media index</dt>
        <dd>{month}{evidence.length === 0 && " · No matching records"}</dd>
        {evidence.map((asset) => <dd key={asset.recordId}>Row {asset.source.row} · <a href={`#evidence-${asset.recordId}`}>{asset.recordId} · {asset.title}</a></dd>)}
      </div>
    </dl>
  </details>;
}
