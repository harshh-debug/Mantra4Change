import { isDeepStrictEqual } from "node:util";
import { selectGrantMonth, summarizeFinance } from "../src/features/grant-reporting/selection.ts";
import { classifyRisk, summarizeProgram } from "../src/features/program-review/metrics.ts";
import { grades, subjects } from "../src/lib/data/types.ts";
import type { GrantPerformance, Seed, Source } from "../src/lib/data/types.ts";

function requireValid(condition: boolean, source: Source, message: string): void {
  if (!condition) throw new Error(`${source.file}:${source.row}: ${message}`);
}

function indexUnique<T extends { source: Source }>(rows: T[], ...fields: (keyof T)[]) {
  const records = new Map<string, T>();
  for (const row of rows) {
    const values = fields.map((field) => row[field]);
    const key = JSON.stringify(values);
    const previous = records.get(key);
    if (previous) {
      requireValid(false, row.source,
        `duplicate key ${values.join(" / ")} (first seen at ${previous.source.file}:${previous.source.row})`);
    }
    records.set(key, row);
  }
  return records;
}

function matchesRoundedRate(supplied: number, calculated: number | null) {
  return calculated !== null && Math.abs(calculated - supplied) <= 0.00005 + Number.EPSILON;
}

function auditSchools(seed: Seed) {
  indexUnique(seed.schools, "reportingMonth", "schoolCode");
  const roster = new Map(seed.schools.filter((row) => row.reportingMonth === seed.months[0])
    .map((row) => [row.schoolCode, row]));
  for (const row of seed.schools) {
    const metrics = summarizeProgram([row]);
    requireValid(metrics.enrollment === row.sourceDerived.enrollment &&
      metrics.attendance.numerator === row.sourceDerived.attendance,
    row.source, `derived counts do not reconcile for school ${row.schoolCode}`);
    const baseline = roster.get(row.schoolCode);
    requireValid(baseline !== undefined &&
      baseline.schoolName === row.schoolName && baseline.block === row.block &&
      baseline.district === row.district && isDeepStrictEqual(baseline.enrollmentByGrade, row.enrollmentByGrade),
    row.source, `school name, geography, or enrollment changed across months for ${row.schoolCode}`);
  }

  return seed.months.map((reportingMonth) => {
    const rows = seed.schools.filter((row) => row.reportingMonth === reportingMonth);
    requireValid(rows.length === roster.size, rows[0].source, `incomplete school roster for ${reportingMonth}`);
    let attendanceOutsideReportedTags = 0;
    for (const row of rows) {
      for (const grade of grades) {
        for (const subject of subjects) {
          if (row.attendanceByGradeAndSubject[grade][subject] > 0 &&
              (!row.reportedGrades.includes(grade) || !row.reportedSubjects.includes(subject))) {
            attendanceOutsideReportedTags += 1;
          }
        }
      }
    }
    return {
      reportingMonth,
      districts: new Set(rows.map((row) => row.district)).size,
      blocks: new Set(rows.map((row) => JSON.stringify([row.district, row.block]))).size,
      ...summarizeProgram(rows),
      attendanceOutsideReportedTags,
    };
  });
}

function auditPerformance(performance: GrantPerformance, outcomes: ReturnType<typeof summarizeProgram>) {
  const comparisons = [
    ["sampled_school_records", performance.sampledSchoolRecords, outcomes.totalSchools],
    ["schools_completed_pbl", performance.schoolsCompletedPbl, outcomes.participation.numerator],
    ["schools_with_evidence", performance.schoolsWithEvidence, outcomes.evidence.numerator],
    ["total_enrollment", performance.totalEnrollment, outcomes.enrollment],
    ["total_attendance", performance.totalAttendance, outcomes.attendance.numerator],
  ] as const;
  for (const [field, supplied, calculated] of comparisons) {
    requireValid(supplied === calculated, performance.source,
      `${field} does not reconcile for ${performance.grantId}: supplied ${supplied}, calculated ${calculated}`);
  }
  const rates = [
    ["pbl_completion_rate", performance.pblCompletionRate, outcomes.participation.rate],
    ["evidence_submission_rate", performance.evidenceSubmissionRate, outcomes.evidence.rate],
    ["attendance_rate", performance.attendanceRate, outcomes.attendance.rate],
  ] as const;
  for (const [field, supplied, calculated] of rates) {
    requireValid(matchesRoundedRate(supplied, calculated), performance.source,
      `${field} does not reconcile for ${performance.grantId}: supplied ${supplied}, calculated ${calculated}`);
  }

  const lowestRate = Math.min(...rates.flatMap(([, , rate]) => rate === null ? [] : [rate]));
  return classifyRisk(Number.isFinite(lowestRate) ? lowestRate : null);
}

