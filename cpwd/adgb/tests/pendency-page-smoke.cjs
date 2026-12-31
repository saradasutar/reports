'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const htmlPath = path.join(__dirname, '..', 'pendency', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const scripts = Array.from(html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/gi));

assert.ok(scripts.length > 0, 'RTI & PG page must contain its application script');
for (const [index, match] of scripts.entries()) {
  assert.ok(match[1].trim(), `inline script ${index + 1} must not be empty`);
  assert.doesNotThrow(() => new Function(match[1]), `inline script ${index + 1} must parse`);
}
assert.match(html, /function startPortal\(/, 'administrator portal startup must remain present');
assert.match(html, /Promise\.all\(\[loadSharedDirectory\(\),requestReport\('read'\)\]\)/, 'shared directory and published report history must load in parallel');
assert.match(html, /Promise\.all\(\[[\s\S]*?directoryJsonp\('ipDirectoryBootstrap'[\s\S]*?directoryJsonp\('ipOfficerRegisterList'/, 'directory and authority lookups must run in parallel');
assert.match(html, /if\(portalMode&&connected&&\(n===2\|\|n===3\)&&draftState==='idle'\)void initDraftStorage\(\)/, 'private draft storage must load only when the editor or history is opened');
assert.doesNotMatch(html, /connected=true;busy=false;initDraftStorage\(\)/, 'initial dashboard render must not wait for draft storage');

assert.match(html, /function tableDashboard\(/, 'dashboard renderer must remain present');
assert.ok(html.includes('../office-directory.html'), 'RTI & PG must link to the portal-wide Office & Division Directory');
assert.ok(!html.includes('Office & Division Manager\'].map'), 'RTI & PG must not expose a separate local office manager');
assert.ok(!html.includes('function officeManager('), 'RTI-local office manager must be removed in favour of the shared master');
assert.ok(html.includes('SE Mysore|HQ|EE Mysore|EE(E) Mysore|EE Challakere|EE Mangalore'), 'SE Mysore must not include EE(C) Kalaburagi');
assert.ok(html.includes('SE Hubli|HQ|EE(C) Hubli|EE(E) Hubli|EE(C) Kalaburagi'), 'EE(C) Kalaburagi must be configured under SE Hubli');
assert.ok(html.includes('SE Hubli|HQ|EE(C) Hubli|EE(E) Hubli|EE(C) Kalaburagi'), 'RTI parser defaults must keep Kalaburagi under SE Hubli');

const referenceSource = scripts[0][1].match(/function pdfReferences\(s\)\{[\s\S]*?\n\}/);
assert.ok(referenceSource, 'PDF registration-number matcher must be present');
const pdfReferences = new Function('return (' + referenceSource[0] + ')')();
assert.deepEqual(pdfReferences('CPWD / R / 2026 / 001234'), ['CPWD/R/2026/001234']);
assert.deepEqual(pdfReferences('RTI / 2026 / 001234'), ['RTI/2026/001234']);
assert.deepEqual(pdfReferences('Received on 30 / 12 / 2026'), []);

assert.match(html, /Show extracted text|Show extracted text|Show extracted PDF text/i, 'unrecognised PDF pages must expose local extracted text');
assert.match(html, /pdfImportNeedsConfirmation/, 'PDF batches with no extracted case rows must be tracked');
assert.match(html, /At least one selected PDF did not produce individual case rows/, 'publishing must warn before accepting an unverified zero-case PDF batch');

assert.match(html, /acceptPDF\(undefined,true\)/, 'recognised PDF records must be accepted automatically on upload');
assert.match(html, /setTimeout\(\(\)=>stagePDF\(\),0\)/, 'selecting PDF files must automatically start extraction');
assert.match(html, /Current draft · /, 'entry screen must display updated draft office totals');

const script = scripts[0][1];
const workflowSteps = [
  '1 · Generate draft &amp; preview',
  'Step 3 · Verify the report',
  '2 · Generate final copy',
  '3 · Publish verified snapshot'
].map(label => html.indexOf(label));
assert.ok(workflowSteps.every(index => index >= 0), 'draft generation, verification, final-copy and publication controls must all be visible');
assert.ok(workflowSteps.every((index, i) => i === 0 || workflowSteps[i - 1] < index), 'draft generation must precede verification, final-copy generation and publication');
assert.match(script, /function showGeneratedPDF\(p\)/, 'first-stage PDF output must be generated as a reviewable preview');
assert.match(script, /function showGeneratedJPEGs\(files\)/, 'first-stage JPEG output must generate reviewable page previews');
assert.ok(html.indexOf('id="mainDownload"')>html.indexOf('id="mainShare"')&&html.indexOf('id="mainDownload"')-html.indexOf('id="mainShare"')<500&&html.includes('onclick="jpg()"'), 'RTI & PG summary must expose Download JPEG beside Share JPEG and use the download routine');
assert.match(html, /\$\('mainDownload'\)\.hidden=single/, 'summary download must be hidden when a single-office text reminder is selected');
assert.match(html, /\$\('mainDownload'\)\.hidden=active\|\|!group/, 'summary download must be hidden in case-list-only mode');
assert.match(html, /\$\('mainDownload'\),\$\('sendFiles'\)/, 'summary download must be enabled only after the image preview is prepared');

assert.match(html, /id="reviewStep" hidden/, 'manual verification must remain hidden until the generated output is ready');
assert.match(script, /step\.open=true/, 'review checklist should open automatically after the draft output is generated');
assert.match(script, /function draftGenerationFingerprint\(d\)/, 'the exact data/layout used for output generation must be fingerprinted');
assert.match(script, /async function loadSharedDirectory\(\)/, 'RTI & PG must load offices and divisions from the portal-wide directory');
assert.match(script, /ipDirectoryBootstrap/, 'RTI & PG must use the common directory bootstrap endpoint');
assert.match(script, /function rebaseReportToDirectory\(source\)/, 'existing reports and drafts must be reconciled to current directory names');
assert.match(script, /function directoryCaseIssues\(d\)/, 'inactive or missing directory assignments must be detected');
assert.match(script, /directoryIssues=directoryCaseIssues\(d\)/, 'publishing must block inactive or missing directory assignments');
assert.match(script, /function hasReportNotes\(d\)/, 'Notes column visibility must depend on actual case or office notes');
assert.match(script, /const noteModeFor=d=>\['inline','column','none'\]/, 'notes must support inline, separate-column and hidden display modes');
assert.match(html, /How to display optional notes/, 'the editor must offer a clear note display selector');
assert.match(html, /Bold note below each relevant case/, 'inline bold notes must be the recommended display');
assert.match(html, /Separate Notes column/, 'users must retain the separate Notes column option');
assert.match(script, /pdfPlan\(d,-1,'all',false,'details',noteModeFor\(d\)\)/, 'office-wise PDF generation must use the selected note display mode');
assert.match(script, /plan\.inlineNotes&&noteLines\[0\]/, 'PDF must display inline notes below the matching case');
assert.match(script, /p\.inlineNotes&&caseNote\(d,r\)/, 'JPEG must display inline notes below the matching case');
const noteHelpers = script.match(/function hasReportNotes\(d\)\{[\s\S]*?\n\}\nconst noteModeFor=[^\n]+\nconst printNotesFor=[^\n]+/);
assert.ok(noteHelpers, 'effective note display helpers must be available');
const noteApi = new Function(noteHelpers[0] + '; return {hasReportNotes,noteModeFor,printNotesFor};')();
assert.equal(noteApi.noteModeFor({caseNotes:[],officeNotes:[]}), 'inline', 'inline notes should be the default for new reports');
assert.equal(noteApi.noteModeFor({noteMode:'column'}), 'column', 'users must be able to select a separate Notes column');
assert.equal(noteApi.noteModeFor({noteMode:'none'}), 'none', 'users must be able to suppress notes in report output');
assert.equal(noteApi.printNotesFor({noteMode:'inline',caseNotes:[],officeNotes:[]}), false, 'empty inline notes must not create extra report lines');
assert.equal(noteApi.printNotesFor({noteMode:'column',caseNotes:[['RTI','REF-1','Checked']],officeNotes:[]}), true, 'the separate Notes column must show notes from any case category');
assert.equal(noteApi.printNotesFor({noteMode:'none',caseNotes:[['PG','PG-1','File awaited']],officeNotes:[]}), false, 'users must be able to suppress notes even when notes exist');
assert.equal(noteApi.printNotesFor({noteMode:'inline',caseNotes:[],officeNotes:[['CE(B)','Nil return checked']]}), true, 'inline office notes must be included when present');
assert.match(script, /generatedDraftSignature!==signature/, 'editing after generation must invalidate the old report preview');
assert.match(script, /if\(!generatedDraftSignature\|\|generatedDraftSignature!==draftGenerationFingerprint\(d\)\)/, 'final publication must require the current draft preview');
assert.match(script, /queueDraftSave\(d,true\);void regenerateDraft\(output\)/, 'PDF-import output generation must use the same editor preview/review sequence');
assert.doesNotMatch(script, /if\(output\)\{reportScope=exportScope;reportExportLayout=exportLayout;queueDraftSave\(d,true\);render\(\)/, 'PDF-import report generation must not navigate away from the editor before output review');
const generateStart = script.indexOf('async function regenerateDraft(output)');
const generateEnd = script.indexOf('function publish()', generateStart);
assert.ok(generateStart >= 0 && generateEnd > generateStart, 'draft generation action must remain present');
assert.doesNotMatch(script.slice(generateStart, generateEnd), /\brender\(\)\s*;/, 'generating a draft must keep the editor and review sequence in place');
const publishStart = script.indexOf('function publish()');
const publishEnd = script.indexOf('// All sharing output', publishStart);
assert.ok(publishStart >= 0 && publishEnd > publishStart, 'final publish handler must remain present');
assert.match(script.slice(publishStart, publishEnd), /Verify all five categories after inspecting the generated report/, 'verification must explicitly follow generated-output inspection');
function section(start, end) {
  const a = script.indexOf(start);
  const b = script.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'Missing parser source section: ' + start);
  return script.slice(a, b);
}
const parserCode = [
  section('const pdfNorm=', 'function pdfHas'),
  section('function pdfHas', 'function pdfOfficeAliases'),
  section('function pdfDivisionAliases', 'function pdfAssignment'),
  section('function pdfReferences', 'function pdfColumns'),
  section('function pdfDate(s)', '// Match only configured offices'),
  section('function pdfDateChecked', 'function pdfDeskDates'),
  section('function pdfDocumentContext', 'function pdfCases'),
  section('function pdfCases', 'function pdfOptions')
].join('\n');
const parser = new Function(
  "const labels=['RTI','RTI Appeal','PG','PG Appeal','Physical PG Appeal'];" +
  "const draft={cfg:{units:[" +
    "'ADG(B)|Admin|QA'," +
    "'CE(B)|HQ|D1|D2|D3|D4|HORT|ED1|ED2'," +
    "'CE(HAL)|HQ|HALPD-I|HALPD-II|HALPD-III|HALPED'," +
    "'SE&PD|HQ|PD1|PD2|PED'," +
    "'SE Mysore|HQ|EE Mysore|EE(E) Mysore|EE Challakere|EE Mangalore'," +
    "'SE Hubli|HQ|EE(C) Hubli|EE(E) Hubli|EE(C) Kalaburagi'" +
  "]}};" +
  "const names=c=>c.units.map(x=>x.split('|')[0]);" +
  "const directoryParentForName=()=>null;const directoryChildForName=()=>null;const directoryChildAliases=()=>[];" +
  "const pdfDivs=office=>draft.cfg.units.find(u=>u.split('|')[0]===office)?.split('|').slice(1)||[];" +
  parserCode +
  "return {pdfDocumentContext,pdfCases,pdfDivisionAliases};"
)();
function page(title, prefix, continuation, receipt='11/10/2026') {
  return [
    {y:790,cells:[{x:50,s:title}],text:title},
    {y:760,cells:[
      {x:56,s:'S.No.'},{x:101,s:'Registration'},{x:179,s:'Requester'},
      {x:258,s:'Received'},{x:322,s:'Pending'}
    ],text:'S.No. Registration Requester Received Pending'},
    {y:723,cells:[{x:101,s:prefix}],text:prefix},
    {y:717,cells:[
      {x:56,s:'1'},{x:179,s:'Test Applicant'},{x:258,s:receipt},{x:322,s:'CPIO'}
    ],text:'1 Test Applicant '+receipt+' CPIO'},
    {y:711,cells:[{x:101,s:continuation}],text:continuation}
  ];
}
const cases = [
  ['List of Total Request(s) Pending with CE-Bangalore-HQ-Test as on 30/12/2026','CPWDB/R/','E/26/00001','CE(B)','HQ','RTI'],
  ['List of Total Request(s) Pending with CE-Bangalore-D2-Test as on 30/12/2026','CPWDB/R/','P/26/00002','CE(B)','D2','RTI'],
  ['List of Total Request(s) Pending with CE-Bangalore-ED2-Test as on 30/12/2026','CPWDB/R/','E/26/00003','CE(B)','ED2','RTI'],
  ['List of Total Request(s) Pending with SE & PD- Bangalore- PD1-Test as on 30/12/2026','CPWDB/R/','E/26/00004','SE&PD','PD1','RTI'],
  ['List of Total Request(s) Pending with SE-Mysore-Raichur-Test as on 30/12/2026','CPWDB/R/','E/26/00005','SE Mysore','','RTI'],
  ['List of Total Appeal(s) Pending with SE-Hubli-FAA as on 30/12/2026','CPWDB/A/','E/26/00006','SE Hubli','','RTI Appeal']
];
for (const [title,prefix,tail,office,division,category] of cases) {
  const rows=parser.pdfCases(page(title,prefix,tail));
  assert.equal(rows.length,1,'Expected one extracted row for '+title);
  assert.deepEqual(rows[0].slice(0,5),[office,division,category,prefix+tail,'2026-10-11']);
}
assert.ok(parser.pdfDivisionAliases('SE Hubli','EE(C) Kalaburagi').includes('EE Kalaburagi'));
console.log('RTI & PG auto-import regression tests: six CPWD office/title templates, wrapped IDs, dates and appeal category passed.');
console.log('RTI & PG pendency page: JavaScript syntax, spaced registration IDs and extraction fallback checks passed.');
