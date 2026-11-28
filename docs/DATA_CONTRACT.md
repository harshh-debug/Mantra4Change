# PBL data contract

## Sources and record keys

| Source under `docs/` | Grain and key | Audit result |
| --- | --- | --- |
| `02_Primary_PBL_Data/csv_exports/PBL_School_Response_Data_{July,August,September}_2025.csv` | One school response per month. Key `(reportingMonth, schoolCode)`. Geography is district plus the supplied block label. | 6,900 rows in total. Each month contains the same 2,300 unique school codes, 38 districts, and 395 blocks. School names, geography, and grade enrollment stay stable across the three files. |
| `03_Grant_Reporting_Evidence/csv/01_Grant_Profile_and_Finance.csv` | One grant/month/budget line. Key `(grantId, reportingMonth, budgetLine)`. | 45 rows. Three grants, three months, and five lines per grant/month. Grant profile fields repeat on each line. |
| `03_Grant_Reporting_Evidence/csv/02_Grant_Performance_and_Report_Material.csv` | One reporting record per grant/month. Key `(grantId, reportingMonth)`. | Nine rows. Every performance row reconciles with the primary data by reporting month and `covered_districts`. |
| `03_Grant_Reporting_Evidence/csv/03_Evidence_and_Media_Index.csv` | One asset record. Key `record_id`, with `(grant_id, reporting_month)` as the report link. | Nine references. Each filename matches the supplied folder tree. Verify the actual PNG files during import in the repository. |

## Decisions

The user approved these defaults for the first build.

| Topic | Rule |
| --- | --- |
| Grade and subject | Survey answers define reported participation. Grade enrollment defines eligibility. Numeric grade/subject columns supply attendance. Label the measures so a reader can distinguish them. |
| Grant finance | Use stored cumulative utilized units for the selected month. Calculate the rate from those units and approved units. Preserve and surface the supplied rate and monthly-rollup discrepancies for traceability. |
| Report generation | Ship a rule-based generator for the MVP. A runtime LLM can be added later using the same facts. |

## Program data model

| Normalized field | Source and interpretation |
| --- | --- |
| `reportingMonth`, `reportedAt` | `Reporting Month` is the calendar month key (`YYYY-MM`). `Timestamp` is source metadata. |
| `schoolCode`, `schoolName`, `district`, `block` | Synthetic school code is the identity. Preserve the supplied district and block labels. Treat a block in the context of its district. |
| `conducted`, `evidenceSubmitted` | The yes/no project-conducted and evidence-submitted survey answers apply to the school/month. Every evidence Yes coincides with a conducted Yes in the supplied data. |
| `reportedGrades`, `reportedSubjects` | Parse the survey’s grade combinations into grades 6, 7 and 8, and subject options into Math and Science. `Not conducted` and `Not applicable` produce empty sets. A row supplies separate school-level grade and subject answers, with no explicit grade-to-subject crosswalk. |
| `enrollmentByGrade` | The three numeric `Total number of students enrolled in Class …` fields. Their sum matches the source-derived enrollment on every row. |
| `attendanceByGradeAndSubject` | The six numeric `Average student attendance during the Class …` fields. Their sum matches the source-derived attendance on every row. Values are bounded by the matching grade enrollment. |
| `source` | Retain the source filename and a useful record reference such as row number or key. Retain derived columns for reconciliation or diagnostics as needed. |

Positive attendance exists outside the reported grade/subject selections in **3,000 July**, **3,366 August**, and **3,688 September** grade-by-subject cells. This is a source inconsistency. Preserve both fields and mention it in the methodology. Use school-level evidence and declarations to describe records associated with the selected cohort. Avoid claiming that evidence is tagged to a specific grade/subject or that the two survey tags confirm a particular class-subject session.

## Filters and metric formulas

Start with the selected month and geography. A selected grade keeps schools with positive enrollment in that grade, including schools that did not report conducting PBL. A selected subject leaves the eligibility denominator unchanged because the source supplies no subject-specific enrollment or eligibility roster. Default to the latest available month.

| Metric | Calculation within the selected scope |
| --- | --- |
| Total schools | Count distinct school codes in the eligible cohort. |
| Participating schools | Count eligible schools with `conducted = true`. With a grade or subject selected, also require the corresponding survey tag. When both are selected, require both school-level answers. |
| Participation % | Participating schools ÷ eligible schools. |
| Evidence-submission % | Eligible participating schools with `evidenceSubmitted = true` ÷ eligible schools. With filters applied, describe this as school-level evidence in the selected cohort. Unfiltered evidence divides by all sampled schools, as verified against the grant performance rates. |
| Enrollment | Sum enrollment across selected grades, counting each grade once per school. Apply a single grade when selected, otherwise include all three. |
| Attendance | Sum the numeric attendance cells for the selected grades and subjects over the eligible cohort. This measures reported session attendance, which can count the same student in Math and Science. Label the count `PBL session attendance`. |
| Attendance % | Attendance ÷ (selected-grade enrollment × number of selected subjects). One subject uses a factor of 1. Math and Science together use a factor of 2. This is an enrollment-weighted rate across the available subject slots. |

