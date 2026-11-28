import type { GrantFacts } from "./facts.ts";

export type DraftSection = { heading: string; text: string; references: string[] };
export type Draft = { sections: DraftSection[]; references: { id: string; label: string; source: string }[] };

const number = (value: number) => value.toLocaleString("en-IN");
const percent = (value: number | null) => value === null ? "No data" : `${(value * 100).toFixed(2)}%`;

export function createDraft(facts: GrantFacts): Draft {
  const { performance: p, outcomes: o, finance, risk, evidence } = facts;
  const schoolSource = `${facts.schoolSources.join(", ")}; ${p.reportingMonth}, covered districts ${p.coveredDistricts.join(", ")}; performance cross-check ${p.source.file}, row ${p.source.row}`;
  const references = [
    { id: "scope", label: "Grant and reporting scope", source: `${p.source.file}, row ${p.source.row}` },
    { id: "outcomes", label: "School outcomes and attendance", source: schoolSource },
    { id: "finance", label: "Finance snapshot and utilization", source: facts.financeLines.map((line) => `${line.source.file}, row ${line.source.row}`).join("; ") },
    { id: "status", label: "Report status and milestones", source: `${p.source.file}, row ${p.source.row}` },
    ...(!evidence.length ? [{ id: "evidence-index", label: "Evidence index for selected grant and month", source: `docs/03_Grant_Reporting_Evidence/csv/03_Evidence_and_Media_Index.csv; grant ${p.grantId}, month ${p.reportingMonth}` }] : []),
    ...evidence.map((asset) => ({ id: asset.recordId, label: `${asset.title} (synthetic)`, source: `${asset.source.file}, row ${asset.source.row}; ${asset.relativePath}; ${asset.usageNote}` })),
  ];
  const sections: DraftSection[] = [
    { heading: "Scope", text: `${p.grantName} (${p.donor}) reports for ${p.reportingMonth}, covering ${p.coveredDistricts.join(", ")}.`, references: ["scope"] },
    { heading: "Program outcomes", text: `${number(o.participation.numerator)} of ${number(o.totalSchools)} schools reported conducting PBL (${percent(o.participation.rate)}); ${number(o.evidence.numerator)} of ${number(o.totalSchools)} schools submitted evidence (${percent(o.evidence.rate)}). PBL session attendance was ${number(o.attendance.numerator)} across ${number(o.attendance.denominator)} available subject slots (${percent(o.attendance.rate)}), with ${number(o.enrollment)} students enrolled in the covered schools.`, references: ["outcomes"] },
    { heading: "Finance", text: `Stored cumulative utilization was ${number(finance.utilization.numerator)} of ${number(finance.utilization.denominator)} approved synthetic units (${percent(finance.utilization.rate)}).`, references: ["finance"] },
    { heading: "Status and risk", text: `Report status: ${p.reportStatus}; due ${p.reportDueDate}. Milestones: ${p.milestoneSummary}. ${risk ? `Computed overall risk is ${risk.band}, driven by ${risk.label.toLowerCase()} at ${percent(risk.measure.rate)}. The source risk label is ${p.riskStatus}.` : "Computed risk is unavailable."}`, references: ["status", "outcomes"] },
    { heading: "Evidence", text: evidence.length ? `Supporting synthetic material: ${evidence.map((asset) => asset.title).join("; ")}. These items are supporting material and do not establish aggregate outcomes.` : "No indexed evidence is available for this grant and month.", references: evidence.length ? evidence.map((asset) => asset.recordId) : ["evidence-index"] },
  ];
  return { sections, references };
}

export function draftAsText(draft: Draft) {
  return [
    ...draft.sections.map((section) => `${section.heading}\n${section.text}${section.references.length ? ` ${section.references.map((id) => `[${id}]`).join(" ")}` : ""}`),
    `Sources\n${draft.references.map((reference) => `[${reference.id}] ${reference.label}: ${reference.source}`).join("\n")}`,
  ].join("\n\n");
}
