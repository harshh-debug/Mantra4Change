export const grades = [6, 7, 8] as const;
export const subjects = ["Math", "Science"] as const;

export type Grade = (typeof grades)[number];
export type Subject = (typeof subjects)[number];
export type RiskBand = "On Track" | "Behind" | "At Risk" | "Critical";

export type Source = {
  file: string;
  row: number;
};

export type SchoolResponse = {
  reportingMonth: string;
  reportedAt: string;
  schoolCode: string;
  schoolName: string;
  district: string;
  block: string;
  conducted: boolean;
  evidenceSubmitted: boolean;
  reportedGrades: Grade[];
  reportedSubjects: Subject[];
  enrollmentByGrade: Record<Grade, number>;
  attendanceByGradeAndSubject: Record<Grade, Record<Subject, number>>;
  sourceDerived: { enrollment: number; attendance: number; attendanceRate: number; risk: RiskBand };
  source: Source;
};

type GrantIdentity = {
  grantId: string;
  reportingMonth: string;
  donor: string;
  source: Source;
};

type GrantProfile = GrantIdentity & {
  grantName: string;
  coveredDistricts: string[];
};

export type GrantFinanceLine = GrantProfile & {
  periodStart: string;
  periodEnd: string;
  budgetLine: string;
  approvedBudgetUnits: number;
  monthlyUtilizedUnits: number;
  cumulativeUtilizedUnits: number;
  suppliedUtilizationRate: number;
  financeNote: string;
};

export type GrantPerformance = GrantProfile & {
  periodEndDate: string;
  reportDueDate: string;
  reportStatus: string;
  sampledSchoolRecords: number;
  schoolsCompletedPbl: number;
  pblCompletionRate: number;
  schoolsWithEvidence: number;
  evidenceSubmissionRate: number;
  totalEnrollment: number;
  totalAttendance: number;
  attendanceRate: number;
  riskStatus: RiskBand;
  milestoneSummary: string;
  draftReportText: string;
};

export type EvidenceAsset = GrantIdentity & {
  recordId: string;
  recordType: "image" | "news_clipping";
  district: string;
  title: string;
  caption: string;
  fileName: string;
  relativePath: string;
  publicUrl: string;
  usageNote: string;
};

export type Seed = {
  schemaVersion: 1;
  synthetic: true;
  months: string[];
  schools: SchoolResponse[];
  financeLines: GrantFinanceLine[];
  grantPerformance: GrantPerformance[];
  evidence: EvidenceAsset[];
};
