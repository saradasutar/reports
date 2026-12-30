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
assert.match(html, /function tableDashboard\(/, 'dashboard renderer must remain present');
assert.ok(html.includes('Office & Division Manager'), 'office manager must be visible as a dashboard tab');
assert.ok(html.includes('function officeManager('), 'office directory manager must be available');
assert.ok(html.includes('function addOffice(') && html.includes('function addDivision('), 'manager must support adding offices and divisions');
assert.ok(html.includes('function renameOffice(') && html.includes('function saveDivision('), 'manager must support renaming offices and divisions');
assert.ok(html.includes('function moveOffice(') && html.includes('function moveDivision('), 'manager must support reordering offices and divisions');
assert.ok(html.includes('function removeOffice(') && html.includes('function removeDivision('), 'manager must support removing unused offices and divisions');
assert.ok(html.includes('SE Mysore|HQ|EE Mysore|EE(E) Mysore|EE Challakere|EE Mangalore|EE(C) Kalaburagi'), 'EE(C) Kalaburagi must be configured under SE Mysore');
assert.ok(html.includes('SE Hubli|HQ|EE(C) Hubli|EE(E) Hubli'), 'EE(C) Kalaburagi must no longer be under SE Hubli');
assert.ok(html.includes('function applyKalaburagiCorrection('), 'existing draft must have a one-click Kalaburagi directory correction');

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
    "'SE Mysore|HQ|EE Mysore|EE(E) Mysore|EE Challakere|EE Mangalore|EE(C) Kalaburagi'," +
    "'SE Hubli|HQ|EE(C) Hubli|EE(E) Hubli'" +
  "]}};" +
  "const names=c=>c.units.map(x=>x.split('|')[0]);" +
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
assert.ok(parser.pdfDivisionAliases('SE Mysore','EE(C) Kalaburagi').includes('EE Kalaburagi'));
console.log('RTI & PG auto-import regression tests: six CPWD office/title templates, wrapped IDs, dates and appeal category passed.');
console.log('RTI & PG pendency page: JavaScript syntax, spaced registration IDs and extraction fallback checks passed.');
