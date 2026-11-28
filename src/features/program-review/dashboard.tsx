import Link from "next/link";
import { Header } from "../../components/header";
import type { Seed } from "../../lib/data/types";
import { monthLabel, number, percent } from "../../lib/format";
import { FilterForm } from "./filters";
import { GeographyComparison, RiskBand, RiskBasis } from "./geographies";
import { reviewHref, reviewNavigation } from "./navigation";
import { buildReview, parseFilters, thresholds } from "./review";
import type { Filters, Search } from "./review";

type Review = ReturnType<typeof buildReview>;

const delta = (value: number | null) =>
  value === null ? "Unavailable" : `${value > 0 ? "+" : ""}${value.toFixed(2)} percentage points`;

const direction = (change: number) => change > 0 ? "rose" : change < 0 ? "fell" : "held steady";

function takeaway(review: Review) {
  const { participation, evidence } = review.changes;
  if (participation !== null && evidence !== null) {
    return `Compared with ${monthLabel(review.previousMonth)}, participation ${direction(participation)} and evidence submission ${direction(evidence)}.`;
  }
  const lowest = Object.entries({
    Participation: review.current.participation.rate,
    "Evidence submission": review.current.evidence.rate,
    Attendance: review.current.attendance.rate,
  }).filter((entry) => entry[1] !== null).sort((a, b) => a[1]! - b[1]!)[0];
  return lowest ? `${lowest[0]} is the lowest available indicator for this selection.` : "No rates are available for this selection.";
}

export function Dashboard({ seed, search }: { seed: Seed; search: Search }) {
  const { filters, errors } = parseFilters(search, seed);
  const navigation = reviewNavigation(search);
  const districts = [...new Set(seed.schools.map((row) => row.district))].sort();
  const blocks = [...new Map(seed.schools.map((row) => [
    JSON.stringify([row.district, row.block]), { district: row.district, block: row.block },
  ])).values()].sort((a, b) => a.block.localeCompare(b.block));
  const review = errors.length ? null : buildReview(seed, filters);
  const scope = [monthLabel(filters.month), filters.district ?? "All districts", filters.block,
    filters.grade ? `Grade ${filters.grade}` : "All grades", filters.subject ?? "All subjects"].filter(Boolean).join(" · ");

  return <main>
    <Header current="review" />
    <div className="shell">
      <div className="page-heading"><h1>Program Review</h1></div>
      <nav aria-label="Program Review views" className="review-nav">
        <Link href={reviewHref(filters)} aria-current={navigation.view === "overview" ? "page" : undefined}>Overview</Link>
        <Link href={reviewHref(filters, { view: "compare" })} aria-current={navigation.view === "compare" ? "page" : undefined}>Compare Geographies</Link>
      </nav>
      <section className="filter-panel" aria-labelledby="filters-heading">
        <h2 id="filters-heading">Review scope</h2>
        <FilterForm key={JSON.stringify(filters)} filters={filters} view={navigation.view} order={navigation.order}
          months={seed.months} districts={districts} blocks={blocks} />
      </section>
      {review ? navigation.view === "compare" ?
        <GeographyComparison filters={filters} navigation={navigation} scope={scope} districts={review.districts} blocks={review.blocks} /> :
        <Overview filters={filters} review={review} scope={scope} />
        : <div className="error" role="alert">
          <strong>Check your selection</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
          <Link href={navigation.view === "compare" ? "/?view=compare" : "/"}>Reset filters</Link>
        </div>}
      <footer>Mantra4Change candidate project · Synthetic assessment data</footer>
    </div>
  </main>;
}

