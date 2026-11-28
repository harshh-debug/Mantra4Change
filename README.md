# PBL Program Intelligence & Grant Reporting

A Mantra4Change candidate project for monthly program reviews and grant reporting. All school responses, grant labels, finance units, narratives, images, and media records are synthetic assessment data.

Live demo: https://mantra4change-pbl-mu.vercel.app/

## Setup and verification

Use Node.js 24 LTS and npm. From the project root run:

```sh
npm ci
npm run lint
npm run typecheck
npm run build
npm run dev
```

Open http://localhost:3000. To run the production build locally, stop the development server and run `npm run start`. No API key or environment variables are required. Copying a report uses the browser clipboard API, which requires a secure context such as HTTPS or localhost.

The public checkout includes the generated seed in `data/generated/`, the indexed images in `public/evidence/`, and the specification and data contract. The original assignment package and regression tests are kept locally and are not included in the public repository. A public checkout can run the app and build without them. To regenerate the seed with `npm run data:import`, restore the original CSVs and images under their original `docs/02_Primary_PBL_Data/` and `docs/03_Grant_Reporting_Evidence/` paths. The local regression suite can be run with `npm test` where the tests are available.

For a Next.js deployment, use Node.js 24, `npm ci` for installation, and `npm run build` for the build. The versioned seed allows the build to run without an import or an AI credential. Next.js traces the seed into both server routes, and `public/evidence/` supplies the static images. Validate the target host's build and both routes on the live URL after deployment. On a host using production-only dependency installation, skip the optional import during deployment since the image validator is a development dependency.

## Reviewer walkthrough

1. Open Program Review in September 2025. Select District T, District T - Block 008, Grade 6, and Math, then apply the filters. Open Metric details for 30 eligible schools, 16 participating, 15 with evidence, 2,087 enrolled, and 1,123 session attendance. Recent trend shows evidence submission up 6.67 percentage points from August.
2. Review Priority follow-ups, then switch to Compare Geographies and open the driving metric for the block. Inspect the numerator, denominator, risk band, and threshold. Return to Overview for the monthly review summary under the same filters.
3. Open Grant Reporting and select Learning Support Grant AA for September. Confirm 618 of 661 participating schools, 521 of 661 with evidence, 341 of 425 synthetic units used, and two indexed evidence items. Open an image from Supporting evidence. Generate the report from the applied selection, follow a descriptive citation to its entry in Sources and calculations, and open the budget and milestone details there. Copy the report with its citations and public image links.
4. Select August AA to inspect the finance reconciliation. Select July AA and generate a report with no indexed evidence.

## Architecture and data

This is a single Next.js App Router application with a static, versioned seed. Server-rendered routes read the seed through `src/lib/data/seed.ts`. Program metrics, risk calculations, and review logic are in `src/features/program-review/`. Grant selection, fact assembly, finance reconciliation, and the deterministic draft are in `src/features/grant-reporting/`. Client components manage filter controls and clipboard interaction. The complete seed stays on the server.

When the original package is available locally, `scripts/import-data.ts` reads the three monthly school CSVs and three grant CSVs under `docs/`, validates and normalizes them, audits joins, decodes indexed PNGs, and generates `data/generated/seed.json`, `data/generated/diagnostics.json`, and `public/evidence/`. Each record retains its source filename and row. Invalid input stops the import with a source reference. The importer stages outputs before replacing them. Avoid running imports alongside a build or another import.

School responses are keyed by month and school code. Finance is keyed by grant, month, and budget line. Performance is keyed by grant and month, while evidence has its own record ID and links to a grant and month. Grant outcomes use the union of covered districts in the selected month. Full definitions and audited reference results are in [the data contract](docs/DATA_CONTRACT.md).

## Metrics and interpretation

- Eligible schools are the distinct schools in the selected month and geography. A grade filter keeps schools with positive enrollment in that grade. A subject filter does not change eligibility.
- Participating schools reported conducting PBL and match any selected school-level grade and subject survey tags. Participation is participating schools divided by eligible schools. Evidence submission is participating schools with school-level evidence divided by eligible schools.
- Enrollment sums selected grade enrollment once per school. PBL session attendance sums the numeric attendance cells for selected grades and subjects. Attendance rate divides that sum by selected enrollment times the number of selected subjects. A student can be counted in both subject sessions.
- Month-over-month comparisons use the same filters in the previous calendar month and display rate differences in percentage points. Rates use aggregate numerators and denominators, with rounding at display time. A zero denominator yields no rate.
- Risk uses unrounded rates. On Track is at least 75%, Behind is 60% to below 75%, At Risk is 35% to below 60%, and Critical is below 35%. A geography's overall band uses its worst available indicator and lowest rate within that band. Ranking uses rate, school count, then name. Missing rates appear outside the ranking.

School-level grade and subject survey answers do not establish a specific grade-subject session, and evidence is associated with the school cohort. Positive numeric attendance exists outside the reported tags in 3,000 July, 3,366 August, and 3,688 September cells. These fields are retained independently.

## Grant finance and report generation

Utilization is the sum of stored cumulative units for the selected grant-month snapshot divided by the approved units for its budget lines. The screen retains supplied line rates and shows a units-based comparison and monthly rollup. All 45 supplied line rates differ from the units-based calculation beyond four-decimal rounding. Four cumulative line values differ from monthly rollups. For example, August Grant AA stores 245 cumulative units while July and August monthly units sum to 244, against 425 approved units.

The report is generated from a typed fact object using a deterministic template. It includes selected outcomes, stored finance totals, milestones, report status, computed risk, and matched evidence references. A changed selection clears the draft. Source references identify input files and rows or the scoped school records. Evidence is synthetic supporting material and does not establish aggregate outcomes. The source's September BB and CC narratives describe core indicators as on track even though computed attendance is Behind. The report uses computed risk and preserves the source risk label.

## Limitations and production plan

The application uses static synthetic data and supports the three supplied months. It has no accounts, persistence for report history, or private evidence storage. The clipboard requires a secure browser context. Runtime AI is not configured. Before use with real records, migrate the normalized model to PostgreSQL, add controlled imports and audit history, role-based access and report history, and private evidence storage.