export function auditSeed(seed: Seed) {
  const monthly = auditSchools(seed);
  const performances = indexUnique(seed.grantPerformance, "grantId", "reportingMonth");
  indexUnique(seed.financeLines, "grantId", "reportingMonth", "budgetLine");
  indexUnique(seed.evidence, "recordId");

  for (const row of [...seed.financeLines, ...seed.evidence]) {
    const performance = performances.get(JSON.stringify([row.grantId, row.reportingMonth]));
    requireValid(performance !== undefined && row.donor === performance.donor, row.source,
      `no matching grant performance or donor for ${row.grantId} / ${row.reportingMonth}`);
  }

  const budgetLinesByGrant = new Map<string, Set<string>>();
  for (const row of seed.financeLines) {
    const names = budgetLinesByGrant.get(row.grantId) ?? new Set<string>();
    names.add(row.budgetLine);
    budgetLinesByGrant.set(row.grantId, names);
  }

  const grants = seed.grantPerformance.map((performance) => {
    const { reportingMonth, grantId, source, coveredDistricts } = performance;
    const districts = new Set(seed.schools.filter((row) => row.reportingMonth === reportingMonth)
      .map((row) => row.district));
    for (const district of coveredDistricts) {
      requireValid(districts.has(district), source, `unknown covered district "${district}" in ${reportingMonth}`);
    }
    const { outcomes, financeLines, evidence } = selectGrantMonth(seed, performance);
    requireValid(financeLines.length === budgetLinesByGrant.get(grantId)?.size, source,
      `incomplete finance snapshot for ${grantId} / ${reportingMonth}`);
    for (const line of financeLines) {
      requireValid(line.grantName === performance.grantName &&
        isDeepStrictEqual([...line.coveredDistricts].sort(), [...coveredDistricts].sort()) &&
        performance.periodEndDate <= line.periodEnd && performance.periodEndDate >= line.periodStart,
      line.source, `finance profile conflicts with performance for ${grantId} / ${reportingMonth}`);
    }
    for (const asset of evidence) {
      requireValid(asset.district === "District Group" || coveredDistricts.includes(asset.district),
        asset.source, `evidence district is outside ${grantId} coverage: ${asset.district}`);
    }

    const computedRisk = auditPerformance(performance, outcomes);
    return {
      grantId,
      reportingMonth,
      coveredDistricts,
      ...outcomes,
      financeLineCount: financeLines.length,
      finance: summarizeFinance(financeLines),
      evidenceIds: evidence.map((asset) => asset.recordId),
      computedRisk,
      suppliedRisk: performance.riskStatus,
      sourceNarrativeConflict: computedRisk !== "On Track" &&
        performance.draftReportText.includes("Core indicators are on track."),
    };
  });

  const financeRateDiscrepancies = [];
  const cumulativeDiscrepancies = [];
  const monthlyTotals = new Map<string, number>();
  for (const line of [...seed.financeLines].sort((a, b) => a.reportingMonth.localeCompare(b.reportingMonth))) {
    const key = JSON.stringify([line.grantId, line.budgetLine]);
    const reference = {
      grantId: line.grantId,
      reportingMonth: line.reportingMonth,
      budgetLine: line.budgetLine,
      source: line.source,
    };
    const { rate } = summarizeFinance([line]).utilization;
    if (!matchesRoundedRate(line.suppliedUtilizationRate, rate)) {
      financeRateDiscrepancies.push({ ...reference, suppliedRate: line.suppliedUtilizationRate, calculatedRate: rate });
    }
    const rolledUpUnits = (monthlyTotals.get(key) ?? 0) + line.monthlyUtilizedUnits;
    monthlyTotals.set(key, rolledUpUnits);
    if (rolledUpUnits !== line.cumulativeUtilizedUnits) {
      cumulativeDiscrepancies.push({ ...reference, storedUnits: line.cumulativeUtilizedUnits, rolledUpUnits });
    }
  }

  return { monthly, grants, financeRateDiscrepancies, cumulativeDiscrepancies };
}
