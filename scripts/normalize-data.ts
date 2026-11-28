import { join } from "node:path";
import { grades, subjects } from "../src/lib/data/types.ts";
import type {
  EvidenceAsset, Grade, GrantFinanceLine, GrantPerformance, SchoolResponse, Subject,
} from "../src/lib/data/types.ts";
import { readCsv, type Row } from "./csv.ts";

export const grantDirectory = "docs/03_Grant_Reporting_Evidence";
const primaryDirectory = "docs/02_Primary_PBL_Data/csv_exports";
const schoolFiles = [
  ["2025-07", "PBL_School_Response_Data_July_2025.csv"],
  ["2025-08", "PBL_School_Response_Data_August_2025.csv"],
  ["2025-09", "PBL_School_Response_Data_September_2025.csv"],
] as const;

const schoolColumns = {
  reportingMonth: "Reporting Month",
  reportedAt: "Timestamp",
  schoolName: "What is the name of your school?",
  schoolCode: "What is your school's synthetic school code?",
  district: "What is the name of your district?",
  block: "Block Details",
  conducted: "Was the PBL project conducted in your school this month?",
  evidence: "Was evidence submitted for the completed PBL project?",
  reportedGrades: "In which class/classes did you conduct the PBL project?",
  reportedSubjects: "Which subject do you teach?",
  enrollment: "Derived: Total enrollment across Classes 6-8",
  attendance: "Derived: Total attendance across PBL Science and Math sessions",
  rate: "Derived: Overall PBL attendance rate",
  risk: "Derived: Risk status",
};
const gradeOptions: Record<string, readonly Grade[]> = {
  "Not conducted": [],
  "Class 6": [6],
  "Class 7": [7],
  "Class 8": [8],
  "Classes 6 and 7": [6, 7],
  "Classes 6 and 8": [6, 8],
  "Classes 7 and 8": [7, 8],
  "Classes 6, 7 and 8": [6, 7, 8],
};
const subjectOptions: Record<string, readonly Subject[]> = {
  "Not applicable": [],
  Math: ["Math"],
  Science: ["Science"],
  "Math and Science": subjects,
};
const sourceRisks = ["On Track", "Behind", "At Risk", "Critical"] as const;
const enrollmentColumn = (grade: Grade) =>
  `Total number of students enrolled in Class ${grade}, including all sections`;
const attendanceColumn = (grade: Grade, subject: Subject) =>
  `Average student attendance during the Class ${grade} PBL ${subject} session. If you did not teach ${subject} in Class ${grade}, enter 0.`;

export function readSchools(root: string): SchoolResponse[] {
  const headers = [
    ...Object.values(schoolColumns),
    ...grades.flatMap((grade) => [enrollmentColumn(grade), ...subjects.map((subject) => attendanceColumn(grade, subject))]),
  ];
  return schoolFiles.flatMap(([month, name]) => {
    const file = `${primaryDirectory}/${name}`;
    return readCsv(join(root, file), file, headers).map((row): SchoolResponse => {
      const reportingMonth = row.month(schoolColumns.reportingMonth);
      if (reportingMonth !== month) row.fail(`expected reporting month ${month}, got ${reportingMonth}`);
      const conducted = row.choice(schoolColumns.conducted, ["Yes", "No"]) === "Yes";
      const evidenceSubmitted = row.choice(schoolColumns.evidence, ["Yes", "No"]) === "Yes";
      const reportedGrades = gradeOptions[row.choice(schoolColumns.reportedGrades, Object.keys(gradeOptions))];
      const reportedSubjects = subjectOptions[row.choice(schoolColumns.reportedSubjects, Object.keys(subjectOptions))];
      if (evidenceSubmitted && !conducted) row.fail("evidence submitted without a conducted project");

      const enrollmentByGrade = { 6: 0, 7: 0, 8: 0 };
      const attendanceByGradeAndSubject = {
        6: { Math: 0, Science: 0 },
        7: { Math: 0, Science: 0 },
        8: { Math: 0, Science: 0 },
      };
      for (const grade of grades) {
        enrollmentByGrade[grade] = row.count(enrollmentColumn(grade));
        for (const subject of subjects) {
          const attendance = row.count(attendanceColumn(grade, subject));
          if (attendance > enrollmentByGrade[grade]) row.fail(`grade ${grade} ${subject} attendance exceeds enrollment`);
          attendanceByGradeAndSubject[grade][subject] = attendance;
        }
      }

      return {
        reportingMonth,
        reportedAt: row.timestamp(schoolColumns.reportedAt),
        schoolCode: row.text(schoolColumns.schoolCode),
        schoolName: row.text(schoolColumns.schoolName),
        district: row.text(schoolColumns.district),
        block: row.text(schoolColumns.block),
        conducted,
        evidenceSubmitted,
        reportedGrades: [...reportedGrades],
        reportedSubjects: [...reportedSubjects],
        enrollmentByGrade,
        attendanceByGradeAndSubject,
        sourceDerived: {
          enrollment: row.count(schoolColumns.enrollment),
          attendance: row.count(schoolColumns.attendance),
          attendanceRate: row.rate(schoolColumns.rate),
          risk: row.choice(schoolColumns.risk, sourceRisks),
        },
        source: row.source,
      };
    });
  });
}

