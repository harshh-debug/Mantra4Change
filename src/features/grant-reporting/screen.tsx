import Link from "next/link";
import { Header } from "../../components/header";
import type { Seed } from "../../lib/data/types";
import { dateLabel, monthLabel, number, percent } from "../../lib/format";
import { thresholds } from "../program-review/review";
import { assembleGrantFacts, parseGrantSelection } from "./facts";
import type { GrantSearch } from "./facts";
import { createDraft, financeNotes } from "./draft";
import { EvidenceGallery } from "./evidence";
import { Report } from "./report";
import { SourceDetails } from "./source-details";

export function GrantScreen({ seed, search }: { seed: Seed; search: GrantSearch }) {
  const selection = parseGrantSelection(seed, search);
  const grants = [...new Map(seed.grantPerformance.map((row) => [row.grantId, row])).values()]
    .sort((a, b) => a.grantName.localeCompare(b.grantName));
  const facts = selection.performance ? assembleGrantFacts(seed, selection.performance) : null;
  const draft = facts ? createDraft(facts) : undefined;

  return <main>
    <Header current="grants" />
    <div className="shell">
      <div className="page-heading">
        <div><h1>Grant Reporting</h1><p>Review grant outcomes, finance, and supporting evidence.</p></div>
      </div>
      <Report key={`${selection.grantId}/${selection.month}`} grantId={selection.grantId} month={selection.month}
        grants={grants.map(({ grantId, grantName, donor }) => ({ grantId, grantName, donor }))}
        months={seed.months.map((month) => ({ value: month, label: monthLabel(month) }))} draft={draft} />
      {selection.errors.length > 0 && <div className="error" role="alert">
        <strong>Check your selection</strong><ul>{selection.errors.map((error) => <li key={error}>{error}</li>)}</ul><Link href="/grants">Reset selection</Link>
      </div>}
      {facts && <GrantFactsPanel facts={facts} />}
      <footer>Mantra4Change candidate project · Synthetic assessment data</footer>
    </div>
  </main>;
}

function GrantFactsPanel({ facts }: { facts: ReturnType<typeof assembleGrantFacts> }) {
  const { performance, outcomes, finance, risk, evidence } = facts;
  const notes = financeNotes(facts);

  return <div className="grant-facts">
    <section className="grant-card" id="fact-outcomes" aria-labelledby="outcomes-title">
      <h2 id="outcomes-title">Program outcomes</h2>
      <p className="section-note">All grades and subjects · {performance.coveredDistricts.join(", ")}</p>
      <dl className="fact-grid">
        <div><dt>Schools conducting PBL</dt><dd>{number(outcomes.participation.numerator)} / {number(outcomes.totalSchools)}</dd><dd className="fact-note">{percent(outcomes.participation.rate)} participation</dd></div>
        <div><dt>Schools with evidence</dt><dd>{number(outcomes.evidence.numerator)} / {number(outcomes.totalSchools)}</dd><dd className="fact-note">{percent(outcomes.evidence.rate)} evidence submission</dd></div>
        <div><dt>PBL session attendance</dt><dd>{percent(outcomes.attendance.rate)}</dd><dd className="fact-note">{number(outcomes.attendance.numerator)} / {number(outcomes.attendance.denominator)} subject slots</dd></div>
        <div><dt>Enrollment</dt><dd>{number(outcomes.enrollment)}</dd><dd className="fact-note">Students in covered schools</dd></div>
      </dl>
    </section>
    <EvidenceGallery evidence={evidence} />
    <div className="grant-detail-grid">
      <section className="grant-card" id="fact-finance" aria-labelledby="finance-title">
        <h2 id="finance-title">Finance utilization</h2>
        <div className="finance-total"><strong>{percent(finance.utilization.rate)}</strong><span>{number(finance.utilization.numerator)} / {number(finance.utilization.denominator)} approved synthetic units</span></div>
        <p>Utilization uses stored cumulative units for the selected month.</p>
        {notes.length > 0 && <div className="reconciliation">{notes.map((note) => <p key={note}>{note}</p>)}</div>}
        <details className="finance-details">
          <summary>Budget lines and reconciliation</summary>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Budget line reconciliation">
            <table>
              <thead><tr>{["Budget line", "Approved", "Monthly", "Stored cumulative", "Monthly rollup", "Supplied rate", "Units-based rate"].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
              <tbody>{facts.lineDiscrepancies.map(({ line, monthlyTotal, rate }) => <tr key={line.budgetLine}>
                <th scope="row">{line.budgetLine}<br /><span className="muted">Source row {line.source.row}</span></th>
                <td>{number(line.approvedBudgetUnits)}</td><td>{number(line.monthlyUtilizedUnits)}</td><td>{number(line.cumulativeUtilizedUnits)}</td>
                <td>{number(monthlyTotal)}</td><td>{percent(line.suppliedUtilizationRate)}</td><td>{percent(rate)}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </details>
      </section>
      <section className="grant-card" id="fact-status" aria-labelledby="status-title">
        <h2 id="status-title">Milestones and risk</h2>
        <dl className="status-line">
          <div><dt>Report status</dt><dd>{performance.reportStatus}</dd></div>
          <div><dt>Due date</dt><dd>{dateLabel(performance.reportDueDate)}</dd></div>
        </dl>
        <ul className="milestones">{performance.milestoneSummary.split(" | ").map((milestone) => <li key={milestone}>{milestone}</li>)}</ul>
        <div className="grant-risk">
          <h3>Computed risk</h3>
          {risk ? <>
            <span className={`band band-${risk.band.replaceAll(" ", "-").toLowerCase()}`}>{risk.band}</span>
            <p>{risk.label} is {percent(risk.measure.rate)} ({number(risk.measure.numerator)} / {number(risk.measure.denominator)}). Threshold {thresholds[risk.band]}.</p>
          </> : <p>No data</p>}
          <p className="muted">Source risk label · {performance.riskStatus}</p>
        </div>
      </section>
    </div>
    <SourceDetails facts={facts} />
  </div>;
}
