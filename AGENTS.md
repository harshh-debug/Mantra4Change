# Mantra4Change PBL assessment

Build the PBL Program Intelligence & Grant Reporting Assistant as a single deployable Next.js application. Deliver a complete program review and grant reporting workflow using the supplied synthetic candidate data.

## Read before implementing

1. [Project specification](docs/PROJECT_SPEC.md) for scope, module boundaries, build order, and acceptance criteria.
2. [Data contract](docs/DATA_CONTRACT.md) for the audited CSVs, formulas, joins, and decision status. Check it before changing analytics, filters, or report facts.
3. [Original assignment brief](docs/01_Assignment_Brief/Mantra4Change_PBL_AI_Prework_Assignment.pdf) when interpreting assessment requirements. The source PDFs, CSVs, and images are under `docs/`.

Use the assignment brief for requirements, the CSVs for source facts, and the data contract for interpretation. If the local files reveal a conflict, document it with an example. Confirm material product choices with the user and continue independent work while awaiting an answer.

## Implementation guidance

- Keep candidate files intact. Scaffold the app at the repository root alongside `docs/` and preserve this file if the scaffolder proposes its own `AGENTS.md`.
- Keep routes thin. Put CSV parsing and seed generation in `scripts/`, business rules in feature modules, and data access in a server-only module. UI components render results from those modules.
- Keep one definition for each metric and risk band. Reuse the analytics in the dashboard, geographic comparisons, review summary, and grant facts where their scope matches.
- Keep credentials server-side. The core flows and the default demo setup must work without AI credentials. Ground report text in the selected, traceable facts.
- Implement in slices and verify each slice using the real seed and focused regression tests for calculation and join errors. Run lint, type checking, tests, and a production build before calling the app ready.
- Keep the submission README current with reproducible setup, import or seed usage, metric assumptions, architecture, and the demo walkthrough. Publish or submit only with explicit user authorization.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