const grantIdentityHeaders = ["grant_id", "reporting_month", "donor"];
const grantProfileHeaders = [...grantIdentityHeaders, "grant_name", "covered_districts"];

function grantIdentity(row: Row) {
  return {
    grantId: row.text("grant_id"),
    reportingMonth: row.month("reporting_month"),
    donor: row.text("donor"),
    source: row.source,
  };
}

function grantProfile(row: Row) {
  const coveredDistricts = row.text("covered_districts").split(";").map((district) => district.trim());
  if (coveredDistricts.includes("") || new Set(coveredDistricts).size !== coveredDistricts.length) {
    row.fail("expected distinct, nonempty covered districts");
  }
  return { ...grantIdentity(row), grantName: row.text("grant_name"), coveredDistricts };
}

function readGrantCsv(root: string, name: string, columns: string[]) {
  const file = `${grantDirectory}/csv/${name}`;
  return readCsv(join(root, file), file, columns);
}

export function readFinance(root: string): GrantFinanceLine[] {
  return readGrantCsv(root, "01_Grant_Profile_and_Finance.csv", [
    ...grantProfileHeaders, "period_start", "period_end", "budget_line", "approved_budget_units",
    "monthly_utilized_units", "cumulative_utilized_units", "cumulative_utilization_rate", "finance_note",
  ]).map((row) => {
    const profile = grantProfile(row);
    const periodStart = row.date("period_start");
    const periodEnd = row.date("period_end");
    if (periodStart > periodEnd ||
      profile.reportingMonth < periodStart.slice(0, 7) || profile.reportingMonth > periodEnd.slice(0, 7)) {
      row.fail("reporting month is outside the grant period");
    }

    return {
      ...profile,
      periodStart,
      periodEnd,
      budgetLine: row.text("budget_line"),
      approvedBudgetUnits: row.count("approved_budget_units"),
      monthlyUtilizedUnits: row.count("monthly_utilized_units"),
      cumulativeUtilizedUnits: row.count("cumulative_utilized_units"),
      suppliedUtilizationRate: row.rate("cumulative_utilization_rate", Infinity),
      financeNote: row.text("finance_note"),
    };
  });
}

export function readPerformance(root: string): GrantPerformance[] {
  return readGrantCsv(root, "02_Grant_Performance_and_Report_Material.csv", [
    ...grantProfileHeaders, "period_end_date", "report_due_date", "report_status",
    "sampled_school_records", "schools_completed_pbl", "pbl_completion_rate", "schools_with_evidence",
    "evidence_submission_rate", "total_enrollment", "total_attendance", "attendance_rate",
    "risk_status", "milestone_summary", "draft_report_text",
  ]).map((row) => {
    const profile = grantProfile(row);
    const periodEndDate = row.date("period_end_date");
    const reportDueDate = row.date("report_due_date");
    if (!periodEndDate.startsWith(profile.reportingMonth) || reportDueDate < periodEndDate) {
      row.fail("period end or report due date conflicts with the reporting month");
    }

    return {
      ...profile,
      periodEndDate,
      reportDueDate,
      reportStatus: row.text("report_status"),
      sampledSchoolRecords: row.count("sampled_school_records"),
      schoolsCompletedPbl: row.count("schools_completed_pbl"),
      pblCompletionRate: row.rate("pbl_completion_rate"),
      schoolsWithEvidence: row.count("schools_with_evidence"),
      evidenceSubmissionRate: row.rate("evidence_submission_rate"),
      totalEnrollment: row.count("total_enrollment"),
      totalAttendance: row.count("total_attendance"),
      attendanceRate: row.rate("attendance_rate"),
      riskStatus: row.choice("risk_status", sourceRisks),
      milestoneSummary: row.text("milestone_summary"),
      draftReportText: row.text("draft_report_text"),
    };
  });
}

export function readEvidence(root: string): EvidenceAsset[] {
  return readGrantCsv(root, "03_Evidence_and_Media_Index.csv", [
    ...grantIdentityHeaders, "record_id", "record_type", "district", "title",
    "summary_or_caption", "file_name", "relative_path", "usage_note",
  ]).map((row) => {
    const fileName = row.text("file_name");
    const relativePath = row.text("relative_path");
    if (!/^[a-z0-9_-]+\.png$/i.test(fileName) || relativePath !== `images/${fileName}`) {
      row.fail(`expected a PNG in the supplied images folder, got ${relativePath}`);
    }

    return {
      ...grantIdentity(row),
      recordId: row.text("record_id"),
      recordType: row.choice("record_type", ["image", "news_clipping"]),
      district: row.text("district"),
      title: row.text("title"),
      caption: row.text("summary_or_caption"),
      fileName,
      relativePath,
      publicUrl: `/evidence/${fileName}`,
      usageNote: row.text("usage_note"),
    };
  });
}
