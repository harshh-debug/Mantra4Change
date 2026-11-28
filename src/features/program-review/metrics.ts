import { grades, subjects } from "../../lib/data/types.ts";
import type { Grade, RiskBand, SchoolResponse, Subject } from "../../lib/data/types.ts";

export function measure(numerator: number, denominator: number) {
  return { numerator, denominator, rate: denominator === 0 ? null : numerator / denominator };
}

export function classifyRisk(rate: number | null): RiskBand | null {
  if (rate === null) return null;
  if (rate >= 0.75) return "On Track";
  if (rate >= 0.60) return "Behind";
  if (rate >= 0.35) return "At Risk";
  return "Critical";
}

// Callers scope responses to one reporting month and the desired geography.
export function summarizeProgram(
  responses: readonly SchoolResponse[],
  { grade, subject }: { grade?: Grade; subject?: Subject } = {},
) {
  const selectedGrades = grade === undefined ? grades : [grade];
  const selectedSubjects = subject === undefined ? subjects : [subject];
  let schools = 0;
  let participating = 0;
  let withEvidence = 0;
  let enrollment = 0;
  let attendance = 0;

  for (const response of responses) {
    if (grade !== undefined && response.enrollmentByGrade[grade] === 0) continue;
    schools += 1;
    if (
      response.conducted &&
      (grade === undefined || response.reportedGrades.includes(grade)) &&
      (subject === undefined || response.reportedSubjects.includes(subject))
    ) {
      participating += 1;
      if (response.evidenceSubmitted) withEvidence += 1;
    }

    for (const selectedGrade of selectedGrades) {
      enrollment += response.enrollmentByGrade[selectedGrade];
      for (const selectedSubject of selectedSubjects) {
        attendance += response.attendanceByGradeAndSubject[selectedGrade][selectedSubject];
      }
    }
  }

  return {
    totalSchools: schools,
    enrollment,
    participation: measure(participating, schools),
    evidence: measure(withEvidence, schools),
    attendance: measure(attendance, enrollment * selectedSubjects.length),
  };
}
