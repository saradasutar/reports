# IRMS universal reporting — isolated pilot

This is an additive pilot, not a replacement of ADG(B) or its private backend. The existing root, CPWD and CPC pages, databases, compact links and submission workflow are unchanged.

## Owner setup (once, in an approved test environment)
1. Create a NEW Google Apps Script project (do not replace existing Code.gs).
2. Copy this folder's Code.gs, Index.html and Access.html into corresponding files in the new project.
3. Run `irmsInstallOwner_` once (private editor-only installer) from the owner editor and grant the required scopes. It creates a separate private test spreadsheet.
4. Deploy as a web app executing as the owner, restricted to the approved authenticated Google Workspace domain. Do not select anonymous access. Active user email must be available for every permitted role; otherwise the application denies access.
5. Open the deployment URL as the owner and create synthetic workspaces and offices. Test each delegated role with real authorised test accounts and confirm cross-workspace denial.
6. After owner acceptance, configure the approved deployment URL as the master dashboard entry on https://saradasutar.github.io/reports/. This one-time connection is not yet performed. Future workspace/office/template creation is through the dashboard.

## Implemented pilot scope
- Workspace creation; arbitrary-depth office creation and stable identifiers.
- Authorised organisation admins, office admins, operators and viewers; grant and revoke.
- Simple numeric/text template builder, independent authorised template copies, immutable template version publishing, and assignments pinned to a selected version. Monthly, quarterly, half-yearly, annual (financial year) and one-off frequencies.
- Current reporting-period defaults, first reporting period, calendar-day deadline after period end, calculated calendar of current and previous two periods, per-period draft and submission lock, revision checks, same-period office roll-up, audit events, print view.
- Submitted-only monthly-to-quarterly, half-yearly and annual roll-ups for a selected template version. Sum requires every expected month's numeric figure; latest uses the final expected month's numeric figure. A missing office value makes the aggregate blank. Drafts and direct quarterly submissions are excluded from this calculation.
- Universal Replication Centre: select a source office, one or many report assignments and one or many authorised destination offices. Preview duplicates and conflicts, preserve frequency and deadlines, start from the current or original reporting period, reuse templates within a workspace and copy definitions across workspaces.
- Named, immutable organisation and office-subtree blueprints; preview and deploy into a new workspace or add an office subtree under an existing parent. Preserve report definitions, frequency and deadlines, without copying submissions, users or permissions.
- Logical workspace isolation and backend scope checks. The owner controls a single private pilot spreadsheet. No automatic production migration.

## Outstanding before production
- Approved deployment, security and accessibility audits, real integration/permission and load tests, backup/restore, transaction-safe audit, physically separate workspace databases if required.
- Role-specific navigation, office transfers and history, report collection blueprints, automatic future-period reassignment to new template versions, spreadsheet imports, grids/formulas, official annexure print formats, cross-version aggregation, configurable calendar-year and working-day rules, automatic email reminders and trigger-based period materialisation, carry-forward, reopening, submission snapshots/finalisation, data bank, exports and migration of existing reports.
- Current simple numeric office compilation is sum only and shows draft and submitted rows. It is not a certified official compilation. Do not use real employee/financial data in the pilot.

No private database IDs, credentials or records are included in the repository.

## Pilot release 2 checks

Run `node --test irms-pilot/periods.test.cjs` from the repository root. These tests execute pure backend helper functions against synthetic data, not Apps Script services. The calendar is computed on demand; no trigger or email delivery is installed. Assignments are pinned to a version: publishing a new version does not silently reassign existing offices. A new assignment may be explicitly created against the new version. Avoid overlapping reporting assignments across versions until end-date/supersession support is implemented.

## Pilot release 3 — bulk replication

In Replication Centre, select the source office, check report assignments, choose destination offices, choose a starting-period rule, preview, then apply. Access requires organisation administrator privileges for both source and every destination (or the master administrator). Preview is read-only; the apply operation recalculates the plan under a script lock and rejects stale fingerprints and conflicts. Existing assignments are skipped, not overwritten. The batch is limited to 250 report/office combinations. Only configuration is copied, never report submissions, user accounts or permissions. Individual writes are durable but the Sheets backend is not transactional; after an interrupted batch, preview again to safely resume. Persistent named report-only collections and automatic version migration are future features; organisation and office blueprints are implemented in release 4. Run `node --test irms-pilot/periods.test.cjs irms-pilot/replication.test.cjs` for synthetic regression checks; real Apps Script integration remains unverified.

## Pilot release 4 — Blueprint Manager

Select a source workspace, save either the entire organisation or a selected office and its descendants as a named snapshot. Open the blueprint library, select a blueprint and destination, preview, then deploy. New workspaces require master administrator access; existing-workspace deployment requires organisation administrator access to both source and destination. Existing-workspace deployment accepts office-subtree blueprints only. New workspace copies use independent templates and new identifiers; office-subtree deployments reuse equivalent templates where possible and reject conflicting names. New root names are editable. No reports already submitted, role assignments, user accounts or access tokens are copied. The snapshot includes assigned templates only. Maximum 100 offices and 200 assignments, subject to the 45,000-character record size limit; larger structures must be split. Interrupted deployments can be resumed in deployment history using stable job-derived IDs. Sheets writes are not atomic; partial configuration may be visible until recovery. Test using `node --test irms-pilot/*.test.cjs`. Live permission, concurrency, recovery and deployment tests remain outstanding.

## Pilot release 5 — Central Access Link Manager

The link manager issues identity-bound links to a single report assignment and reporting period, with view, save-draft or submit permission and 1–90 day validity. It supports master, organisation and appropriately scoped office administrators. The URL is generated using the deployed Apps Script URL. Recipients must authenticate with the specified institutional Google Workspace identity; no additional application PIN is required. The URL alone is not a credential. A recipient without a general dashboard role can access only the explicitly granted report. Every link-page read and write checks the recipient, expiry, state, issuer's current authority and assignment scope. Paused links may resume; revoked or expired links cannot be reactivated (issue a new link for expired access). Renewal of unexpired links is allowed. Successful issuance, management, opening, saving and submission events are audited. Already displayed or printed information cannot be recalled on revocation. Reports submitted through a link use the same return storage and revision checks. Historical access records show successful events, not all failed attempts. The current institutional deployment policy is mandatory; public anonymous access is intentionally not supported. Copy Access.html into the Apps Script project along with Index.html and Code.gs. Test identity, issuer revocation, scope, browser behavior and concurrency using approved test accounts before deployment. Root reports URL integration is still pending. Run node --test irms-pilot/*.test.cjs for synthetic helper tests.
