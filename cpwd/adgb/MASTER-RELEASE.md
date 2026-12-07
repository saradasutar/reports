# ADG(B) coordinated master upgrade — implementation register

Scope: report submission and information collection only. No HR. Existing production links, reporting records, Apps Script deployment and access checks are preserved. Do not treat an existing capability as newly completed or claim that a backend action works until authenticated integration tests succeed.

| # | Requested improvement | Implementation / dependency |
|---|---|---|
| 1 | Unified design | Compact toolbar and dedicated workspace CSS; further cross-page design token migration pending. |
| 2 | Collapsible sidebar | Existing collapse/remember preference retained; icon-only mode pending cross-device design review. |
| 3 | Compact header | Existing report toolbar compacted; login/header consolidation pending role testing. |
| 4 | Customisable dashboard | Existing density, shortcuts and saved views retained; drag/reorder not yet implemented. |
| 5 | Responsive matrix | Existing horizontal filter layout and width preference preserved and tested. |
| 6 | Role-based landing | Administrator workspace gating and existing role scopes; custom office landing rules pending. |
| 7 | Priority engine | Existing priority classifications plus open-position metadata checks. |
| 8 | Scrutiny and approval | Backend schema, authorised transitions and audit tests required. |
| 9 | Bulk administration | Existing project bulk draft import and expired notice cleanup retained; bulk regular-report mutations require server validation and concurrency controls. |
| 10 | Revision management | Existing submission history retained; new immutable version/approval semantics require backend. |
| 11 | Unified calendar | Current-cycle dated open-position summary; existing project calendar retained; cross-project merging requires verified source and scope. |
| 12 | Recurrence and holidays | Existing recurrence rules retained; holiday-aware server scheduling requires verified calendar and backend. |
| 13 | Central reminders | Existing approved project reminders retained; generated draft only; automated cross-project dispatch requires verified backend and recipient approval. |
| 14 | Auto compilation | Existing project and CPC compilation retained; event-driven refresh and invalidation require backend revisions. |
| 15 | Official communication | Executive briefing and office reminder draft generator using verified snapshot, no sending. |
| 16 | Executive briefing | Current-cycle briefing plus existing office ranking/print. |
| 17 | Comparison | Existing historical and current scorecards; richer punctuality metrics depend on verified dated historical records. |
| 18 | Workload heatmap | Current-cycle open pending matrix by office and reporting type. |
| 19 | Discrepancy centre | Metadata checks (dates, timestamps, identifiers); annexure arithmetic and cross-period data checks require schema-backed data. |
| 20 | Smart report studio | Existing Studio retained; additional reusable layout persistence needs backend scope and design. |
| 21 | Template library | Existing project/form tooling and template exports; cross-organisation reusable library requires versioned backend. |
| 22 | Visual organisation builder | Settings links to existing directory and project configuration; expanded approval hierarchy requires backend. |
| 23 | Health centre | Existing health and recovery routes now dedicated workspaces; telemetry/backup verification remains backend dependent. |
| 24 | Security and recovery | Workspace access and stale-session fixes; server-side sharing/restore and audit upgrades need integration validation. |
| 25 | Modular architecture | New isolated read-only reporting module, CSS and regression tests; further backend modular migration must preserve production scripts. |

Release gates: syntactic checks; isolated browser tests; packaged route/assets tests; production sync; authenticated read-only acceptance; separately verify any backend-changing work in a test deployment before promoting. Never replace an unknown newer production Code.gs with an older file. No automatic official messages, data deletions or schema migrations as part of this release.

## Master backend 34.1 compatibility

User-supplied V33 Code.gs already contains V81 lane colours and V29–V33 registry, scoped access, builder, collection and revision-bound main-office confirmation handlers. The private candidate is provided separately; never publish private Apps Script configuration in this repository. New changes persist independent moving/static modes, use a coherent locked notice read, allow an expected configuration digest on notice writes, and expose an administrator-only code capability inventory. The frontend enables persistent mode controls only when the response confirms support and supplies the digest when available. Code presence is not proof of authenticated live integration. Project.gs remains unchanged; no automatic triggers added.

## Workspace preference extension

Added optional icon-only desktop rail alongside existing expanded/hidden modes, accessible navigation labels, opt-in remembered expanded sections, and an opt-in role-based opening page (administrator actions, recognised office role pending, otherwise regular reports). Local browser preferences only; no records, office identifiers, session tokens or access changes stored. This addresses the remaining presentation parts of items 2, 4 and 6, but does not implement drag-and-drop layouts or server-side workflow configuration.

## Master 34.2 — regular-report scrutiny

Adds administrator-only, revision-bound scrutiny in the Submission Register. Received, Under scrutiny, Correction required, Accepted and Compiled confirmation are distinct from the existing upload status. Bulk review supports up to 20 exact revisions with all transitions validated before appending one batch event; a corrected re-upload requires a new review. The existing Submissions and Current_Status tables remain untouched. Recent submission and review history is available with audit permission. Requires private Master 34.2 Code.gs and authenticated integration validation. This addresses parts of items 8–10; it does not implement bulk deadline/office changes, auto compilation, office-side correction notifications or new template/calendar automation. No triggers or auto emails.

## Template and combined calendar integration

Uses existing V31 LIST/CREATE and V20 calendar endpoints. The separate Template library settings pane copies only a versioned reporting schema into a selected active new-registry organisation and offices after explicit confirmation; no data, access or legacy format migration. Unconfirmed creations retain request identity during the current session. Existing analytics Deadlines view can fetch project dates and combine them with current regular-report obligations; project dates do not certify pending status. Admin-only integration, no new Apps Script deployment required if existing endpoints are compatible. Holiday-aware recurrence, unified reminder sending and cross-project compilation still require further work and live testing.
