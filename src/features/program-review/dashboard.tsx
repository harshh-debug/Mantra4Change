import Link from "next/link";
import { Header } from "../../components/header";
import { FilterForm } from "./filters";
import { buildReview, parseFilters, thresholds } from "./review";
import type { Geography, Search } from "./review";
import type { Seed } from "../../lib/data/types";

const number = (value: number) => value.toLocaleString("en-IN");
const percent = (rate: number | null) => rate === null ? "No data" : `${(rate * 100).toFixed(2)}%`;
const delta = (value: number | null) => value === null ? "Prior month unavailable" :
  `${value > 0 ? "+" : ""}${value.toFixed(2)} percentage points vs prior month`;
const monthLabel = (month: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ?
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en", { month: "long", year: "numeric", timeZone: "UTC" }) : month;

function GeographyTable({ title, rows }: { title: string; rows: Geography[] }) {
  const ranked = rows.filter((row) => row.driver);
  const missing = rows.filter((row) => !row.driver);
  return <section className="comparison">
    <div className="section-title"><div><h3>{title}</h3><p>Ordered by the lowest available indicator. Lower rates appear first.</p></div><span>{number(rows.length)} in scope</span></div>
    {ranked.length ? <div className="table-wrap"><table>
      <thead><tr><th scope="col">Geography</th><th scope="col">Schools</th><th scope="col">Overall band</th><th scope="col">Lowest indicator and threshold</th></tr></thead>
      <tbody>{ranked.map((row) => <tr key={`${row.district}/${row.name}`}>
        <th scope="row">{row.name}</th><td>{number(row.schools)}</td>
        <td><span className={`band band-${row.driver!.band.replaceAll(" ", "-").toLowerCase()}`}>{row.driver!.band}</span></td>
        <td>{row.driver!.label} · {percent(row.driver!.measure.rate)} <span className="muted">({number(row.driver!.measure.numerator)} / {number(row.driver!.measure.denominator)})</span><br /><span className="muted">Threshold {thresholds[row.driver!.band]}</span></td>
      </tr>)}</tbody>
    </table></div> : <p className="empty">No comparable geographies for this selection.</p>}
    {missing.length > 0 && <p className="empty">No data for {missing.map((row) => row.name).join(", ")}.</p>}
  </section>;
}

export function Dashboard({ seed, search }: { seed: Seed; search: Search }) {
  const { filters, errors } = parseFilters(search, seed);
  const districts = [...new Set(seed.schools.map((row) => row.district))].sort();
  const blocks = [...new Map(seed.schools.map((row) => [JSON.stringify([row.district, row.block]), { district: row.district, block: row.block }])).values()]
    .sort((a, b) => a.block.localeCompare(b.block));
  const review = errors.length ? null : buildReview(seed, filters);
  const scope = [filters.district ?? "All districts", filters.block, filters.grade ? `Grade ${filters.grade}` : "All grades", filters.subject ?? "All subjects"].filter(Boolean).join(" · ");
  const priority = review?.blocks.find((row) => row.driver && row.driver.band !== "On Track") ??
    review?.districts.find((row) => row.driver && row.driver.band !== "On Track");
  const best = review?.districts.filter((row) => row.driver).at(-1);
  const followup = review?.breakdowns[0];

  return <main>
    <Header current="review" />
    <div className="shell">
      <div className="page-heading"><div><h1>Program Review</h1><p>Track implementation, compare geographies, and prepare for the monthly review.</p></div><span className="period">{monthLabel(filters.month)}</span></div>
      <section className="filter-panel" aria-labelledby="filters-heading"><div className="section-title"><div><h2 id="filters-heading">Review scope</h2><p>Filters apply to metrics, comparisons, and the prior month.</p></div></div>
        <FilterForm key={JSON.stringify(filters)} filters={filters} months={seed.months} districts={districts} blocks={blocks} />
      </section>
      {errors.length > 0 ? <div className="error" role="alert"><strong>Check your selection</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul><Link href="/">Reset filters</Link></div> : review && <>
        <div className="section-title overview-title"><div><h2>Implementation overview</h2><p>{monthLabel(filters.month)} · {scope}</p></div><a href="#methodology">How metrics are calculated</a></div>
        <section className="metrics" aria-label="Implementation overview">
          <article><h3>Eligible schools</h3><strong>{number(review.current.totalSchools)}</strong><p>Schools in the selected cohort</p></article>
          <article><h3>Participating schools</h3><strong>{number(review.current.participation.numerator)}</strong><p>{percent(review.current.participation.rate)} of eligible schools</p></article>
          <article><h3>Participation rate</h3><strong>{percent(review.current.participation.rate)}</strong><p>{delta(review.changes.participation)}</p></article>
          <article><h3>Evidence submission</h3><strong>{percent(review.current.evidence.rate)}</strong><p>{number(review.current.evidence.numerator)} of {number(review.current.evidence.denominator)} schools</p><p className="change">{delta(review.changes.evidence)}</p></article>
          <article><h3>Enrollment</h3><strong>{number(review.current.enrollment)}</strong><p>Students in selected grades</p></article>
          <article><h3>PBL session attendance</h3><strong>{number(review.current.attendance.numerator)}</strong><p>Across selected grade and subject sessions</p></article>
          <article><h3>Attendance rate</h3><strong>{percent(review.current.attendance.rate)}</strong><p>{number(review.current.attendance.numerator)} / {number(review.current.attendance.denominator)} available subject slots</p></article>
        </section>
        <section className="summary" aria-labelledby="summary-title"><div className="summary-heading"><div><h2 id="summary-title">Monthly review summary</h2><p>Discussion notes for {monthLabel(filters.month)} · {scope}</p></div><span>Based on selected data</span></div>
          {review.current.totalSchools === 0 ? <p>No eligible schools in this selection. Adjust the filters to prepare a review.</p> : <div className="summary-grid">
            <div><h3>Achievements</h3><p>{number(review.current.participation.numerator)} schools reported participation. {number(review.current.evidence.numerator)} participating schools submitted school-level evidence.</p>{best && <p>Highest district by its lowest indicator: {best.name}, {percent(best.driver!.measure.rate)} {best.driver!.label.toLowerCase()}.</p>}</div>
            <div><h3>Changes</h3><p>Participation {delta(review.changes.participation).toLowerCase()}. Evidence submission {delta(review.changes.evidence).toLowerCase()}.</p></div>
            <div><h3>Risks &amp; priorities</h3>{priority ? <p>{priority.name} is {priority.driver!.band} on {priority.driver!.label.toLowerCase()} at {percent(priority.driver!.measure.rate)} ({number(priority.driver!.measure.numerator)} / {number(priority.driver!.measure.denominator)}). Threshold {thresholds[priority.driver!.band]}.</p> : <p>No available geography is below the On Track band.</p>}{followup && <p>{followup.name} also merits review: {followup.driver!.label.toLowerCase()} is {percent(followup.driver!.measure.rate)} ({followup.driver!.band}).</p>}</div>
            <div><h3>Discussion prompts</h3><p>{priority ? `What support would help ${priority.name} improve ${priority.driver!.label.toLowerCase()}?` : "Which practices can be sustained across the selected schools?"}</p><p>What explains the change in school-level evidence and reported session attendance?</p></div>
          </div>}
        </section>
        <section className="geographies"><div className="section-title"><div><h2>Geographic performance</h2><p>Comparison scope · {scope} · {monthLabel(filters.month)}</p></div></div>
          <p className="explanation">Each overall band reflects the worst available participation, evidence submission, or attendance rate. Ties use the lowest rate, then school count and name. Attendance uses student subject slots as its denominator.</p>
          <GeographyTable title="Districts" rows={review.districts} />
          <details><summary>View block comparison <span>{number(review.blocks.length)} blocks</span></summary><GeographyTable title="Blocks" rows={review.blocks} /></details>
        </section>
        <section id="methodology" className="methodology"><h2>About these measures</h2><p>Participation and evidence use eligible schools as the denominator. Evidence is a school-level response associated with the selected cohort. Grade and subject participation use separate survey answers and do not establish a specific class-subject session.</p><p>Session attendance uses the numeric fields and can count a student in both subjects. The source includes attendance outside reported grade and subject tags. Rates are calculated from totals and rounded for display.</p><p>Risk thresholds · On Track ≥ 75% · Behind 60% to below 75% · At Risk 35% to below 60% · Critical below 35%.</p></section>
      </>}
      <footer>Mantra4Change candidate project · Synthetic assessment data</footer>
    </div>
  </main>;
}
