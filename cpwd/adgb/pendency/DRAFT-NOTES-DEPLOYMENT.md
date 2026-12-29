# ADG(B) pendency: notes and private draft revisions

## Dashboard

- Optional 160-character case notes in the sixth tab-separated input column, PDF import review cards, and individual case editor.
- Office notes are optional. Direct office-wise PDF and JPEG have an A4 portrait table with a separate wrapped Notes column. Receipt/review dates and age/priority remain stacked. Office notes appear in the corresponding office's section header.
- Notes are not included in executive dashboards or WhatsApp captions. WhatsApp office-wise attachments exclude notes by default; the admin may opt in.
- The dashboard only sends drafts to the private spreadsheet after a successful authenticated draft capability check. It does not use public browser storage or mark drafts as published.
- Five-column case data remains compatible with existing published reports; notes are separate metadata.

## Important: deploy the correct backend

The GitHub Pages dashboard calls the existing ADG(B) master Apps Script web app action `adminPendencySnapshots`. GitHub Pages cannot deploy or modify the separately hosted Apps Script web app.

### Master ADG(B) backend (existing web app)

1. Back up the **current deployed master Apps Script source** and its existing private spreadsheet. Do not replace the master project with this directory's small standalone `Code.gs`.
2. In the existing Apps Script project, add **only** `PendencyDraftStorage.gs` as a separate script file.
3. In the *existing* `adminPendencySnapshots` handler, keep its administrator/session authorization exactly as it is. After successful authorization and resolution of the same private Spreadsheet object used for existing snapshots, route only the three new operations:
   ```js
   // Inside the authenticated handler. Adapt variable names to the existing code.
   if (['draftRead', 'draftSave', 'draftGet'].includes(payload.operation)) {
     return pendencyDraftRequest_(book, payload.operation, payload, false);
   }
   ```
   Preserve the handler's existing JSON response wrapper if applicable; do not add an unauthenticated handler or change the access model. The final argument is **false** until publication support has been adapted below.
4. For the existing publish operation, keep all existing office/category verification, version checks, and access checks. Normalize validated draft fields with `normalizePendencyDraft_(data, todayISO)`, add back the existing verified office/category fields, and persist the entire normalized object, including `caseNotes`, `officeNotes`, and `printNotes`. Preserve these fields when returning snapshots. Change any duplicate registration validation to **category + uppercase registration**, not registration alone. Only once this is implemented, pass **true** as the fourth argument to the new draft operation route. The dashboard deliberately blocks publication of annotated reports until the backend advertises this support. Unannotated publication is unchanged.
5. Save, test with synthetic data, create a new version, and edit the **existing web app deployment** (keep the same URL and authorization policy). Do not replace existing published spreadsheet tabs or make any sheet public.

The draft module creates `Pendency_Draft_Revisions_v1` only on the first successful draft save. It uses an independent monotonic revision number, script lock, idempotent retries, and immutable revisions. It rejects stale edits and validates both row identities and notes. Large structured reports are stored in safe JSON chunks across cells; no PDF/JPEG files or source PDF bytes are stored. Read the latest 30 revision summaries and restore any listed revision into the editor. Retain the existing private sheet access controls.

### Standalone bound-spreadsheet version

If using the dedicated bound spreadsheet rather than the ADG(B) master, the updated **Code.gs** in this directory includes the draft module, bound `pendencyDraftApi` function, and publication note validation. Use that complete file and the updated index HTML in the dedicated private bound project. Do **not** also copy the separate module into that project because it would duplicate definitions. This is not a replacement for the master ADG(B) backend.

## Smoke test

- Open portal as administrator. Check storage should succeed and indicate no draft or the latest saved revision.
- Generate a report with a short note, a long wrapping note and an office note. Check the A4 portrait PDF/JPEG, review date, urgency and scope.
- Change a note and regenerate; a new draft revision should appear. Unchanged regeneration must not create duplicate revisions. Restore an older revision and verify values.
- Try editing from two sessions. A stale revision must not overwrite the later draft.
- Verify the published history has not changed from draft operations. Verify an annotated publication returns the notes exactly, after enabling publicationNotes.
- Check public/demo mode and WhatsApp summary: neither should reveal private drafts or notes.
- Verify the master web app deployment in the administrator session; GitHub deployment alone does not activate Sheet autosave.
