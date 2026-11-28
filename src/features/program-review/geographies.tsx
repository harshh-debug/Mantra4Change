import Link from "next/link";
import { number, percent } from "../../lib/format";
import { reviewHref } from "./navigation";
import type { reviewNavigation } from "./navigation";
import { thresholds } from "./review";
import type { Filters, Geography } from "./review";

type Navigation = ReturnType<typeof reviewNavigation>;
const pageSize = 6;

export function RiskBand({ band }: { band: string }) {
  return <span className={`band band-${band.replaceAll(" ", "-").toLowerCase()}`}>{band}</span>;
}

export function RiskBasis({ driver }: { driver: NonNullable<Geography["driver"]> }) {
  return <>
    <span className="risk-basis">{number(driver.measure.numerator)} / {number(driver.measure.denominator)} {driver.label === "Attendance" ? "subject slots" : "eligible schools"}</span>
    <span className="risk-basis">Threshold {thresholds[driver.band]}</span>
  </>;
}

export function GeographyComparison({ filters, navigation, scope, districts, blocks }: {
  filters: Filters; navigation: Navigation; scope: string; districts: Geography[]; blocks: Geography[];
}) {
  return <section className="geographies" aria-labelledby="comparison-heading">
    <div className="section-title">
      <div><h2 id="comparison-heading">Compare Geographies</h2><p>{scope}</p></div>
      <nav className="comparison-order" aria-label="Comparison order">
        <Link aria-current={navigation.order === "lowest" ? "true" : undefined}
          href={reviewHref(filters, { view: "compare" })}>Lowest rates first</Link>
        <Link aria-current={navigation.order === "highest" ? "true" : undefined}
          href={reviewHref(filters, { view: "compare", order: "highest" })}>Highest rates first</Link>
      </nav>
    </div>
    <p className="explanation">Each geography’s lowest available rate determines its risk band.</p>
    <div className="comparison-grid">
      <GeographyTable title="Districts" id="districts" rows={districts} filters={filters} navigation={navigation} pageKey="districtPage" />
      <GeographyTable title="Blocks" id="blocks" rows={blocks} filters={filters} navigation={navigation} pageKey="blockPage" />
    </div>
  </section>;
}

function GeographyTable({ title, id, rows, filters, navigation, pageKey }: {
  title: string; id: string; rows: Geography[]; filters: Filters; navigation: Navigation;
  pageKey: "districtPage" | "blockPage";
}) {
  const ranked = rows.filter((row) => row.driver);
  const missing = rows.length - ranked.length;
  if (navigation.order === "highest") ranked.sort((a, b) => b.driver!.measure.rate! - a.driver!.measure.rate!);
  const totalPages = Math.max(1, Math.ceil(ranked.length / pageSize));
  const page = Math.min(navigation[pageKey], totalPages);
  const start = (page - 1) * pageSize;
  const pageRows = ranked.slice(start, start + pageSize);
  const pageHref = (next: number) => `${reviewHref(filters, { ...navigation, [pageKey]: next })}#${id}`;

  return <section className="comparison" id={id} aria-labelledby={`${id}-title`}>
    <div className="section-title">
      <h3 id={`${id}-title`}>{title}</h3>
      <span className="muted">{ranked.length ? `${number(start + 1)}–${number(start + pageRows.length)} of ${number(ranked.length)} ranked` : "0 ranked"}</span>
    </div>
    {pageRows.length ? <div className="table-wrap"><table>
      <thead><tr><th scope="col">Geography</th><th className="comparison-wide" scope="col">Risk</th><th scope="col">Driving metric</th></tr></thead>
      <tbody>{pageRows.map((row) => {
        const driver = row.driver!;
        return <tr key={`${row.district}/${row.name}`}>
          <th scope="row">{row.name}
            <span className="risk-basis">{number(row.schools)} {row.schools === 1 ? "school" : "schools"}</span>
            <span className="comparison-narrow"><RiskBand band={driver.band} /></span>
          </th>
          <td className="comparison-wide"><RiskBand band={driver.band} /></td>
          <td><details className="metric-disclosure">
            <summary aria-label={`${row.name} · ${driver.label} ${percent(driver.measure.rate)} · calculation`}>{driver.label} · {percent(driver.measure.rate)}</summary>
            <RiskBasis driver={driver} />
          </details></td>
        </tr>;
      })}</tbody>
    </table></div> : <p className="empty">No comparable geographies for this selection.</p>}
    {missing > 0 && <p className="risk-basis">{number(missing)} without sufficient data to rank.</p>}
    {totalPages > 1 && <nav className="pagination" aria-label={`${title} pagination`}>
      {page > 1 && <Link href={pageHref(page - 1)} aria-label={`Previous page of ${title.toLowerCase()}`}>Previous</Link>}
      <span>Page {page} of {totalPages}</span>
      {page < totalPages && <Link href={pageHref(page + 1)} aria-label={`Next page of ${title.toLowerCase()}`}>Next</Link>}
    </nav>}
  </section>;
}
