import { dateLabel, monthLabel, number, percent } from "../../lib/format.ts";
import type { GrantFacts } from "./facts.ts";

type DraftSection = { heading: string; paragraphs: string[]; references: string[] };
export type Reference = {
  id: string;
  number: number;
  label: string;
  detail: string;
  target: string;
  image?: string;
};
export type Draft = { title: string; scope: string; sections: DraftSection[]; references: Reference[] };

const publicDemo = "https://mantra4change-pbl-mu.vercel.app";

export function citation(reference: Reference) {
  return `[${reference.number}]`;
}

export function citationText(reference: Reference) {
  return `${citation(reference)} ${reference.label} · ${reference.detail}`;
}

export function financeNotes(facts: GrantFacts) {
  const rollupDifferences = facts.lineDiscrepancies.filter((item) => item.cumulativeDiffers).length;
  const rateDifferences = facts.lineDiscrepancies.filter((item) => item.rateDiffers).length;
  const notes = [];
  if (rollupDifferences) {
    notes.push(`The stored snapshot totals ${number(facts.finance.utilization.numerator)} units. Monthly entries through ${monthLabel(facts.performance.reportingMonth)} sum to ${number(facts.monthlyRollup)} units. ${rollupDifferences === 1 ? "One budget line differs" : `${rollupDifferences} budget lines differ`}.`);
  }
  if (rateDifferences) {
    notes.push(`${rateDifferences === 1 ? "One supplied line rate differs" : `${rateDifferences} supplied line rates differ`} from the rates calculated from stored units.`);
  }
  return notes;
}

export function createDraft(facts: GrantFacts): Draft {
  const { performance, outcomes, finance, risk, evidence } = facts;
  const month = monthLabel(performance.reportingMonth);
  const references: Omit<Reference, "number">[] = [
    { id: "outcomes", label: "School PBL responses", detail: `${month} · ${number(outcomes.totalSchools)} schools in the covered districts`, target: "fact-outcomes" },
    { id: "finance", label: "Grant finance snapshot", detail: `${month} · ${facts.financeLines.length} budget lines`, target: "fact-finance" },
    { id: "status", label: "Grant performance and milestones", detail: `${month} · row ${performance.source.row}`, target: "fact-status" },
    ...evidence.map((asset) => ({
      id: asset.recordId, label: asset.title,
      detail: `${month} · Synthetic · ${asset.recordId}`,
      target: `evidence-${asset.recordId}`, image: asset.publicUrl,
    })),
  ];
  if (!evidence.length) {
    references.push({ id: "evidence-index", label: "Evidence and media index", detail: `${month} · no matching records`, target: "evidence-index" });
  }
  const utilization = finance.utilization;
  const riskText = risk
    ? `Computed overall risk is ${risk.band}, driven by ${risk.label.toLowerCase()} (${percent(risk.measure.rate)}).`
    : "Computed overall risk is unavailable.";
  return {
    title: `${performance.grantName} · ${month}`,
    scope: `${performance.donor} · ${performance.coveredDistricts.join(", ")}`,
    sections: [
      { heading: "Program outcomes", paragraphs: [
        `${number(outcomes.participation.numerator)} of ${number(outcomes.totalSchools)} schools conducted PBL (${percent(outcomes.participation.rate)}). ${number(outcomes.evidence.numerator)} of ${number(outcomes.totalSchools)} submitted school-level evidence (${percent(outcomes.evidence.rate)}).`,
        `PBL session attendance was ${number(outcomes.attendance.numerator)} of ${number(outcomes.attendance.denominator)} subject slots (${percent(outcomes.attendance.rate)}), across ${number(outcomes.enrollment)} enrolled students.`,
      ], references: ["outcomes"] },
      { heading: "Finance", paragraphs: [
        `Stored cumulative utilization was ${number(utilization.numerator)} of ${number(utilization.denominator)} approved synthetic units (${percent(utilization.rate)}).`,
        ...financeNotes(facts),
      ], references: ["finance"] },
      { heading: "Milestones and risk", paragraphs: [
        `Report status: ${performance.reportStatus}. Due ${dateLabel(performance.reportDueDate)}.`,
        ...performance.milestoneSummary.split(" | "),
        riskText,
        `Source risk label: ${performance.riskStatus}.`,
      ], references: ["status", "outcomes"] },
      { heading: "Supporting evidence", paragraphs: [
        evidence.length
          ? `${evidence.length === 1 ? "One synthetic item is" : `${evidence.length} synthetic items are`} indexed for this period. These items illustrate PBL activities or reporting material. The outcome figures come from school responses.`
          : "No indexed evidence is available for this grant and month.",
      ], references: evidence.length ? evidence.map((asset) => asset.recordId) : ["evidence-index"] },
    ],
    references: references.map((reference, index) => ({ ...reference, number: index + 1 })),
  };
}

export function draftAsText(draft: Draft) {
  return [
    `${draft.title}\n${draft.scope}\nSynthetic assessment data`,
    ...draft.sections.map((section) => {
      const markers = section.references.map((id) => citation(draft.references.find((reference) => reference.id === id)!));
      return `${section.heading}\n${section.paragraphs.join("\n")} ${markers.join(" ")}`;
    }),
    `References\n${draft.references.map((reference) =>
      `${citationText(reference)}${reference.image ? `\n${new URL(reference.image, publicDemo)}` : ""}`).join("\n")}`,
  ].join("\n\n");
}
