const fs = require('node:fs');
const assert = require('node:assert/strict');

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('adgb-8cpc-consolidated.js', 'utf8');
const sharedHtml = fs.readFileSync('8cpc-shared.html', 'utf8');
const shared = fs.readFileSync('8cpc-shared.js', 'utf8');
const admin = fs.readFileSync('8cpc.html', 'utf8');

function count(source, pattern) {
  return (source.match(pattern) || []).length;
}

assert.equal(count(html, /id="adgb8cpcConsolidated"/g), 1, 'The consolidated panel must exist exactly once.');
assert(html.indexOf('id="adgb8cpcConsolidated"') < html.indexOf('<section id="adgbControlPanel"'), 'The consolidated panel must remain outside the hidden Admin Control Centre.');
for (const id of ['adgb8cpcLoad', 'adgb8cpcExport', 'adgb8cpcFieldGuide', 'adgb8cpcPrint', 'adgb8cpcResult', 'adgb8cpcQuality', 'adgb8cpcStatus']) {
  assert.equal(count(html, new RegExp('id="' + id + '"', 'g')), 1, 'Expected exactly one ' + id + ' control.');
}
const consolidatedAssets=[...html.matchAll(/<script\b[^>]*src="adgb-8cpc-consolidated\.js\?v=(\d+\.\d+\.\d+)"/g)];
assert.equal(consolidatedAssets.length,1,'Exactly one versioned consolidated script must load.');
assert(app.trim().length>1000,'The referenced consolidated asset must exist and contain application code.');
new Function(app);
assert.match(app, /const ANNEXURES=\['L','N','O','P','Q','R'\]/, 'All six annexures must load in the prescribed order.');
assert.match(app, /cpcSharedCentralCompilation/, 'Compilation must use the existing authenticated central backend action.');
assert.match(app, /adgbPortalSessionTokenV1512/, 'Compilation must use the portal session key.');
assert.match(app, /function renderRecord[\s\S]*class="groups"[\s\S]*class="compiled-value/, 'Read-only compilation must preserve form-style field groups and values.');
assert.match(app, /No saved records for this annexure\. No values have been inferred or filled\./, 'Empty annexures must not create phantom records.');
assert.match(app, /Mandatory-field completeness/, 'The quality panel must measure mandatory-field completeness.');
assert.match(app, /Potential duplicate rows/, 'The quality panel must flag potential duplicates.');
{
 const vm=require('node:vm'),box={};vm.createContext(box);
 const start=app.indexOf('function qualitySummary('),end=app.indexOf('function renderQuality(',start);
 assert(start>=0&&end>start);
 vm.runInContext(app.slice(start,end),box);
 const fields=[{key:'amount',type:'number',required:true},{key:'category',type:'select',options:['A','B']}];
 const a={parentOffice:'Office A',subOffice:'Unit 1',amount:0,category:'A'};
 const q=box.qualitySummary([{annexure:'L',fields,records:[a,{...a},{...a,parentOffice:'Office B'},{...a,subOffice:'Unit 2'},{amount:0,category:'A'},{parentOffice:'Office A',amount:'',category:'X'},{parentOffice:'Office A',amount:-1,category:'B'}]},{annexure:'N',fields,records:[]},{annexure:'O',fields,records:[a]}]);
 assert.equal(q.records,8);assert.equal(q.duplicates,1);assert.equal(q.unattributed,1);assert.equal(q.emptyAnnexures,1);assert.equal(q.units,4);assert.equal(q.requiredMissing,1);assert.equal(q.numericInvalid,1);assert.equal(q.selectInvalid,1);assert.equal(q.completeness,88);
 console.log('V50 compilation quality checks passed.');
}

assert.match(app, /function exportCsv/, 'Detailed CSV export must be present.');
assert.match(app, /function exportFieldGuide/, 'Official field-guide export must be present.');
assert.match(app, /function printReport/, 'Complete PDF print action must be present.');
assert.match(app, /if\(\/\^\[\\u0000-\\u0020\]\*\[=\+\\-@\]\/\.test\(s\)\)/, 'CSV formula protection must be present.');
assert.match(shared, /function updateSharedQuality/, 'The shared entry link must show live completeness feedback.');
assert.match(shared, /action:submit\?'cpcSharedSubmit':'cpcSharedSaveDraft'/, 'Shared entry must support formal submission separately from autosave.');
assert.match(shared, /data-action="shared-save"/, 'Shared annexures provide Save now without requiring verification.');
assert.doesNotMatch(shared, />Submit for review<\/button>/, 'CPC shared forms must not require a separate review action.');
assert.match(shared, /if\(sharedSaveTimers\[a\]\)\{clearTimeout\(sharedSaveTimers\[a\]\);delete sharedSaveTimers\[a\];\}/, 'Any explicit save cancels its pending autosave timer before sending data.');
assert.match(shared, /sharedSaveAgain\[a\]=\{silent:silent,submit:submit,allowEmpty:allowEmpty\}/, 'A submission queued behind an in-flight save must retain its submit intent.');
assert.match(shared, /saveSharedAnnexure\(a,!!again\.submit,!!again\.silent,!!again\.allowEmpty\)/, 'Queued saves must replay with their original action and flags.');
assert.match(shared, /function getOfficialSharedFields\(fields,annexureId\)[\s\S]*annexureId==='P'\?visible\.filter\(f=>\['city5_position','city5_hra'\]/, 'Shared entry, print and compilation must show only Bengaluru HRA-X fields for Karnataka.');
assert.match(shared, /Person in Position in Bengaluru \(11\)/, 'Shared Annexure P must retain official Bengaluru column 11.');
assert.match(shared, /No\. of Person drawing HRA in Bengaluru \(12\)/, 'Shared Annexure P must retain official Bengaluru column 12.');
const portalIndex = fs.readFileSync('index.html', 'utf8');
const fallbackOfficeBlock = portalIndex.match(/const FALLBACK_OFFICES=\[([\s\S]*?)\];/);
assert(fallbackOfficeBlock, 'Portal fallback office registry must exist.');
const fallbackOfficeIds = [...fallbackOfficeBlock[1].matchAll(/id:'([^']+)'/g)].map(x => x[1]);
assert.deepEqual(fallbackOfficeIds, ['CEB','CEHAL','SEPD','SEMYSORE','SEHUBLI'], 'The currently published portal fallback registry must retain its five configured office IDs in order.');
assert.match(admin, /\['L','N','O','P','Q','R'\]/, 'Admin compilation and complete export must retain all six annexures.');
assert.match(admin, /parentOfficeId:selectedOffice==='ALL'\?'':selectedOffice/, 'Admin compilation must send the selected office scope to the authenticated backend.');
assert.match(admin, /if\(state\.boot\?\.user\?\.role!=='ADMIN'\)/, 'All-office Excel export must be restricted to administrators.');
assert.match(shared, /aria-required="true"/, 'Required fields must be exposed to assistive technology.');
assert.match(sharedHtml, /\.shared-quality-status\.quality-review/, 'The shared-link quality state must be styled.');
assert.match(sharedHtml, /\.entry-main-tab\[data-entry-tab="compilation"\]\.active[\s\S]*linear-gradient/, 'The Compilation tab must have a distinct high-visibility active colour.');
assert.match(sharedHtml, /\.entry-main-tab\[data-entry-tab="data"\][\s\S]*linear-gradient/, 'The Data Entry tab must have a distinct high-visibility colour.');
assert.match(html, /adgb8cpc-signatures/, 'The print report must include verification/signature fields.');


const adminScript = [...admin.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x => x[1]).filter(x => x.trim());
assert(adminScript.length > 0, 'Administrator form script must be present.');
for (const source of adminScript) new Function(source);
assert.match(admin, /const chunks=\[fs\.slice\(0,9\),fs\.slice\(9,18\)\]/, 'Annexure N must print official 9 + 9 data-column pages.');
assert(admin.includes('Annexure Q — Karnataka'), 'Authenticated print must use Karnataka-only Annexure Q.');
assert(admin.includes('Karnataka Mysuru (44)') && admin.includes('Karnataka (Sum of Column (44) to (49)) (50)'), 'Official Karnataka column numbers must be retained.');
assert.match(admin, /No\. of Employees ≥30 Years\\' Qualifying Service \(11\)/, 'Annexure R must include the inclusive 30-years-or-more threshold.');
assert(shared.includes('<th>HRA-X cities</th>'), 'Annexure P must retain the official first-column heading.');
assert(admin.includes("['payLevel','city5_position','city5_hra']"), 'Annexure P must retain the pay-level key and only Bengaluru count fields.');
assert.match(admin, /Person in Position in Bengaluru \(11\)/, 'Annexure P must preserve official Bengaluru column 11.');
assert.match(admin, /No\. of Person drawing HRA in Bengaluru \(12\)/, 'Annexure P must preserve official Bengaluru column 12.');
assert.match(admin, /Karnataka-only view: Bengaluru is the Karnataka HRA-X city/, 'Annexure P must explain why non-Karnataka HRA-X cities are excluded.');
assert.doesNotMatch(admin, /<th>No\. of '\+escv\(f\.label\)/, 'Annexure O must not duplicate the No. of prefix.');
assert.match(shared, /const chunks=\[cols\.slice\(0,9\),cols\.slice\(9,18\)\]/, 'Shared Annexure N must follow the official 9 + 9 data-column pages.');
assert.match(shared, /allLocations\.indexOf\(loc\)\+1/, 'Shared Annexure Q must preserve original PDF location column numbers.');
assert.match(shared, /adgbCityPatterns\[name\.toLowerCase\(\)\]\?\.test\(v\)/, 'Annexure Q city matching must safely handle an unrecognised city-pattern key.');
assert.match(shared, /mangalore:\/mangalore\|mangaluru\/i/, 'Annexure Q must recognise Mangalore and Mangaluru.');
assert.match(shared, /kalaburgi:\/kalaburgi\|kalaburagi\|gulbarga\/i/, 'Annexure Q must recognise Kalaburgi variants.');
assert.match(shared, /Annexure Q \(cont\.\)/, 'Shared Annexure Q must retain the continuation sheet.');
assert.match(shared, /No\. of Employees ≥30 Years\\' Qualifying Service \(11\)/, 'Shared Annexure R must use the official inclusive 30-years-or-more threshold.');


assert.match(admin, /function xlsxZipStore\(files\)/, 'The Excel export must package a genuine Open XML ZIP workbook.');
assert.match(admin, /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/, 'The workbook must use the official XLSX MIME type.');
assert.match(admin, /ADGB_8CPC_All_Six_Annexures_Official\.xlsx/, 'The consolidated workbook must be downloaded with an .xlsx extension.');
assert.doesNotMatch(admin, /ADGB_8CPC_All_Six_Annexures_Consolidated\.xls['"]/, 'The old XML Spreadsheet .xls export must not remain.');
assert.match(admin, /function printCompilation\(\)\{\s*if\(!state\.compile\|\|!state\.boot\?\.user\)return;/, 'Print requires authenticated state but permits empty records.');
assert.doesNotMatch(admin, /function printCompilation\(\)\{if\(!state\.compile\|\|!state\.compile\.records\?\.length\)/, 'Printing must not be blocked when an annexure has no saved rows.');
assert.match(admin, /Designation: <span class="designation-blank"><\/span>/, 'The printed designation field must remain blank for manual completion.');
assert.match(shared,/CPCWorkflowUI\.signature\(/,'Shared office print copies use the common signature helper.');
assert.match(fs.readFileSync('cpc-workflow-ui.js','utf8'),/Designation: <span class="designation-blank"><\/span>/,'Common signature leaves designation blank.');
assert(admin.includes("pages.push(makePage(table(th,tr,'matrix'),'Annexure Q — Karnataka'))"), 'Blank Karnataka Q must still render all pay-level rows.');

// Execute the XLSX package builder with six synthetic annexures and inspect the ZIP entries.
const vm = require('node:vm');
const builderStart = admin.indexOf('function xmlEscape(');
const builderEnd = admin.indexOf('async function exportAllAnnexuresExcel()', builderStart);
assert(builderStart >= 0 && builderEnd > builderStart, 'XLSX builder source must be available for a runtime package test.');
const builderContext = {
  TextEncoder, DataView, Uint8Array,
  buildCompilationTotals: () => [{ payLevel: 'Level 1', amount: 12 }]
};
const officialLabelsStart=admin.indexOf('const OFFICIAL_FIELD_LABELS');
const officialLabelsEnd=admin.indexOf('};',officialLabelsStart)+2;
vm.runInNewContext(admin.slice(officialLabelsStart,officialLabelsEnd)+'\n'+admin.slice(builderStart, builderEnd), builderContext);
const sampleResults = ['L','N','O','P','Q','R'].map(annexure => ({
  annexure,
  fields: [{ key: 'amount', label: 'Amount', type: 'number' },{key:'label',label:'Description',type:'text'}],
  records: [{ parentOffice: 'ADG(B)', subOffice: 'Bengaluru', amount: 12,label:'Pay Level 12 & <office> – Karnataka'}, {parentOffice:'CE(B)',subOffice:'Unit 2',amount:0,label:'=1+1'}, {parentOffice:'CE(B)',subOffice:'Unit 3',amount:'',label:'blank'}]
}));
const xlsxBytes = builderContext.buildAllAnnexuresExcelWorkbook(sampleResults,false);
assert.equal(xlsxBytes[0], 0x50, 'XLSX archive must start with ZIP signature P.');
assert.equal(xlsxBytes[1], 0x4b, 'XLSX archive must start with ZIP signature K.');
let zipOffset = 0;
const zipEntries = new Map();
while (zipOffset + 30 < xlsxBytes.length) {
  const view = new DataView(xlsxBytes.buffer, xlsxBytes.byteOffset + zipOffset);
  if (view.getUint32(0, true) !== 0x04034b50) break;
  const nameLength = view.getUint16(26, true), extraLength = view.getUint16(28, true);
  const size = view.getUint32(18, true);
  const name = new TextDecoder().decode(xlsxBytes.slice(zipOffset + 30, zipOffset + 30 + nameLength));
  const dataStart = zipOffset + 30 + nameLength + extraLength;
  zipEntries.set(name, new TextDecoder().decode(xlsxBytes.slice(dataStart, dataStart + size)));
  zipOffset = dataStart + size;
}
assert(zipEntries.has('[Content_Types].xml'), 'XLSX must contain its content-type manifest.');
assert(zipEntries.has('xl/workbook.xml'), 'XLSX must contain a workbook definition.');
assert(zipEntries.has('xl/styles.xml'), 'XLSX must contain workbook styles.');
for (let i = 1; i <= 6; i++) assert(zipEntries.has('xl/worksheets/sheet' + i + '.xml'), 'XLSX must contain worksheet ' + i + '.');
assert.match(zipEntries.get('xl/workbook.xml'), /Annexure L[\s\S]*Annexure R/, 'XLSX workbook must contain all six annexure tabs in order.');
assert.match(zipEntries.get('xl/worksheets/sheet1.xml'), /Parent Office/, 'XLSX worksheets must preserve office grouping columns.');
assert.equal(builderContext.xmlEscape('ADG(B) 2026 & <Office>'), 'ADG(B) 2026 &amp; &lt;Office&gt;', 'Production XML escaping must preserve valid letters and digits.');
assert.equal(builderContext.xmlEscape('A\u0000B\u000BC\uFFFE'), 'ABC', 'Invalid XML characters must be removed.');
assert.match(zipEntries.get('xl/workbook.xml'), /<bookViews><workbookView activeTab="0"\/><\/bookViews><sheets>/, 'Frozen worksheet panes require a workbook view.');
for(let i=1;i<=6;i++){
 const xml=zipEntries.get('xl/worksheets/sheet'+i+'.xml');
 assert(xml.indexOf('</sheetData>')<xml.indexOf('<autoFilter')&&xml.indexOf('<autoFilter')<xml.indexOf('<mergeCells'), 'Worksheet child element sequence must follow Open XML schema.');
 assert.match(xml, /Pay Level 12 &amp; &lt;office&gt; – Karnataka/, 'Valid Unicode and labels must be preserved.');
 assert.match(xml, /<c r="D6" t="n"><v>12<\/v><\/c>/);
 assert.match(xml, /<c r="D7" t="n"><v>0<\/v><\/c>/);
 assert.match(xml, /<c r="D8"\/>/);
 assert.match(xml, /<c r="E7" t="inlineStr"><is><t xml:space="preserve">=1\+1<\/t>/,'Formula-like text must remain literal text.');
}
if(process.env.CPC_XLSX_TEST_FILE)fs.writeFileSync(process.env.CPC_XLSX_TEST_FILE,xlsxBytes);


console.log('8th CPC portal validation passed: placement, six-annexure integration, session handling, form-style compilation, quality checks, exports, print layout and shared-entry validation.');

assert.match(shared, /Official: verified only/, 'Administrator must have a separate official verified-only compilation action.');
assert.match(shared, /Monitoring: all statuses/, 'Administrator must retain an all-status monitoring compilation action.');
assert.match(shared, /verifiedOnly\}/, 'Compilation requests must pass the explicit verified-only filter to the backend.');
assert.match(shared, /submissionStatus\|\|'LIVE'/, 'Monitoring compilation must expose each submission status.');
assert.match(shared, /OFFICIAL VERIFIED COMPILATION/, 'Verified-only reports must be explicitly labelled as official verified compilation.');
assert.match(shared, /No \'\+\(verifiedOnly\?\'verified\':\'saved\'\)\+\' records/, 'Empty annexures must retain printable headings in verified-only mode.');

assert.match(shared, /statusTag\(r\.status\|\|'LIVE'\)/, 'Central submissions dashboard must display the actual backend workflow status, not a hard-coded LIVE label.');
assert.match(shared, /<th>Submitted At<\/th>/, 'Central submissions dashboard must show the formal submission timestamp.');

assert.match(shared, /Previous parent-office review/, 'Sub-office entry must retain and display the previous parent-office review remark after return/edit/resubmission.');
assert.match(shared, /Status: '\+esc\(status\)/, 'Sub-office annexure heading must show the actual workflow status.');

assert(shared.includes("name:'Karnataka Mysuru (44)',short:'Mysuru',no:44"), 'Annexure Q must preserve the full official PDF heading for column 44.');
assert(shared.includes("name:'Karnataka (Sum of Column (44) to (49)) (50)',short:'Karnataka Total',no:50"), 'Annexure Q must preserve the full official PDF heading for column 50.');
assert.match(shared, /renderSharedQGrid\(rows\)/,'Annexure Q entry must use the Karnataka matrix, not generic location records.');
assert.match(shared, /data-q-level.*data-q-location/,'Annexure Q matrix cells must save Pay Level and location together.');

assert.match(shared, /raw=String\(r\.employeesDrawingHra\?\?''\)\.trim\(\)/, 'Blank legacy Annexure Q counts must remain blank, not be coerced to zero.');
assert.match(shared, /a==='N'\|\|a==='Q'\|\|a==='P'\?'':/, 'Annexures N, P and Q matrix forms must not show the generic Add Record action.');

assert.match(shared, /<th>Latest review remark<\/th>/, 'Monitoring compilation must display the latest parent-office review remark.');
assert.match(shared, /<th>Version<\/th>/, 'Monitoring compilation must display the submission version.');
assert.match(shared, /<th>Submitted at<\/th>/, 'Monitoring compilation must display the formal submission timestamp.');
assert.match(shared, /<th>Latest Review Remark<\/th>/, 'Printed monitoring compilation must include the latest review remark.');

assert.match(shared, /@page\{size:A4 landscape;margin:10mm\}/, 'The six-annexure compilation print view must use compact A4 landscape pages.');

assert.match(shared, /data-action=\"view-audit-history\"/, 'Central administrator submissions must provide an audit-history action.');
assert.match(shared, /action:'cpcSharedAuditHistory'/, 'Audit-history viewer must call the dedicated backend action.');
assert.match(shared, /chronological record of saves, submissions and parent-office decisions/, 'Audit-history panel must explain the event timeline.');

assert(shared.includes("name:'Karnataka Mysuru (44)',short:'Mysuru',no:44"), 'Annexure Q must show the exact PDF heading for column 44.');
assert(shared.includes("name:'Karnataka Mangaluru (45)',short:'Mangaluru',no:45"), 'Annexure Q must show the exact PDF heading for column 45.');
assert(shared.includes("name:'Karnataka Kalaburagi (46)',short:'Kalaburagi',no:46"), 'Annexure Q must show the exact PDF heading for column 46.');
assert(shared.includes("name:'Karnataka Hubli-Dharwad (47)',short:'Hubli-Dharwad',no:47"), 'Annexure Q must show the exact PDF heading for column 47.');
assert(shared.includes("name:'Karnataka Belagavi (48)',short:'Belagavi',no:48"), 'Annexure Q must show the exact PDF heading for column 48.');
assert(shared.includes("name:'Karnataka Other than these cities (49)',short:'Other than these cities',no:49"), 'Annexure Q must show the exact PDF heading for column 49.');
assert(shared.includes("name:'Karnataka (Sum of Column (44) to (49)) (50)',short:'Karnataka Total',no:50"), 'Annexure Q must show the exact PDF heading for column 50.');

assert.match(shared, /function renderSharedPGrid/, 'Annexure P must render a Karnataka-specific Pay Level matrix.');
assert.match(shared, /if\(a==='P'\)\{return \[\.\.\.card\.querySelectorAll\('\[data-p-level\]\[data-p-field\]'\)\]/, 'Annexure P matrix values must serialize to the existing backend field keys.');

assert(shared.includes("label:'Person in Position in Bengaluru (11)'"), 'Annexure P must retain the exact official PDF wording for Bengaluru column 11.');
assert(shared.includes("label:'No. of Person drawing HRA in Bengaluru (12)'"), 'Annexure P must retain the exact official PDF wording for Bengaluru column 12.');
assert(shared.includes('<th>HRA-X cities</th>'), 'Annexure P must retain the official first-column heading.');
assert.match(shared, /data-p-level=.*data-p-field=/, 'Annexure P must expose editable Pay Level matrix cells.');
assert(shared.includes(`<th rowspan="2">Pay Level</th><th colspan="7">Karnataka</th></tr><tr>'+Q_KARNATAKA_COLUMNS.map(c=>'<th>'+esc(c.name)+'</th>').join('')`), 'Annexure Q must show the PDF grouped Karnataka heading and all seven individual Karnataka column headings.');
assert(shared.includes("name:'Karnataka (Sum of Column (44) to (49)) (50)'"), 'Annexure Q column 50 heading must match the PDF wording exactly.');
assert(shared.includes("function renderSharedQPrintTable(rows)"), 'Annexure Q print output must preserve the Karnataka grouped heading and columns 44–50.');
assert(shared.includes("a==='P'?renderSharedPPrintTable(collectSharedRecords('P')):a==='Q'?renderSharedQPrintTable(collectSharedRecords('Q')):renderOfficialAnnexureTable(a,rows,fields)"), 'Annexure P and Q print must use their Karnataka PDF-aligned tables.');

assert.match(shared, /function renderSharedPPrintTable\(rows\)/, 'Annexure P print must use the Karnataka Bengaluru-only PDF columns.');
assert.match(shared, /a==='P'\?renderSharedPPrintTable\(collectSharedRecords\('P'\)\)/, 'Annexure P print must not fall back to the national HRA-X city schema.');
assert.match(shared, /\(Sum of Column \(44\) to \(49\)\) \(50\)/, 'Annexure Q must print the official serial 50 total heading verbatim.');
assert(shared.includes("name:'Karnataka (Sum of Column (44) to (49)) (50)'"), 'Annexure Q must retain the full serial 50 heading rather than a grouped replacement.');

assert.match(shared, /class="q-matrix-input q-total-input" type="text" readonly/, 'Annexure Q column 50 must use the same visible input style as the other columns while remaining calculated and read-only.');
assert.match(shared, /el\.value=v===undefined\?'':String\(v\)/, 'Annexure Q column 50 must update as a visible field when source counts change.');
assert.match(shared, /function validateSharedMatrixForSubmit\(a\)/, 'Annexures P and Q must validate numeric matrix cells before formal submission.');
assert.match(shared, /if\(submit&&!validateSharedMatrixForSubmit\(a\)\)return;/, 'Invalid Annexure P/Q numeric values must block formal submission before the backend request.');
assert.match(shared, /Enter a whole number zero or greater\./, 'Matrix validation must clearly explain the permitted numeric format.');

assert.match(shared, /if\(a==='Q'&&isAdgbBengaluruWorkspace\(\)\)return renderSharedQPrintTable\(rows\);/, 'Shared O/o ADG(B) consolidated and print Q output must use the fixed Karnataka PDF columns 44–50, not the legacy national city list.');

assert.equal((shared.match(/const col=Q_KARNATAKA_COLUMNS\.find\(c=>c\.aliases\.some\(a=>a\.toLowerCase\(\)===city\.toLowerCase\(\)\)\);/g)||[]).length, 2, 'Legacy non-Karnataka locations must not be silently rolled into column 49 in either the grid or print output.');

assert.match(shared, /central&&r\.annexure==='Q'\?renderSharedQPrintTable\(rows\)/, 'Central six-annexure compilation must use the Karnataka columns 44–50 matrix for Annexure Q.');
assert.match(shared, /central&&r\.annexure==='P'\?renderSharedPPrintTable\(rows\)/, 'Central six-annexure compilation must use the Karnataka HRA city matrix for Annexure P.');
assert.match(shared, /const reportBody=specialMatrix\?/, 'Central six-annexure print must render the special Karnataka matrices instead of the legacy national city list.');

assert.match(shared, /let total=0,hasValue=false;const cells=Q_KARNATAKA_COLUMNS\.map/, 'Annexure Q print must leave column 50 blank when no city counts are entered, rather than displaying misleading zero totals.');
assert.match(shared, /hasValue\?total:''/, 'Annexure Q print total must appear only when at least one source city cell has a value.');
assert.match(shared, /official-annexure-table\.annexure-Q th:not\(:first-child\).*width:12%/, 'Annexure Q print must allocate fixed widths to all six Karnataka city columns and total column.');
assert.match(shared, /official-annexure-table\.annexure-P th:not\(:first-child\).*width:31%/, 'Annexure P print must allocate readable widths to the two Bengaluru HRA columns.');

const printStart=admin.indexOf('function printOfficialCpc(');
const printEnd=admin.indexOf('async function viewAllSixAnnexures(',printStart);
const renderPrint=new Function('esc','OFFICIAL_COLUMN_NUMBERS','OFFICIAL_FIELD_LABELS',admin.slice(printStart,printEnd)+';return printOfficialCpc;')(v=>String(v??''),{},{});
const qRows=[{payLevel:'Level 5',location:'Mysore',employeesDrawingHra:2},{payLevel:'Level 5',location:'Belagavi',employeesDrawingHra:0},{payLevel:'Level 5',location:'Other than these cities',employeesDrawingHra:3}];
const qReport=renderPrint({annexure:'Q',fields:[],records:qRows},'ADG(B) consolidated',true).pages;
assert(qReport.includes('<td>2</td><td></td><td></td><td></td><td>0</td><td>3</td><td>5</td>'),'Q total must preserve blank and explicit zero, and sum only official cells.');
assert(!qReport.includes('Gomti'),'Obsolete city headers must not reappear.');
const emptyQ=renderPrint({annexure:'Q',fields:[{key:'location'}],records:[]},'ADG(B) consolidated',true).pages;
assert(emptyQ.includes('Level 18')&&emptyQ.includes('(50)'),'Blank Q report must retain full matrix.');
assert(!emptyQ.includes('<td>0</td>'),'Blank Q report must not invent zero values.');

// Progress tracker: authorisation, missing units, explicit empty returns and duplicate headers.
const progressStart=admin.indexOf('function buildOfficeProgress(');
const progressEnd=admin.indexOf('function progressSnapshot(',progressStart);
const progressModel=new Function(admin.slice(progressStart,progressEnd)+';return buildOfficeProgress;')();
const progressBoot={user:{role:'ADMIN'},offices:[{id:'A',name:'Office A',subOffices:['Unit 1','Unit 2']},{id:'B',name:'Office B',subOffices:['Unit 1']}],access:[],submissions:[{parentOfficeId:'A',subOffice:'Unit 1',annexure:'L',rowCount:1},{parentOfficeId:'A',subOffice:'Unit 1',annexure:'N',rowCount:0},{parentOfficeId:'A',subOffice:'Unit 1',annexure:'Q',rowCount:2},{parentOfficeId:'A',subOffice:'Unit 1',annexure:'Q',rowCount:3},{parentOfficeId:'B',subOffice:'Unit 1',annexure:'O',rowCount:4},{parentOfficeId:'A',subOffice:'Historical unit',annexure:'R',rowCount:2}]};
const progressAll=progressModel(progressBoot);
assert.equal(progressAll.expected,18);
assert.equal(progressAll.saved,2);
assert.equal(progressAll.unmatched,1);
assert.deepEqual(progressAll.rows[0].cells.map(c=>c.status),['SAVED','EMPTY','PENDING','PENDING','CONFLICT','PENDING']);
const progressRestricted=progressModel({...progressBoot,user:{role:'OFFICE'},access:[{parentOfficeId:'A',subOffice:'Unit 2',accessRole:'ENTRY'}]});
assert.equal(progressRestricted.expected,6);
assert.equal(progressRestricted.saved,0);
const progressReviewer=progressModel({...progressBoot,user:{role:'OFFICE'},access:[{parentOfficeId:'B',accessRole:'REVIEWER'}]});
assert.equal(progressReviewer.expected,6);
assert.equal(progressReviewer.saved,1);
assert.equal(progressReviewer.unmatched,0);

assert.match(admin, /if\(tab==='projects'\)loadProjectWorkspace\(\)/,'Project Centre must load when opened.');
assert.match(admin, /projectFeatures=r\.features\|\|\{\}/,'Project features must be capability gated for old backends.');
assert.match(admin, /projectFormProvisionStorage/,'Dedicated project provisioning action must be available.');
assert.match(admin, /p\.status==='ARCHIVED'\?'ACTIVE':'ARCHIVED'/,'Project lifecycle must support reactivation.');
assert.match(admin, /if\(projectSaving\|\|projectLoading\)return/,'Duplicate project saves must be blocked while a save is in flight.');
assert.match(admin, /request!==projectRecordRequest\|\|\$\('pfProjectSelect'\)\.value!==p/,'Project records must not cross project selections.');
assert.match(admin, /projectId:\$\('pfProjectSelect'\)\.value,recordId:id/,'Project-specific review must use the dedicated storage identity.');
assert.match(admin, /if\(allSaved&&!projectFeatures\.allSavedExport\)return/,'Expanded export must not run against unsupported backend.');

const lStart=shared.indexOf('function consolidateEntryL('),lEnd=shared.indexOf('function entryConsolidatedTable(',lStart);
const lConsolidate=new Function(shared.slice(lStart,lEnd)+';return consolidateEntryL;')();
const lFields=['cadreName','postName','payLevel','rrYear','sanctionedStrength','inPosition','vacantOver5Years'].map(key=>({key}));
const lRows=[{cadreName:'Engineering',postName:'AE',payLevel:'Level 7',rrYear:'2020',sanctionedStrength:3,inPosition:0},{cadreName:'Engineering',postName:'AE',payLevel:'Level 7',rrYear:'2020',sanctionedStrength:4,inPosition:2},{cadreName:'Engineering',postName:'AE',payLevel:'Level 7',rrYear:'2021',sanctionedStrength:5}];
const lMerged=lConsolidate(lRows,lFields);assert.equal(lMerged.length,2);assert.equal(lMerged[0].sanctionedStrength,7);assert.equal(lMerged[0].inPosition,2);assert.equal(lMerged[0].vacantOver5Years,undefined);assert.equal(lMerged[1].sanctionedStrength,5);
assert(shared.includes("print.dataset.action=data?'shared-print-all':'entry-print-consolidated'"),'Toolbar must print the visible workspace.');
assert(shared.includes('const records=entryConsolidatedTable(a.id,rows,fields)'),'Main office print and view must share the same consolidation.');

const officialSamples=[
 {annexure:'L',fields:[],records:[{cadreName:'Engineering',postName:'AE',payLevel:'Level 7',sanctionedStrength:3,inPosition:0},{cadreName:'Engineering',postName:'AE',payLevel:'Level 7',sanctionedStrength:4,inPosition:2}]},
 {annexure:'N',fields:[],records:[{payLevel:'Level 1',r1h1_2324:2,r1h1_2425:0},{payLevel:'Level 1',r1h1_2324:3}]},
 {annexure:'O',fields:[],records:[]},
 {annexure:'P',fields:[],records:[{payLevel:'Level 1',city5_position:4,city5_hra:2,city0_hra:100}]},
 {annexure:'Q',fields:[],records:[{payLevel:'Level 1',location:'Mysuru',employeesDrawingHra:4},{payLevel:'Level 1',location:'Mysore',employeesDrawingHra:3},{payLevel:'Level 1',location:'Belagavi',employeesDrawingHra:0},{payLevel:'Level 1',location:'Other than these cities',employeesDrawingHra:2}]},
 {annexure:'R',fields:[],records:[{payLevel:'Level 1','20to30Macp1':3,'20to30Macp2':1}]}
];
const officialModel=officialSamples.map(x=>builderContext.officialExcelLayout(x));
assert.deepEqual(Array.from(officialModel,x=>x.columns.length),[32,19,12,3,8,13]);
assert.equal(officialModel[0].rows[0].sanctionedStrength,7);
assert.equal(officialModel[0].rows[0].inPosition,2);
assert.equal(officialModel[1].rows[0].r1h1_2324,5);
assert.equal(officialModel[2].rows.length,25);
assert.equal(officialModel[4].rows[0].q0,7);
assert.equal(officialModel[4].rows[0].q4,0);
assert.equal(officialModel[4].rows[0].qTotal,9);
assert.equal(officialModel[4].rows[1].qTotal,undefined);
assert(officialModel[5].columns[9].label.includes('2nd MACP (9)'));
assert(officialModel[5].columns[10].label.includes('3rd MACP (10)'));
assert.throws(()=>builderContext.officialExcelLayout({annexure:'Q',records:[{payLevel:'Level 1',location:'Unknown',employeesDrawingHra:4}]}),/unmapped/);
if(process.env.CPC_XLSX_TEST_FILE)fs.writeFileSync(process.env.CPC_XLSX_TEST_FILE.replace(/\.xlsx$/,'-official.xlsx'),builderContext.buildAllAnnexuresExcelWorkbook(officialSamples));

assert.match(shared,/generation!==sharedLoadGeneration\|\|\$\('#subOffice'\)\?\.value!==sub/,'Stale office loads must be ignored.');
assert.match(shared,/w\.office!==sub\|\|sub!==sharedOffice\|\|w\.error/,'Saves must use the loaded office identity and block unreadable forms.');
assert.match(shared,/if\(sharedBusy\(\)\)\{selector\.value=sharedOffice/,'Switching offices while a save is in flight must be blocked.');
assert.match(shared,/window\.addEventListener\('beforeunload'/,'Pending edits must warn before leaving.');

async function testSharedOfficeRace(){
 const start=shared.indexOf('async function loadOwn()'),end=shared.indexOf('function collectSharedRecords(',start);
 const factory=new Function('assert',`
  const selector={value:'Unit A'},status={},host={};
  const nodes={'#subOffice':selector,'#currentStatus':status,'#allAnnexures':host};
  let sharedLoadGeneration=0,sharedOffice='',sharedWorkspace={},sharedDirty={},rendered=[];
  const $=x=>nodes[x],ctx={schemas:{L:{}}},token='synthetic',staffMode=false;
  const requests=[];const post=payload=>new Promise(resolve=>requests.push({payload,resolve}));
  const sharedBusy=()=>false,sharedUnsaved=()=>false,confirm=()=>true,say=()=>{};
  const renderAllSharedAnnexures=()=>rendered.push(sharedWorkspace.L.office);
 `+shared.slice(start,end)+`
 return async function(){
  const a=loadOwn();selector.value='Unit B';const b=loadOwn();
  requests[1].resolve({ok:true,submission:{rows:[{cadreName:'B'}]}});await b;
  requests[0].resolve({ok:true,submission:{rows:[{cadreName:'A'}]}});await a;
  assert.deepEqual(rendered,['Unit B']);assert.equal(sharedWorkspace.L.rows[0].cadreName,'B');
 };
 `);
 await factory(assert)();
}
testSharedOfficeRace().then(()=>console.log('Shared office race simulation passed.')).catch(e=>{console.error(e);process.exitCode=1;});

assert.match(shared,/wfCall\('submitUnit'/,'Shared links must submit six annexures in one action.');
assert.match(admin,/adminWFCall\('submitUnit'/,'Authenticated entry must submit six annexures in one action.');
assert.match(sharedHtml,/cpc-workflow-ui\.js/,'Shared page must load the submission interface.');
assert.match(admin,/cpc-workflow-ui\.js/,'Administrator page must load the submission interface.');
assert.match(shared,/mode:wfMode==='LIVE_DRAFTS'\?'LIVE_DRAFTS':'OFFICIAL'/,'Shared compilation requests must distinguish drafts and submitted returns.');

assert.match(shared,/if\(ctx\.workflowEnabled!==true\)\{CPCWorkflowUI\.waiting/,'Missing or inactive backend must show a disabled submission control, not silently hide it.');
assert.match(admin,/if\(state\.boot\?\.workflowEnabled!==true\)\{CPCWorkflowUI\.waiting/,'Administrator entry must explain inactive or missing backend workflow capability.');
assert.match(shared,/if\(ctx\.workflowEnabled===true\)\{wfShowProgress\(\);\}/,'Management links must open the office progress register when active.');

assert.match(admin,/<div id="entryAnnexures"><\/div><div id="adminWFUnit"><\/div>/,'Authenticated formal submission follows all annexures.');
const annexureSubmitPlacement=/<div id="allAnnexures"><div class="notice">[^<]*<\/div><\/div><div id="wfUnit"><\/div>/;
for(const [name,next] of [['renderEntry','sharedBusy'],['renderStaffWorkspace','staffSwitchTab'],['renderManager','renderManagerSignedStatus']]){
 const start=shared.indexOf('function '+name+'('),end=shared.indexOf('function '+next+'(',start+1);
 assert(start>=0&&end>start,name+' workspace is present.');
 assert.match(shared.slice(start,end),annexureSubmitPlacement,name+' places final submission after all six annexures.');
}
const staffStart=shared.indexOf('function renderStaffWorkspace('),staffEnd=shared.indexOf('function renderStaffUnlock(',staffStart),staffWorkspace=shared.slice(staffStart,staffEnd);
for(const tab of ['entry','compile','progress'])assert(staffWorkspace.includes('data-staff-tab="'+tab+'"'),'Staff workspace retains '+tab+' tab.');
assert.match(staffWorkspace,/post\(\{action:'cpcWorkflow',operation:'progress'\}\)/,'Staff progress must query all main offices, independent of the selected source unit.');
assert.match(staffWorkspace,/post\(\{action:'cpcCompilationAll',parentOfficeId:scope,mode\}\)/,'Staff compilation must support selected main office and regional scope.');
assert.match(staffWorkspace,/entryConsolidatedTable\(a\.id,rows,fields\)/,'Staff must use the official consolidated tables.');
assert.match(staffWorkspace,/staffOpenUnit\(x\.parentId,x\.unit\)/,'Compiled records must link to source-unit entry using parent and unit identity.');
assert.match(staffWorkspace,/staffSelectionGuard\(\)/,'Staff navigation must invoke the unsaved-change guard.');
assert.match(shared.slice(shared.indexOf('function staffSelectionGuard('),staffStart),/sharedUnsaved\(\)/,'The staff navigation guard must block unsaved changes.');

assert.match(shared,/<div id="entryCompiledResult"><\/div><div id="wfParentFinal"><\/div>/,'Management formal submission follows the complete consolidated report.');
assert.match(shared,/submitAfterCompilation:true/,'Progress directs management users to compilation instead of immediately submitting.');
assert.match(admin,/submitAfterCompilation:true/,'Signed-in progress directs reviewers to the full official compilation.');
assert.match(admin,/parts\.join\(''\)\+\(canSubmit\?/,'Signed-in main-office submission appears after all six annexures.');

const workflowWindow={};
new Function('window',fs.readFileSync('cpc-workflow-ui.js','utf8'))(workflowWindow);
const workflowUI=workflowWindow.CPCWorkflowUI;
const v53WorkflowSource=fs.readFileSync('cpc-workflow-ui.js','utf8');
assert(v53WorkflowSource.includes('if(b.disabled||unitInFlight||unitComplete)return;'));
assert(v53WorkflowSource.includes('if(b.disabled||parentInFlight||parentComplete)return;'));
assert(v53WorkflowSource.includes('b.disabled=locked||unitComplete'));
assert(v53WorkflowSource.includes('Verify the current submission status before retrying.'));
assert(v53WorkflowSource.includes('Refresh and verify the submission status before retrying.'));

const readyOffice={id:'CEB',status:'PENDING',total:2,submitted:2,locked:false,orphans:[],units:[{name:'HQ',status:'SUBMITTED',eventId:'event-1'},{name:'D1',status:'SUBMITTED',eventId:'event-2'}]};
assert(workflowUI.parentReady(readyOffice),'Every unit with a valid submission event enables formal submission after review.');
assert(!workflowUI.parentReady({...readyOffice,submitted:1}),'Pending reporting units block submission.');
assert(!workflowUI.parentReady({...readyOffice,locked:true}),'Already submitted office cannot be submitted again.');
assert(!workflowUI.parentReady({...readyOffice,orphans:[{unit:'old'}]}),'Directory conflicts block submission.');
assert.notEqual(workflowUI.parentSnapshot(readyOffice),workflowUI.parentSnapshot({...readyOffice,units:[readyOffice.units[0],{...readyOffice.units[1],eventId:'new-event'}]}),'Changed submission events require a fresh consolidated review.');

assert.match(admin,/id="existingLinksTable"/,'Access Control must display the existing backend link register directly.');
assert.match(admin,/if\(tab==='access'\)\{renderAccessList\(\);loadExistingLinks\(\);\}/,'Entering Access Control reloads issued links.');
assert.match(admin,/post\('cpcAdminSharedLinksList'/,'Existing link list uses the read-only administrator register.');
assert.match(shared,/data-action="restore-existing"/,'Dedicated link control supports restoring an original token without rotating it.');
assert.equal(workflowUI.extractLinkToken('https://saradasutar.github.io/ADG-B-Report-Portal/8cpc-shared.html?t='+'a'.repeat(64)),'a'.repeat(64));
assert.equal(workflowUI.extractLinkToken('https://example.com/8cpc-shared.html?t='+'a'.repeat(64)),'');
const expiry=new Date(Date.now()+86400000).toISOString(),linkRow={status:'ACTIVE',type:'ENTRY',parentOfficeId:'CEB',expiresAt:expiry};
assert(workflowUI.linkMatches(linkRow,{ok:true,kind:'ENTRY',parentOffice:{id:'CEB'},linkExpiresAt:new Date(expiry).getTime()}),'Restoration checks parent, kind and exact active expiry.');
assert(!workflowUI.linkMatches(linkRow,{ok:true,kind:'MANAGE',parentOffice:{id:'CEB'},linkExpiresAt:new Date(expiry).getTime()}),'Management token cannot restore an entry link.');
assert(!workflowUI.linkMatches({...linkRow,status:'REVOKED'},{ok:true,kind:'ENTRY',parentOffice:{id:'CEB'},linkExpiresAt:new Date(expiry).getTime()}),'Revoked links are never restored.');


/* V18.0 presentation regression guards. No backend or official schema changes. */
const presentation18=fs.readFileSync('reporting-v18.js','utf8');
const theme18=fs.readFileSync('reporting-v18.css','utf8');
assert.match(sharedHtml,/reporting-v18\.css/,'Shared workspace loads common design.');
assert.match(admin,/reporting-v18\.css/,'Authenticated workspace loads common design.');
assert.match(sharedHtml,/reporting-v18\.js/,'Shared workspace loads presentation helper.');
assert.match(admin,/reporting-v18\.js/,'Authenticated workspace loads presentation helper.');
assert.match(presentation18,/Asia\/Kolkata/,'Header clock is explicitly IST.');
assert.match(presentation18,/adgb\.reporting\.density/,'Only presentation density preference is persisted by the helper.');
assert.match(theme18,/@media screen/,'Visual overrides are scoped to screen.');
assert.match(shared,/refreshV18AnnexureState\(\)/,'Shared navigator receives actual save state.');
assert.match(shared,/data-staff-annexure/,'Regional progress links directly to source annexures.');
assert.match(shared,/openUnit:ctx\.kind==='ENTRY'/,'Main-office progress can open source forms.');
assert.match(presentation18,/aria-label/,'Annexure navigation has accessible labels.');
console.log('V18.0 presentation regression checks passed.');


/* V18.1 — strict, atomic rectangular numeric paste validation. */
const grid181=require('../reporting-grid-v181.js');
assert.deepEqual(grid181.parseBlock('0\t12\r\n\t7\r\n'),[['0','12'],['','7']]);
assert.deepEqual(grid181.parseBlock('0002\t 3 '),[['2','3']]);
for(const invalid of ['1\t2\n3','-1\t2','1.5\t2','=SUM(A1)\t2','1,000\t2','9007199254740992\t2','1e2\t2'])assert.throws(()=>grid181.parseBlock(invalid));
assert.throws(()=>grid181.parseBlock(Array(101).fill('1').join('\n')));
const fakeGrid=Array.from({length:2},()=>Array.from({length:3},(_,i)=>({editable:i<2})));
assert.equal(grid181.planBlock(fakeGrid,0,0,[['1','0'],['','2']]).length,4);
assert.throws(()=>grid181.planBlock(fakeGrid,0,1,[['1','2']]),/locked/);
assert.throws(()=>grid181.planBlock(fakeGrid,1,0,[['1'],['2']]),/outside/);
assert.equal(grid181.planBlock(fakeGrid,0,0,[['0']])[0].value,'0');
assert.match(sharedHtml,/reporting-grid-v181\.js/);
assert.match(admin,/reporting-grid-v181\.js/);
console.log('V18.1 numeric grid validation passed.');


/* V18.2 — mutually exclusive formal status counts and attention filters. */
const summary182=workflowUI.progressSummary([{id:'A',name:'Office A',status:'PENDING',submitted:1,total:4,units:[
 {name:'A1',status:'SUBMITTED',annexures:[],eventId:'e'},
 {name:'A2',status:'PENDING',annexures:[{id:'N',status:'DRAFT'}]},
 {name:'A3',status:'PENDING',annexures:[]},
 {name:'A4',status:'REOPENED',annexures:[{id:'Q',status:'REOPENED'}]}
]}]);
assert.deepEqual([summary182.total,summary182.SUBMITTED,summary182.DRAFT,summary182.PENDING,summary182.REVISION,summary182.percent],[4,1,1,1,1,25]);
assert.equal(workflowUI.progressSummary([readyOffice]).mainAwaiting,1);
assert.equal(workflowUI.progressSummary([{...readyOffice,orphans:[{unit:'old'}]}]).mainAwaiting,0);
assert.deepEqual(workflowUI.missingAnnexures({annexures:[{id:'L',status:'NIL'},{id:'N',status:'DRAFT'},{id:'P',status:'CONFLICT'}]}),['O','P','Q','R']);
assert.equal(workflowUI.progressSummary([]).percent,0);
assert.match(shared,/CPCWorkflowUI\.bindProgressFilters\(host\)/);
assert.match(admin,/canOpenUnit:\(p,u\)=>activeEntryAccess\(\)/);
console.log('V18.2 completion dashboard regression checks passed.');

/* V18.3 — scoped source indexing and explorer navigation. */
const source183=workflowUI.compilationSources(
 [{id:'A',name:'Office A',subOffices:['HQ','D1']},{id:'B',name:'Office B',subOffices:['HQ']}],
 [{annexure:'L',parentOfficeId:'A',subOffice:'HQ',rows:[{count:3}]},{annexure:'L',parentOfficeId:'B',subOffice:'HQ',rows:[{count:8}]},{annexure:'N',parentOfficeId:'A',subOffice:'HQ',rows:[{count:0}]},{annexure:'L',parentOfficeId:'C',subOffice:'HQ',rows:[{count:99}]}],['L','N']);
assert.equal(source183.length,3);
assert.equal(source183[0].rows.L[0].count,3);
assert.equal(source183[2].rows.L[0].count,8);
assert.equal(source183[0].rows.N[0].count,0);
assert.equal(source183[1].rows.L,undefined);
assert.match(shared,/CPCWorkflowUI\.renderCompilationExplorer\(sourceHost/);
assert.match(shared,/CPCWorkflowUI\.renderCompilationExplorer\(sources/);
assert.match(admin,/function renderAdminSourceExplorer\(/);
assert.match(admin,/state\.boot\.submissions=fresh\.submissions/);
console.log('V18.3 compilation source explorer regression checks passed.');

/* V18.4 — source identity, print signatures, read-only quality flags. */
const sources184=[{parentOfficeId:'A',parentOffice:'CE(B)',subOffice:'HQ',city5_position:2,city5_hra:3,payLevel:'Level 1'},{parentOfficeId:'B',parentOffice:'SE(PD)',subOffice:'HQ',city5_position:0,city5_hra:0,payLevel:'Level 1'}];
assert.equal(workflowUI.sourceOptions(sources184).length,2);
assert.deepEqual(workflowUI.filterSource(sources184,workflowUI.sourceKey(sources184[0])),[sources184[0]]);
assert.equal(workflowUI.filterSource(sources184,'ALL').length,2);
const data184=[{annexure:'P',fields:[{key:'payLevel',required:true},{key:'city5_position',type:'number',required:true},{key:'city5_hra',type:'number',required:true}],records:sources184}];
assert.equal(workflowUI.qualityIssues(data184).length,1);
assert.equal(workflowUI.qualityIssues([{...data184[0],records:[sources184[1]]}]).length,0);
assert.equal(workflowUI.qualityIssues([{...data184[0],records:[sources184[1],sources184[1]]}]).length,1);
assert.equal(workflowUI.qualityIssues([{...data184[0],records:[{...sources184[1],city5_position:''}]}]).length,1);
assert.match(workflowUI.signature('A & B'),/A &amp; B/);
assert.doesNotMatch(workflowUI.signature('A'),/Prepared by|Checked by|Approved by|Name:/);
assert.match(admin,/CPCWorkflowUI\.filterSource\(state.compile.records,unit\)/);
assert.match(admin,/Excel export stopped/);
assert.match(shared,/CPCWorkflowUI\.renderQuality\(/);
console.log('V18.4 print and quality regression checks passed.');

/* V18.5 — offline requests are not sent and failed drafts cannot be discarded by navigation. */
assert.match(shared,/navigator\.onLine===false\)return Promise\.reject/);
assert.match(admin,/navigator\.onLine===false\)return Promise\.reject/);
assert.match(shared,/w\.saveFailed&&silent\)return/);
assert.match(admin,/w\.saveFailed&&silent&&!bulk\)return false/);
assert.match(admin,/entryBusy\(\)\|\|entryUnsaved\(\)/);
assert.match(admin,/!entryBusy\(\)&&!entryUnsaved\(\)/);
assert.match(admin,/window\.addEventListener\('beforeunload'/);
assert.match(shared,/pollDelay=Math\.min\(5000/);
assert.match(admin,/pollDelay=Math\.min\(5000/);
assert.match(presentation18,/addEventListener\('offline',updateConnection\)/);
assert.match(presentation18,/registerSaveMonitor/);
assert.match(shared,/w\.uncertain&&!confirm/);
assert.match(admin,/w\.uncertain&&!confirm/);
console.log('V18.5 saving reliability and network safety regression guards passed.');

/* V19.0 — catalogue and project context guards. */
const catalogue19=fs.readFileSync('information-projects.html','utf8');
assert.match(catalogue19,/post\('projectFormBootstrap'/);
assert.match(catalogue19,/8cpc\.html\?view=projects&amp;project=/);
assert.match(admin,/projectFeatures\.editableRecords/);
assert.match(admin,/expectedUpdatedAt:new Date\(projectEdit\.updatedAt\)\.getTime\(\)/);
assert.match(admin,/projectSelection\.project/);
assert.match(admin,/projectDirty\|\|projectSaving/);
assert.match(admin,/Recipient must sign in and have office access/);
console.log('V19.0 project workspace regression checks passed.');

/* V19.1 — direct project links stay separate from portal and 8th CPC links. */
const projectShared191=fs.readFileSync('project-shared.js','utf8'),projectHtml191=fs.readFileSync('project-shared.html','utf8');
assert.match(admin,/post\('projectLinkIssue'/);
assert.match(admin,/post\('projectLinkRevoke'/);
assert.match(admin,/projectFeatures\.projectLinks/);
assert.match(admin,/pfLinkTokens=new Map/);
assert.match(projectHtml191,/project-shared\.js\?v=19\.8\.1/);
assert.match(projectHtml191,/name="referrer" content="no-referrer"/);
assert.match(projectShared191,/projectToken:token/);
assert.match(projectShared191,/call\('projectLinkWorkspace'/);
assert.match(projectShared191,/call\('projectLinkSave'/);
assert.match(projectShared191,/call\('projectLinkCompilation'/);
assert.match(projectShared191,/ctx\.kind==='MAIN'/);
assert.match(projectShared191,/expectedUpdatedAt:new Date\(edit\.updatedAt\)\.getTime\(\)/);
assert.doesNotMatch(projectShared191,/localStorage|sessionStorage/);
console.log('V19.1 project-link frontend integration guards passed.');

/* V19.2: grouped field renderer shared by both reporting interfaces. */
const designer192=fs.readFileSync('project-designer-v192.js','utf8'),designerWindow={};new Function('window',designer192)(designerWindow);
const design192=designerWindow.ADGBProjectDesigner;
assert.equal(design192.templates.length,5);
for(const t of design192.templates){assert.equal(new Set(t.fields.map(f=>f.key)).size,t.fields.length);assert(t.fields.every(f=>/^[A-Za-z][A-Za-z0-9_]{0,49}$/.test(f.key)));}
assert.deepEqual(design192.groups([{key:'a',group:'A'},{key:'b',group:'B'},{key:'c',group:'A'}]).map(([k,v])=>[k,v.length]),[['A',2],['B',1]]);
assert.match(design192.render([{key:'a',label:'<script>',help:'A & B',group:'Annexure A',type:'text'}],'data-key','test',true),/&lt;script&gt;.*disabled.*A &amp; B/);
assert.match(admin,/ADGBProjectDesigner\.render\(p.fields/);
assert.match(projectShared191,/ADGBProjectDesigner\.render\(ctx.project.fields/);
assert.match(admin,/projectFeatures\.groupedFields/);
console.log('V19.2 project templates and grouped form validation passed.');

/* V19.3 — shared intelligent reporting rules */
const rule193=[{key:'a',label:'Sanctioned',type:'number',required:true},{key:'b',label:'In position',type:'number',compare:{key:'a',op:'<='}},{key:'c',label:'Vacancies',type:'number',calc:{left:'a',right:'b',op:'-'}},{key:'note',label:'Explanation',type:'text',required:true,visibleWhen:{key:'a',equals:'10'}}];
design192.validateRules(rule193);
let checked193=design192.applyRules(rule193,{a:'10',b:'4',c:'99',note:'OK'},true);
assert.equal(checked193.data.c,'6');assert.equal(checked193.errors.length,0);
checked193=design192.applyRules(rule193,{a:'8',b:'0',note:'hidden'},true);
assert.equal(checked193.data.note,'');assert.equal(checked193.data.c,'8');assert.equal(checked193.errors.length,0);
assert(design192.applyRules(rule193,{a:'2',b:'3'},true).errors.length>0);
assert.throws(()=>design192.validateRules([...rule193,{key:'bad',label:'Invalid',type:'number',calc:{left:'c',right:'a',op:'+'}}]));
assert.match(admin,/projectFeatures\.intelligentRules/);
assert.match(admin,/ADGBProjectDesigner\.bindRules/);
assert.match(projectShared191,/ADGBProjectDesigner\.applyRules/);
console.log('V19.3 intelligent rule regression checks passed.');

/* V19.4 project deadlines */
const schedule194=fs.readFileSync('project-schedule-v194.js','utf8');
assert.match(admin,/post\('projectScheduleSet'/);
assert.match(admin,/post\('projectScheduleProgress'/);
assert.match(admin,/expectedUpdatedAt:scheduleSnapshot\.schedule/);
assert.match(projectShared191,/ADGBProjectSchedule\.render/);
assert.match(schedule194,/BEGIN:VALARM/);
assert.match(schedule194,/Copy reminder draft/);
console.log('V19.4 schedule integration checks passed.');

/* V19.5 — MIS scoped counts and honest update-date activity */
const misCode195=fs.readFileSync('project-mis-v195.js','utf8'),misWindow195={};new Function('window',misCode195)(misWindow195);
const mis195=misWindow195.ADGBProjectMIS;
const progress195={today:'2026-11-30',units:[{parentId:'A',parentName:'CE(A)',unit:'HQ',status:'RECEIVED'},{parentId:'B',parentName:'CE(B)',unit:'HQ',status:'NOT_STARTED',overdue:true},{parentId:'B',parentName:'CE(B)',unit:'D1',status:'DRAFT',overdue:true}]};
const records195=[{parentOfficeId:'A',subOffice:'HQ',status:'VERIFIED',updatedAt:'2026-11-29T19:00:00Z'},{parentOfficeId:'B',subOffice:'D1',status:'DRAFT',updatedAt:'2026-11-29T10:00:00Z'},{parentOfficeId:'X',subOffice:'HQ',status:'RETURNED',updatedAt:''}];
const stats195=mis195.summarize(progress195,records195);
assert.equal(stats195.total,3);assert.equal(stats195.units.RECEIVED,1);assert.equal(stats195.overdue,2);assert.equal(stats195.receivedPercent,33);
assert.equal(stats195.offices.length,2);assert.equal(stats195.offices[0].percent,100);assert.equal(stats195.offices[1].percent,0);
assert.equal(stats195.outside,1);assert.equal(stats195.undated,1);assert.equal(stats195.trend.length,14);assert.equal(stats195.trend.at(-1).count,1);
assert.equal(mis195.istDay('2026-11-29T19:00:00Z'),'2026-11-30');
assert.equal(mis195.summarize(null,[]),null);assert.equal(mis195.summarize({units:[],today:'2026-11-30'},[]).total,0);
assert.match(mis195.exportRows('=unsafe',stats195),/"'=unsafe"/);
assert.match(admin,/ADGBProjectMIS\.render/);assert.match(projectShared191,/ADGBProjectMIS\.render/);assert.match(admin,/function loadProjectPortfolio/);
console.log('V19.5 MIS count, scope, date and CSV regression checks passed.');

/* V19.6 — audit view and snapshot comparison */
const auditCode196=fs.readFileSync('project-audit-v196.js','utf8'),auditWindow196={};new Function('window',auditCode196)(auditWindow196);
const audit196=auditWindow196.ADGBProjectAudit;
assert.deepEqual(audit196.changes({a:'1',b:'0',c:'old'},{a:'2',b:'0',d:'new'}),[{key:'a',before:'1',after:'2'},{key:'c',before:'old',after:''},{key:'d',before:'',after:'new'}]);
assert.deepEqual(audit196.changes(null,{a:'0'}),[{key:'a',before:'',after:'0'}]);
assert.match(admin,/projectFeatures\.recordAudit/);
assert.match(admin,/ADGBProjectAudit\.render/);
assert.match(auditCode196,/projectAuditList/);
assert.match(auditCode196,/projectAuditDetail/);
assert.match(auditCode196,/Download recovery snapshot/);
assert.doesNotMatch(projectShared191,/projectAuditList|projectAuditDetail/);
console.log('V19.6 audit frontend and snapshot comparison checks passed.');

/* V19.7 — administrative backup control integration */
assert.match(admin,/projectFeatures\.privateBackup/);
assert.match(admin,/post\('adminBackupHealth'/);
assert.match(admin,/post\('adminBackupRun',\{sessionToken:state.token,confirm:true\}/);
assert.match(admin,/function backupCurrent\(\)\{return state.boot\?\.user\?\.role==='ADMIN'/);
assert.match(admin,/setupADGBPrivateBackups/);
assert.match(admin,/enableADGBDailyBackups/);
assert.match(admin,/No automatic deletion or restoration/);
assert.doesNotMatch(projectShared191,/adminBackupRun|adminBackupHealth/);
console.log('V19.7 private backup administrator controls passed.');

/* V19.8 — role-aware command centre and unsaved definition protection */
const section198=admin.slice(admin.indexOf('<section id="projectsPanel"'),admin.indexOf('<section id="accessPanel"'));
const tabs198=[...section198.matchAll(/data-v198-tab="([^"]+)"/g)].map(m=>m[1]);
const panes198=[...section198.matchAll(/data-v198-view="([^"]+)"/g)].map(m=>m[1]);
assert.equal(tabs198.length,9);assert.deepEqual([...tabs198].sort(),[...panes198].sort());
assert.equal(new Set([...section198.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])).size,[...section198.matchAll(/\bid="([^"]+)"/g)].length);
assert.equal((section198.match(/id="pfProjectSelect"/g)||[]).length,1);
assert.match(admin,/function designerUnsaved\(\)/);
assert.match(admin,/projectDefinitionSaving\|\|designerUnsaved\(\)/);
assert.match(admin,/setProjectCommandView\('designer'\)/);
assert.match(admin,/setProjectCommandView\('entry'\)/);
assert.match(admin,/admin\?\['overview','designer','links','entry','records','monitor','audit','system','operations'\]:\['entry','records','monitor','operations'\]/);
console.log('V19.8 command centre navigation and project definition guards passed.');

/* V19.8.1 stale shared-workspace isolation */
assert.match(projectShared191,/ctx=null;compiled=null;\$\('workspace'\)\.hidden=true/);
assert.match(projectShared191,/catch\(e\)\{ctx=null;\$\('workspace'\)\.hidden=true/);
console.log('V19.8.1 revoked-refresh isolation guards passed.');

/* V20 operational workspace: CSV/TSV import parser and role integration */
const ops20=fs.readFileSync('reporting-operations-v20.js','utf8'),opsWindow20={ADGBProjectDesigner:design192};new Function('window',ops20)(opsWindow20);const v20=opsWindow20.ADGBOperationsV20;
assert.deepEqual(v20.parseGrid('a,b\r\n"one, two","line1\nline2"\r\n'),[['a','b'],['one, two','line1\nline2']]);
assert.deepEqual(v20.parseGrid('a\tb\n0\t5'),[['a','b'],['0','5']]);
assert.throws(()=>v20.parseGrid('a,b\n"unclosed'));
 // V79: safe deadline classification and filtering, independent of submission status.
 const cal79={today:'2026-12-07',items:[
 {title:'Future',dueDate:'2026-12-08'},{title:'Today',dueDate:'2026-12-07'},
 {title:'Past',dueDate:'2026-12-01'},{title:'Other month',dueDate:'2027-01-01'},
 {title:'Missing',dueDate:null},{title:'Invalid',dueDate:'2026-02-30'},null]};
 assert.deepEqual(v20.calendarRows(cal79,'2026-12').map(x=>x.title),['Past','Today','Future']);
 assert.deepEqual(v20.calendarRows(cal79,'','Not set').map(x=>x.title),['Missing']);
 assert.deepEqual(v20.calendarRows(cal79,'','Verify date').map(x=>x.title),['Invalid']);
 assert.deepEqual(v20.calendarRows(cal79,'2026-12','Today').map(x=>x.title),['Today']);
 assert.equal(v20.calendarRows(cal79,'2026-11').length,0);
 assert.equal(v20.calendarRows(cal79).length,6);
 assert.equal(v20.calendarDateStatus('2026-12-07','bad'),'Verify date');
 assert.equal(v20.calendarDateStatus('2024-02-29','2024-02-29'),'Today');
 assert.equal(v20.calendarDateStatus('2025-02-29','2025-03-01'),'Verify date');
 assert.equal(v20.calendarDateStatus(undefined,'2026-12-07'),'Not set');
const f20=[{key:'a',label:'Count',type:'number'},{key:'b',label:'Note',type:'text'}];
assert.equal(v20.parseImport('a,b\n0,hello',f20)[0].a,'0');
assert.throws(()=>v20.parseImport('a,a\n1,2',f20));assert.throws(()=>v20.parseImport('a,b\n-1,hello',f20));assert.throws(()=>v20.parseImport('other\n1',f20));assert.throws(()=>v20.parseImport('a,b\n1',f20));
assert.match(admin,/projectFeatures\.operationsV20/);assert.match(admin,/operationsGuard\(\)/);assert.match(ops20,/v20SeriesSave/);assert.match(ops20,/v20Bulk/);assert.match(ops20,/v20ReminderPreview/);assert.match(ops20,/v20ReminderConfig/);assert.match(ops20,/v20Dispatch/);
assert.doesNotMatch(projectShared191,/v20Bulk|v20SeriesSave|v20ReminderConfig/);
console.log('V20 CSV/TSV parser, operations navigation, and permission integration passed.');

/* V20.1 — common design and permission-aware navigation */
const ux21=fs.readFileSync('portal-ux-v201.js','utf8'),uxCSS21=fs.readFileSync('portal-ux-v201.css','utf8');
for(const page of ['index.html','8cpc.html','8cpc-shared.html','information-projects.html','project-shared.html']){const content=fs.readFileSync(page,'utf8');assert.match(content,/class="adgb-ux21 ux21-/);assert.match(content,/portal-ux-v201\.css\?v=20\.1\.0/);}
assert.match(uxCSS21,/@media screen/);assert.match(uxCSS21,/@media print/);assert.match(ux21,/showModal\(\)/);assert.match(ux21,/el\.hidden\|\|el\.disabled/);
assert.match(admin,/data-ux21-launch/);assert.match(html,/data-ux21-wide/);assert.match(ux21,/ux21-project-context/);
assert.doesNotMatch(fs.readFileSync('project-shared.html','utf8'),/data-ux21-launch/);
assert.doesNotMatch(sharedHtml,/data-ux21-launch/);
console.log('V20.1 unified visual and scoped-navigation regression checks passed.');


/* V25 responsive portal regression tests, using only synthetic records. */
const focus25=fs.readFileSync('portal-focus-v25.css','utf8');
const mobile25=fs.readFileSync('portal-intelligent-v23.js','utf8');
const localScripts25=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
for(const m of localScripts25){
 const src=m[1].match(/\bsrc="([^"]+)"/);
 if(!src){if(m[2].trim())new Function(m[2]);continue;}
 const path=src[1].split('?')[0];
 if(!/^https?:|^\/\//.test(path))new Function(fs.readFileSync(path,'utf8'));
}
for(const id of ['v25FilterToggle','v25FilterArea','totalCount','completeCount','awaitingCount','progressPercent','officeFilter','subjectSearch','matrixContent']){
 assert.equal(count(html,new RegExp('id="'+id+'"','g')),1,'Single control: '+id);
}
assert.match(html,/portal-focus-v25\.css\?v=\d+\.\d+\.\d+/);
assert.match(focus25,/max-width:760px/);
assert.match(focus25,/min-width:761px/);
assert.match(focus25,/@media print\{\.v25-mobile-only,\.v25-bottom-nav/);
assert.match(mobile25,/v25-bottom-nav/);
assert.match(mobile25,/if\(available\(original\)\)closeThen\(\(\)=>original\.click\(\)\)/);
assert.match(mobile25,/window\.addEventListener\('adgb-auth-changed',\(\)=>queueMicrotask\(sync\)\)/);
assert.match(html,/offices\.map\(o=>renderDesktopCell\(s,o\)\)/);
const start25=html.indexOf('const cards=subjects.map((s,index)=>{');
const end25=html.indexOf("$('#matrixContent').innerHTML=",start25);
assert(start25>=0&&end25>start25);
const card25=new Function('subjects','offices','expandedCards','state','isAdmin',[
 'const escapeHtml=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");',
 'const escapeAttr=escapeHtml,reportStatusFor=(s,o)=>({submitted:(s.submitted||[]).includes(o.id)}),isUrgentOverdue=s=>s.overdue===true,adgbKindOf=s=>s.reportKind||"MONTHLY",renderSubjectTitle=s=>escapeHtml(s.name),urgentDueDateChip=()=>"",timeBoundBadge=()=>"",renderMobileCell=(s,o)=>"<button data-upload=1>Upload</button>",renderNoteCard=()=>"<div class=note-card>Note</div>";',
 html.slice(start25,end25),'return cards;'
].join('\n'));
const subject25={id:'synthetic',name:'<Report>',submitted:['A']},offices25=[{id:'A'},{id:'B'}];
const publicCard25=card25([subject25],offices25,new Set(),{},false);
assert.match(publicCard25,/<details class="subject-card v25-report-card/);
assert.match(publicCard25,/1\/2 submitted/);
assert.match(publicCard25,/width:50%/);
assert.match(publicCard25,/&lt;Report&gt;/);
assert.doesNotMatch(publicCard25,/<Report>|note-card|data-report-id="synthetic" open/);
assert.match(publicCard25,/data-upload=1/);
assert.match(card25([subject25],offices25,new Set(['synthetic']),{},false),/data-report-id="synthetic" open/);
assert.match(card25([subject25],offices25,new Set(),{remarkEditingSubjectId:'synthetic'},true),/data-report-id="synthetic" open/);
assert.match(card25([subject25],offices25,new Set(),{},true),/note-card/);
assert.match(card25([{...subject25,submissionEnabled:false}],offices25,new Set(),{},false),/Closed/);
assert.match(card25([{...subject25,submitted:['A','B']}],offices25,new Set(),{},false),/Complete/);
console.log('V25 responsive portal and existing submission-control regression checks passed.');
