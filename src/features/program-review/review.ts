import { classifyRisk, summarizeProgram } from "./metrics.ts";
import { grades, subjects } from "../../lib/data/types.ts";
import type { Grade, RiskBand, SchoolResponse, Seed, Subject } from "../../lib/data/types.ts";

export type Search = Record<string, string | string[] | undefined>;
export type Filters = { month: string; district?: string; block?: string; grade?: Grade; subject?: Subject };
type Measure = ReturnType<typeof summarizeProgram>["participation"];
type Indicator = { label: string; measure: Measure; band: RiskBand };
export type Geography = { name: string; district: string; schools: number; driver: Indicator | null };

export const thresholds: Record<RiskBand, string> = {
  "On Track": "≥ 75%",
  Behind: "60% to below 75%",
  "At Risk": "35% to below 60%",
  Critical: "below 35%",
};

export function parseFilters(search: Search, seed: Pick<Seed, "months" | "schools">) {
  const errors: string[] = [];
  function value(key: string) {
    const raw = search[key];
    if (Array.isArray(raw)) { errors.push(`Choose one ${key}.`); return ""; }
    return raw ?? "";
  }
  const month = value("month") || seed.months.at(-1) || "";
  const district = value("district");
  const block = value("block");
  const gradeValue = value("grade");
  const subjectValue = value("subject");
  if (!seed.months.includes(month)) errors.push("The selected month is unavailable.");
  if (district && !seed.schools.some((row) => row.district === district)) errors.push("The selected district is unavailable.");
  if (block && (!district || !seed.schools.some((row) => row.district === district && row.block === block))) {
    errors.push("Choose a block within the selected district.");
  }
  const grade = grades.find((item) => String(item) === gradeValue);
  const subject = subjects.find((item) => item === subjectValue);
  if (gradeValue && !grade) errors.push("The selected grade is unavailable.");
  if (subjectValue && !subject) errors.push("The selected subject is unavailable.");
  return { filters: { month, district: district || undefined, block: block || undefined, grade, subject } satisfies Filters, errors };
}

function priorMonth(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return "";
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return date.toISOString().slice(0, 7);
}

function scoped(schools: readonly SchoolResponse[], filters: Filters, month: string) {
  return schools.filter((row) => row.reportingMonth === month &&
    (!filters.district || row.district === filters.district) &&
    (!filters.block || row.block === filters.block));
}

function driver(result: ReturnType<typeof summarizeProgram>): Indicator | null {
  const metrics = [
    { label: "Participation", measure: result.participation },
    { label: "Evidence submission", measure: result.evidence },
    { label: "Attendance", measure: result.attendance },
  ];
  const available = metrics.filter((metric) => metric.measure.rate !== null)
    .sort((a, b) => a.measure.rate! - b.measure.rate!);
  const first = available[0];
  if (!first) return null;
  return { ...first, band: classifyRisk(first.measure.rate)! };
}

function geographies(rows: SchoolResponse[], filters: Filters, kind: "district" | "block") {
  const groups = new Map<string, SchoolResponse[]>();
  for (const row of rows) {
    const key = kind === "district" ? row.district : JSON.stringify([row.district, row.block]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()].map((group): Geography => {
    const result = summarizeProgram(group, filters);
    return { name: kind === "district" ? group[0].district : group[0].block, district: group[0].district,
      schools: result.totalSchools, driver: driver(result) };
  }).sort((a, b) => {
    if (!a.driver) return b.driver ? 1 : a.name.localeCompare(b.name);
    if (!b.driver) return -1;
    return a.driver.measure.rate! - b.driver.measure.rate! || b.schools - a.schools ||
      a.district.localeCompare(b.district) || a.name.localeCompare(b.name);
  });
}

export function buildReview(seed: Pick<Seed, "schools" | "months">, filters: Filters) {
  const currentRows = scoped(seed.schools, filters, filters.month);
  const previousMonth = priorMonth(filters.month);
  const current = summarizeProgram(currentRows, filters);
  const previous = seed.months.includes(previousMonth)
    ? summarizeProgram(scoped(seed.schools, filters, previousMonth), filters) : null;
  const change = (now: number | null, before: number | null | undefined) =>
    now === null || before == null ? null : (now - before) * 100;
  const changes = {
    participation: change(current.participation.rate, previous?.participation.rate),
    evidence: change(current.evidence.rate, previous?.evidence.rate),
    attendance: change(current.attendance.rate, previous?.attendance.rate),
  };
  const districts = geographies(currentRows, filters, "district");
  const blocks = geographies(currentRows, filters, "block");
  const breakdowns = [
    ...(!filters.grade ? grades.map((grade) => ({ name: `Grade ${grade}`, result: summarizeProgram(currentRows, { ...filters, grade }) })) : []),
    ...(!filters.subject ? subjects.map((subject) => ({ name: subject, result: summarizeProgram(currentRows, { ...filters, subject }) })) : []),
  ].map((item) => ({ name: item.name, driver: driver(item.result) }))
    .filter((item) => item.driver && item.driver.band !== "On Track")
    .sort((a, b) => a.driver!.measure.rate! - b.driver!.measure.rate! || a.name.localeCompare(b.name));
  const trend = seed.months.filter((month) => month < filters.month).map((month) => ({
    month,
    metrics: month === previousMonth && previous
      ? previous
      : summarizeProgram(scoped(seed.schools, filters, month), filters),
  }));
  return { current, previous, previousMonth, changes, districts, blocks, breakdowns, trend };
}
