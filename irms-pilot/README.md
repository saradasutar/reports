# IRMS universal reporting — isolated pilot

This is an additive pilot, not a replacement of ADG(B) or its private backend. The existing root, CPWD and CPC pages, databases, compact links and submission workflow are unchanged.

## Owner setup (once, in an approved test environment)
1. Create a NEW Google Apps Script project (do not replace existing Code.gs).
2. Copy this folder's Code.gs and Index.html into corresponding files in the new project.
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
- Logical workspace isolation and backend scope checks. The owner controls a single private pilot spreadsheet. No automatic production migration.

## Outstanding before production
- Approved deployment, security and accessibility audits, real integration/permission and load tests, backup/restore, transaction-safe audit, physically separate workspace databases if required.
- Role-specific navigation, link issuance and revocation, office transfers and history, report collection blueprints, automatic future-period reassignment to new template versions, spreadsheet imports, grids/formulas, official annexure print formats, cross-version aggregation, configurable calendar-year and working-day rules, automatic email reminders and trigger-based period materialisation, carry-forward, reopening, submission snapshots/finalisation, data bank, exports and migration of existing reports.
- Current simple numeric office compilation is sum only and shows draft and submitted rows. It is not a certified official compilation. Do not use real employee/financial data in the pilot.

No private database IDs, credentials or records are included in the repository.

## Pilot release 2 checks

Run `node --test irms-pilot/periods.test.cjs` from the repository root. These tests execute pure backend helper functions against synthetic data, not Apps Script services. The calendar is computed on demand; no trigger or email delivery is installed. Assignments are pinned to a version: publishing a new version does not silently reassign existing offices. A new assignment may be explicitly created against the new version. Avoid overlapping reporting assignments across versions until end-date/supersession support is implemented.

## Pilot release 3 — bulk replication

In Replication Centre, select the source office, check report assignments, choose destination offices, choose a starting-period rule, preview, then apply. Access requires organisation administrator privileges for both source and every destination (or the master administrator). Preview is read-only; the apply operation recalculates the plan under a script lock and rejects stale fingerprints and conflicts. Existing assignments are skipped, not overwritten. The batch is limited to 250 report/office combinations. Only configuration is copied, never report submissions, user accounts or permissions. Individual writes are durable but the Sheets backend is not transactional; after an interrupted batch, preview again to safely resume. Persistent named collections, full organisation hierarchy blueprints and automatic version migration are future features. Run `node --test irms-pilot/periods.test.cjs irms-pilot/replication.test.cjs` for synthetic regression checks; real Apps Script integration remains unverified.
