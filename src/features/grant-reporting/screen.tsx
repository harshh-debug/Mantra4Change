import Link from "next/link";
import { Header } from "../../components/header";
import type { Seed } from "../../lib/data/types";
import { dateLabel, monthLabel, number, percent } from "../../lib/format";
import { assembleGrantFacts, parseGrantSelection } from "./facts";
import type { GrantSearch } from "./facts";
import { createDraft, financeNotes } from "./draft";
import { EvidenceGallery } from "./evidence";
import { Report } from "./report";
import type { GrantFacts } from "./facts";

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
        months={seed.months.map((month) => ({ value: month, label: monthLabel(month) }))} draft={draft}
        overview={facts && <GrantOverview facts={facts} />}
        sourcePanels={facts ? {
          finance: <BudgetDetails facts={facts} />,
          status: <MilestoneDetails facts={facts} />,
        } : undefined} />
      {selection.errors.length > 0 && <div className="error" role="alert">
        <strong>Check your selection</strong><ul>{selection.errors.map((error) => <li key={error}>{error}</li>)}</ul><Link href="/grants">Reset selection</Link>
      </div>}
      {facts && <div className="grant-facts"><EvidenceGallery evidence={facts.evidence} /></div>}
      <footer>Mantra4Change candidate project · Synthetic assessment data</footer>
    </div>
  </main>;
}

function GrantOverview({ facts }: { facts: GrantFacts }) {
  const { performance, outcomes, finance, risk } = facts;
  const notes = financeNotes(facts);

  return <section className="grant-card grant-overview" aria-labelledby="grant-overview-title">
    <h2 id="grant-overview-title">Grant at a glance</h2>
    <p className="section-note">{performance.coveredDistricts.join(", ")}{risk && ` · ${risk.band} · ${risk.label}`}</p>
    <dl className="fact-grid">
      <div><dt>Participation</dt><dd>{number(outcomes.participation.numerator)} / {number(outcomes.totalSchools)}</dd><dd className="fact-note">Schools conducting PBL</dd></div>
      <div><dt>Evidence submission</dt><dd>{number(outcomes.evidence.numerator)} / {number(outcomes.totalSchools)}</dd><dd className="fact-note">Schools with evidence</dd></div>
      <div><dt>Session attendance</dt><dd>{percent(outcomes.attendance.rate)}</dd><dd className="fact-note">{number(outcomes.attendance.numerator)} / {number(outcomes.attendance.denominator)} subject slots</dd></div>
      <div><dt>Finance utilization</dt><dd>{percent(finance.utilization.rate)}</dd><dd className="fact-note">{number(finance.utilization.numerator)} / {number(finance.utilization.denominator)} approved synthetic units</dd></div>
    </dl>
    {notes.length > 0 && <div className="reconciliation">{notes.map((note) => <p key={note}>{note}</p>)}</div>}
  </section>;
}

function BudgetDetails({ facts }: { facts: GrantFacts }) {
  const columns = ["Budget line", "Approved", "Monthly", "Stored cumulative", "Monthly rollup", "Supplied rate", "Units-based rate"];
  return <details className="finance-details">
    <summary>Budget lines and reconciliation</summary>
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Budget line reconciliation">
      <table>
        <thead><tr>{columns.map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{facts.lineDiscrepancies.map(({ line, monthlyTotal, rate }) => <tr key={line.budgetLine}>
          <th scope="row">{line.budgetLine}<br /><span className="muted">Source row {line.source.row}</span></th>
          <td>{number(line.approvedBudgetUnits)}</td><td>{number(line.monthlyUtilizedUnits)}</td><td>{number(line.cumulativeUtilizedUnits)}</td>
          <td>{number(monthlyTotal)}</td><td>{percent(line.suppliedUtilizationRate)}</td><td>{percent(rate)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </details>;
}

function MilestoneDetails({ facts }: { facts: GrantFacts }) {
  const { performance } = facts;
  return <details>
    <summary>Report status and full milestones</summary>
    <div className="milestone-details">
      <p>{performance.reportStatus} · Due {dateLabel(performance.reportDueDate)} · Source risk label {performance.riskStatus}</p>
      <ul className="milestones">{performance.milestoneSummary.split(" | ").map((milestone) =>
        <li key={milestone}>{milestone}</li>)}</ul>
    </div>
  </details>;
}
