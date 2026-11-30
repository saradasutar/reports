# Reports — Integrated Reporting and Data Collection Platform

Permanent URL: https://saradasutar.github.io/reports/

ADG Bengaluru: `cpwd/adgb/`. Initial source: `saradasutar/ADG-B-Report-Portal` at `38a596fcf98cc819c9464d7c44e492cae52f1670`.

Pushes run regression tests. GitHub Pages may also publish from the configured branch; check the repository's Pages settings and Actions results. For an on-demand publication using GitHub Actions, use the Reports quality checks and on-demand deployment workflow. Its staged package includes the compact reporting route at `c/index.html`. No scheduled triggers. Keep existing backend, databases, permissions and old shared links. Do not delete the original repository or remove the host fallback until the new Pages deployment is verified. Do not commit private data or credentials. Tests are excluded from the published site.


## Release acceptance and operating checklist

Current frontend baseline: V19.8.1. Backend baseline: consolidated Code.gs V19.7.0 (deployed by the Apps Script owner). Keep both the previous known-good backend source and deployment version under owner-controlled private storage. Never commit backend secrets or production records to this public repository.

**Before publishing:** confirm the quality workflow has passed for the exact commit. It checks JavaScript, all six CPC annexures, workbook structure, synthetic Chromium desktop/mobile workflows, and the staged package with its compact office/staff redirects. Branch-based Pages builds are independent of the quality workflow; a successful Pages build alone is not proof of passing tests.

**After publishing:** confirm the Pages deployment and quality workflow report the same commit. Open the main dashboard, the authenticated reporting workspace, the project catalogue and an existing authorised compact reporting link in the intended browser. Check access without entering or modifying any live figures. Never paste real access tokens into a public issue, console log, screenshot or test fixture.

**Owner-side acceptance (not covered by synthetic CI):**

- Verify the deployed Apps Script version and existing spreadsheet IDs. Check the master office directory, project capabilities and production read-only compilation.
- For write, concurrency, revocation and restore drills, use an isolated Apps Script deployment and separate test spreadsheets. Do not create artificial submissions in live reporting projects.
- Compare print previews and actual A4 prints of all six official annexures with the authoritative PDF, including Karnataka-only P/Q requirements. Confirm headings, signatures and page boundaries.
- Test the permitted roles and responsive layout on actual office desktops and phones.
- Set up the private backup destination using the documented owner functions; inspect access permissions and a completed backup manifest. Restore only into a separate test copy. Back up uploaded documents, Apps Script source and script properties separately.

**Rollback:** if the frontend regresses, revert the relevant Git commit and validate before publication. If the backend regresses, the owner can redeploy a known-good compatible Apps Script version using the existing deployment URL. Do not delete the live spreadsheet, replace IDs, revoke working links or automatically overwrite records during rollback. Reconcile any unconfirmed writes before retrying.

Record the commit, backend deployment version, test date, responsible officer and unresolved findings before operational acceptance. Automated synthetic tests are not an independent security, accessibility, physical-print or live-data certification.
