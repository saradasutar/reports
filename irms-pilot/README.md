# IRMS universal reporting — isolated pilot

This is an additive pilot, not a replacement of ADG(B) or its private backend. The existing root, CPWD and CPC pages, databases, compact links and submission workflow are unchanged.

## Owner setup (once, in an approved test environment)
1. Create a NEW Google Apps Script project (do not replace existing Code.gs).
2. Copy this folder's Code.gs and Index.html into corresponding files in the new project.
3. Run irmsInstallOwner once from the owner editor and grant the required scopes. It creates a separate private test spreadsheet.
4. Deploy as a web app executing as the owner, restricted to the approved authenticated Google Workspace domain. Do not select anonymous access. Active user email must be available for every permitted role; otherwise the application denies access.
5. Open the deployment URL as the owner and create synthetic workspaces and offices. Test each delegated role with real authorised test accounts and confirm cross-workspace denial.
6. After owner acceptance, configure the approved deployment URL as the master dashboard entry on https://saradasutar.github.io/reports/. This one-time connection is not yet performed. Future workspace/office/template creation is through the dashboard.

## Implemented pilot scope
- Workspace creation; arbitrary-depth office creation and stable identifiers.
- Authorised organisation admins, office admins, operators and viewers; grant and revoke.
- Simple numeric/text template builder, independent authorised template copies, assignment of the same template to multiple offices with monthly, quarterly, half-yearly, annual (financial year) and one-off frequencies.
- Current reporting-period defaults, per-period draft and submission lock, revision checks, office roll-up for a selected template and period, audit events, print view.
- Logical workspace isolation and backend scope checks. The owner controls a single private pilot spreadsheet. No automatic production migration.

## Outstanding before production
- Approved deployment, security and accessibility audits, real integration/permission and load tests, backup/restore, transaction-safe audit, physically separate workspace databases if required.
- Role-specific navigation, link issuance and revocation, office transfers and history, report collection blueprints, linked template versions, spreadsheet imports, grids/formulas, official annexure print formats, cross-period aggregation (period rule metadata exists but is not applied), scheduled deadlines/reminders, carry-forward, reopening, submission snapshots/finalisation, data bank, exports and migration of existing reports.
- Current simple numeric office compilation is sum only and shows draft and submitted rows. It is not a certified official compilation. Do not use real employee/financial data in the pilot.

No private database IDs, credentials or records are included in the repository.