Return numerators, denominators and unrounded rates. Round at display time. Show `No data` for a rate with a zero denominator. A zero numerator with a positive denominator is 0%. For month-over-month changes, compare with the prior calendar month under the same filters, report rate differences in percentage points, and show unavailable when the earlier month or either rate is absent. Avoid averaging school or geography rates to calculate an aggregate.

### Risk and follow-up

| Band | Unrounded rate |
| --- | --- |
| On Track | 75% or higher |
| Behind | 60% to below 75% |
| At Risk | 35% to below 60% |
| Critical | Below 35% |

Classify participation, evidence submission, and attendance independently. For an overall geography label, use the worst available band and show the metric that drove it. If several metrics have that band, use the lowest rate as the primary explanation. Use the same rules for grant outcomes. Preserve the source grant risk label separately from the computed result. The computed worst-band rule matches all nine supplied grant labels. Show sample size on comparison rows, put missing rates outside the ranked list, and use stable tie breaks such as school count and geography name.

## Grant fact assembly

1. Resolve `grant_id` and `reporting_month`. Read the matching grant performance row, finance lines, and evidence index rows. Use the grant name and donor as display labels.
2. Split `covered_districts` on semicolons, trim spaces, and validate the labels against the primary data. Calculate outcomes with the program analytics for the reporting month over the union of those districts, using all grades and subjects. Reconcile the counts and rates against the performance row. Use grant-specific finance, milestones, report status, due date, and evidence for the remaining facts.
3. Sum approved units once per budget line in the selected snapshot. Sum monthly units for that month, and sum the stored cumulative units for that same snapshot. Utilization is `sum(cumulative_utilized_units) / sum(approved_budget_units)`. Use synthetic units, keep the result unavailable if the denominator is zero, and avoid averaging percentages or adding successive cumulative snapshots.
4. Preserve source finance fields. All 45 supplied line rates differ from the units-based formula beyond four-decimal rounding. Four stored cumulative line values differ by one unit from summing their monthly units through the selected month. Surface a brief reconciliation note for affected data and retain budget line details for inspection. For example, Grant AA in August reports 245 cumulative units across five lines. Adding July and August monthly totals gives 244. The approved denominator is 425 for either view.
5. Match assets on both grant ID and reporting month. Resolve `relative_path` against `docs/03_Grant_Reporting_Evidence/`, validate that the path stays inside `images/`, and expose the checked file under `public/evidence/`. Retain `record_id`, `record_type`, title, caption, geography, and `usage_note`. `District Group` is an evidence label. It is not a school-data join key.
6. Generate new prose from structured facts. `draft_report_text` is source material for reference. It can conflict with the computed status. For example, September BB and CC call the core indicators on track while their attendance is in the Behind band. Keep evidence citations scoped to the selected report and link narrative claims to their source facts.

### Coverage and reference results

| Grant | Covered districts | Schools in each month | Evidence count Jul / Aug / Sep |
| --- | --- | ---: | ---: |
| AA | T, G, AK, S | 661 | 0 / 1 / 2 |
| BB | K, AB, O, L | 479 | 0 / 1 / 2 |
| CC | J, E, I, F | 477 | 0 / 0 / 3 |

| Month | Schools | Participating | With evidence | Enrollment | Session attendance | Attendance % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| July 2025 | 2,300 | 1,687 | 1,074 | 402,142 | 349,528 | 43.46% |
| August 2025 | 2,300 | 1,899 | 1,395 | 402,142 | 418,667 | 52.05% |
| September 2025 | 2,300 | 2,119 | 1,734 | 402,142 | 487,336 | 60.59% |

- **Filtered reference.** September, District T, `District T - Block 008`, grade 6, Math gives 30 eligible schools, 16 participating, 15 with evidence, enrollment of 2,087, and session attendance of 1,123. August under the same filters has 16 participating, 13 with evidence, and session attendance of 1,113.
- **Grant reference.** September AA gives 618 completed and 521 with evidence out of 661 schools, 137,517 session attendance over 231,034 available subject slots, 341 cumulative utilized units over 425 approved, and evidence IDs `NEWS_AA_01` and `RECOG_AA_01`. Attendance is At Risk.

## Import checks

Validate required headers, UTF-8 and normal CSV quoting, field types, dates, unique keys, reference integrity, and plausible nonnegative counts. Report invalid rows with the filename and key or row number. Surface the audited inconsistencies without mutating input files. The four PDFs describe all data and assets as synthetic. Preserve that labeling in the UI and report output.
