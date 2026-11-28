import Link from "next/link";
import Image from "next/image";
import { Header } from "../../components/header";
import type { Seed } from "../../lib/data/types";
import { thresholds } from "../program-review/review";
import { assembleGrantFacts, parseGrantSelection } from "./facts";
import type { GrantSearch } from "./facts";
import { createDraft } from "./draft";
import { Report } from "./report";
import { GrantForm } from "./grant-form";

const number = (value: number) => value.toLocaleString("en-IN");
const percent = (rate: number | null) => rate === null ? "No data" : `${(rate * 100).toFixed(2)}%`;
const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" });

export function GrantScreen({ seed, search }: { seed: Seed; search: GrantSearch }) {
  const selection = parseGrantSelection(seed, search);
  const grants = [...new Map(seed.grantPerformance.map((row) => [row.grantId, row])).values()].sort((a, b) => a.grantName.localeCompare(b.grantName));
  const facts = selection.performance ? assembleGrantFacts(seed, selection.performance) : null;
  const p = facts?.performance;
  const differing = facts?.lineDiscrepancies.filter((item) => item.cumulativeDiffers) ?? [];
  const rateDifferences = facts?.lineDiscrepancies.filter((item) => item.rateDiffers).length ?? 0;

  return <main><Header current="grants" /><div className="shell">
    <div className="page-heading"><div><h1>Grant Reporting</h1><p>Review the selected grant’s facts and prepare a traceable report section.</p></div>{p && <span className="period">{monthLabel(p.reportingMonth)}</span>}</div>
    <section className="filter-panel" aria-labelledby="selection-title"><div className="section-title"><div><h2 id="selection-title">Report selection</h2><p>Choose a grant and reporting month to see its linked information.</p></div></div>
      <GrantForm key={`${selection.grantId}/${selection.month}`} grantId={selection.grantId} month={selection.month}
        grants={grants.map(({ grantId, grantName, donor }) => ({ grantId, grantName, donor }))}
        months={seed.months.map((month) => ({ value: month, label: monthLabel(month) }))} />
    </section>
    {selection.errors.length ? <div className="error" role="alert"><strong>Check your selection</strong><ul>{selection.errors.map((error) => <li key={error}>{error}</li>)}</ul><Link href="/grants">Reset selection</Link></div> : facts && p && <>
      <div className="section-title overview-title"><div><h2>Grant facts</h2><p>{p.grantName} · {p.donor} · {monthLabel(p.reportingMonth)}</p></div></div>
      <div className="grant-layout">
        <div className="grant-main">
          <section className="grant-card" id="fact-scope"><h3>Coverage</h3><p>{p.coveredDistricts.join(" · ")}</p><p className="fact-source">Source [scope] · {p.source.file}, row {p.source.row}</p></section>
          <section className="grant-card" id="fact-outcomes"><div className="section-title"><div><h3>Program outcomes</h3><p>All grades and subjects across covered districts</p></div></div>
            <dl className="fact-grid">
              <div><dt>Schools conducting PBL</dt><dd>{number(facts.outcomes.participation.numerator)} / {number(facts.outcomes.totalSchools)}</dd><span>{percent(facts.outcomes.participation.rate)} participation</span></div>
              <div><dt>Schools with evidence</dt><dd>{number(facts.outcomes.evidence.numerator)} / {number(facts.outcomes.totalSchools)}</dd><span>{percent(facts.outcomes.evidence.rate)} evidence submission</span></div>
              <div><dt>PBL session attendance</dt><dd>{number(facts.outcomes.attendance.numerator)} / {number(facts.outcomes.attendance.denominator)}</dd><span>{percent(facts.outcomes.attendance.rate)} of subject slots</span></div>
              <div><dt>Enrollment</dt><dd>{number(facts.outcomes.enrollment)}</dd><span>Students in covered schools</span></div>
            </dl>
            <p className="fact-source">Source [outcomes] · {facts.schoolSources.join(", ")} · {p.reportingMonth}, covered districts. Performance cross-check {p.source.file}, row {p.source.row}.</p>
          </section>
          <section className="grant-card" id="fact-finance"><div className="section-title"><div><h3>Finance utilization</h3><p>Stored cumulative units for this month / approved units</p></div></div>
            <div className="finance-total"><strong>{number(facts.finance.utilization.numerator)} / {number(facts.finance.utilization.denominator)}</strong><span>synthetic units · {percent(facts.finance.utilization.rate)} utilized</span></div>
            <p className="reconciliation">{rateDifferences > 0 && `${rateDifferences} supplied line rates differ from the rates calculated from stored units. `}{differing.length > 0 && `Stored cumulative units total ${number(facts.finance.utilization.numerator)}; monthly entries through ${monthLabel(p.reportingMonth)} sum to ${number(facts.monthlyRollup)}. ${differing.length} budget line(s) differ.`}</p>
            <details className="finance-details"><summary>Inspect budget lines and source values</summary><div className="table-wrap"><table><thead><tr><th>Budget line</th><th>Approved</th><th>Monthly</th><th>Stored cumulative</th><th>Monthly rollup</th><th>Supplied rate</th><th>Units-based rate</th></tr></thead><tbody>{facts.lineDiscrepancies.map(({ line, monthlyTotal, rate }) => <tr key={line.budgetLine}><th scope="row">{line.budgetLine}<br /><span className="muted">Source row {line.source.row}</span></th><td>{number(line.approvedBudgetUnits)}</td><td>{number(line.monthlyUtilizedUnits)}</td><td>{number(line.cumulativeUtilizedUnits)}</td><td>{number(monthlyTotal)}</td><td>{percent(line.suppliedUtilizationRate)}</td><td>{percent(rate)}</td></tr>)}</tbody></table></div></details>
            <p className="fact-source">Source [finance] · {facts.financeLines[0]?.source.file}, rows {facts.financeLines.map((line) => line.source.row).join(", ")}. Monthly rollup uses this grant’s monthly entries through the selected month.</p>
          </section>
          <section className="grant-card" id="fact-status"><h3>Report status &amp; milestones</h3><div className="status-line"><div><span>Report status</span><strong>{p.reportStatus}</strong></div><div><span>Due date</span><strong>{p.reportDueDate}</strong></div></div><p>{p.milestoneSummary}</p><p className="fact-source">Source [status] · {p.source.file}, row {p.source.row}</p></section>
        </div>
        <aside className="grant-side">
          <section className="grant-card"><h3>Computed risk</h3>{facts.risk ? <><p className="risk-title"><span className={`band band-${facts.risk.band.replaceAll(" ", "-").toLowerCase()}`}>{facts.risk.band}</span></p><p>{facts.risk.label} is {percent(facts.risk.measure.rate)} ({number(facts.risk.measure.numerator)} / {number(facts.risk.measure.denominator)}). Threshold {thresholds[facts.risk.band]}.</p></> : <p>No data</p>}<p className="fact-source">Source risk label · {p.riskStatus}</p></section>
          <section className="grant-card evidence-list" id="evidence-index"><div className="section-title"><div><h3>Indexed evidence</h3><p>{facts.evidence.length} items · synthetic</p></div></div>
            <p className="evidence-note">Supporting material for this selection. It does not establish aggregate outcomes.</p>
            {facts.evidence.length ? facts.evidence.map((asset) => <article className="evidence-item" id={`evidence-${asset.recordId}`} key={asset.recordId}>
              <a href={asset.publicUrl} target="_blank" rel="noreferrer"><Image src={asset.publicUrl} alt={asset.title} width={280} height={175} unoptimized /></a>
              <div><h4><a href={asset.publicUrl} target="_blank" rel="noreferrer">{asset.title}</a></h4><p>{asset.recordId} · {asset.recordType.replaceAll("_", " ")} · {asset.district}</p><p>{asset.caption}</p><p>{asset.usageNote}</p><p className="fact-source">Source · {asset.source.file}, row {asset.source.row}</p></div>
            </article>) : <p className="empty">No indexed evidence for this grant and month.</p>}
          </section>
        </aside>
      </div>
      <Report key={`${p.grantId}/${p.reportingMonth}`} draft={createDraft(facts)} />
      <p className="methodology grant-method">Attendance counts sessions and can include the same student in both subjects. Participation, evidence, and attendance risks use the shared program thresholds. Finance uses cumulative units from the selected snapshot.</p>
    </>}
    <footer>Mantra4Change candidate project · Synthetic assessment data</footer>
  </div></main>;
}