function Overview({ filters, review, scope }: { filters: Filters; review: Review; scope: string }) {
  const { current } = review;
  const priorities = (filters.district ? review.blocks : review.districts)
    .filter((row) => row.driver && row.driver.band !== "On Track").slice(0, 3);
  const priority = priorities[0];
  const strongest = review.districts.filter((row) => row.driver).at(-1);
  const followup = review.breakdowns[0];

  return <>
    <div className="section-title overview-title"><div><h2>Implementation overview</h2><p>{scope}</p></div></div>
    <section className="metrics" aria-label="Current rates">
      <article><h3>Participation</h3><strong>{percent(current.participation.rate)}</strong></article>
      <article><h3>Evidence submission</h3><strong>{percent(current.evidence.rate)}</strong></article>
      <article><h3>Attendance</h3><strong>{percent(current.attendance.rate)}</strong></article>
    </section>
    <p className="takeaway">{takeaway(review)}</p>
    <details className="overview-disclosure">
      <summary>Metric details</summary>
      <div className="disclosure-body">
        <dl className="metric-counts">
          <div><dt>Eligible schools</dt><dd>{number(current.totalSchools)}</dd></div>
          <div><dt>Participating schools</dt><dd>{number(current.participation.numerator)} / {number(current.participation.denominator)} eligible schools</dd></div>
          <div><dt>Schools with evidence</dt><dd>{number(current.evidence.numerator)} / {number(current.evidence.denominator)} eligible schools</dd></div>
          <div><dt>Enrollment</dt><dd>{number(current.enrollment)} students</dd></div>
          <div><dt>PBL session attendance</dt><dd>{number(current.attendance.numerator)} / {number(current.attendance.denominator)} subject slots</dd></div>
        </dl>
        <p>Participation uses school-level grade and subject survey tags. Evidence is school-level. Session attendance uses numeric fields and can count a student in both subjects. Some attendance falls outside reported tags.</p>
        <p>Risk thresholds · {Object.entries(thresholds).map(([band, threshold]) => `${band} ${threshold}`).join(" · ")}.</p>
      </div>
    </details>
    <section className="followups" aria-labelledby="followup-heading">
      <div className="section-title">
        <div><h2 id="followup-heading">Priority follow-ups</h2><p>Lowest indicators across {filters.block ? "the selected block" : filters.district ? "blocks in the selected district" : "districts"}.</p></div>
        <Link href={reviewHref(filters, { view: "compare" })}>Compare geographies</Link>
      </div>
      {priorities.length ? <ul className="followup-list">{priorities.map((row) => <li key={`${row.district}/${row.name}`}>
        <h3>{row.name}</h3>
        <div><strong>{row.driver!.label} · {percent(row.driver!.measure.rate)}</strong><RiskBasis driver={row.driver!} /></div>
        <RiskBand band={row.driver!.band} />
      </li>)}</ul> : <p className="empty">{current.totalSchools ? "No available geography is below On Track." : "No eligible schools in this selection."}</p>}
    </section>
    <Trend review={review} />
    <details className="overview-disclosure summary">
      <summary>Monthly review summary</summary>
      <div className="disclosure-body">
        {!current.totalSchools ? <p>No eligible schools in this selection.</p> : <div className="summary-grid">
          <div><h3>Achievements</h3><p>{number(current.participation.numerator)} schools participated and {number(current.evidence.numerator)} submitted school-level evidence.</p>{strongest && review.districts.length > 1 && <p>{strongest.name} ranked highest by its lowest indicator.</p>}</div>
          <div><h3>Changes</h3><p>{takeaway(review)}</p></div>
          <div><h3>Risks and priorities</h3>{priority ? <p>Review {priority.name} first. Its {priority.driver!.label.toLowerCase()} is {priority.driver!.band}.</p> : <p>No available geography is below On Track.</p>}{followup && <p>Review {followup.name} as well. Its {followup.driver!.label.toLowerCase()} is {percent(followup.driver!.measure.rate)}.</p>}</div>
          <div><h3>Discussion prompts</h3><p>{priority ? `What support would help ${priority.name} improve ${priority.driver!.label.toLowerCase()}?` : "Which practices can be sustained across the selected schools?"}</p><p>What explains the movement in school-level evidence and session attendance?</p></div>
        </div>}
      </div>
    </details>
  </>;
}


const trendMetrics = [
  { key: "participation", label: "Participation" },
  { key: "evidence", label: "Evidence submission" },
  { key: "attendance", label: "Attendance" },
] as const;
const shortMonth = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

function Trend({ review }: { review: Review }) {
  const months = review.trend.slice(-2);
  return <section className="trend-panel" aria-labelledby="trend-title">
    <h2 id="trend-title">Recent trend</h2>
    {!months.length ? <p className="empty">No earlier reporting month is available.</p> : <>
      <p className="section-note">Earlier rates under the same filters.{review.previous && ` Change is compared with ${monthLabel(review.previousMonth)}.`}</p>
      <table className="trend-table">
        <thead><tr><th scope="col">Metric</th>
          {months.map(({ month }) => <th scope="col" key={month}>{shortMonth.format(new Date(`${month}-01T00:00:00Z`))}</th>)}
          {review.previous && <th scope="col" className="trend-change">Change</th>}
        </tr></thead>
        <tbody>{trendMetrics.map(({ key, label }) => <tr key={key}>
          <th scope="row">{label}</th>
          {months.map(({ month, metrics }) => <td key={month}>{percent(metrics[key].rate)}</td>)}
          {review.previous && <td className="trend-change">{delta(review.changes[key])}</td>}
        </tr>)}</tbody>
      </table>
    </>}
  </section>;
}
