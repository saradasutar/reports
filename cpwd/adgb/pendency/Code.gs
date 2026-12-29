// Bound to a dedicated private spreadsheet. Share only with trusted editors.
function onOpen(){
  SpreadsheetApp.getUi().createMenu('Pendency').addItem('Open dashboard','openDashboard').addToUi()
}
function openDashboard(){
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutputFromFile('index').setWidth(1200).setHeight(780),'RTI & PG review')
}
function readReports(){
  const s=SpreadsheetApp.getActive().getSheetByName('Published_v1')
  if(!s || !s.getLastRow()) return []
  return s.getDataRange().getValues().map(row=>JSON.parse(row[1]))
}
function validateReport_(d,today){
  const categories=['RTI','RTI Appeal','PG','PG Appeal','Physical PG Appeal']
  const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
  if(!d||d.demo||!validDate(d.date)||d.date>today||typeof d.cfg?.name!=='string'||!d.cfg.name.trim()||!Array.isArray(d.cfg.units)||!d.cfg.units.length||!Array.isArray(d.cfg.limits)||d.cfg.limits.length!==5||d.cfg.limits.some(v=>!Number.isInteger(v)||v<1)||!Array.isArray(d.rows))throw Error('Invalid report configuration.')
  const offices=new Map()
  for(const unit of d.cfg.units){
    if(typeof unit!=='string')throw Error('Invalid office entry.')
    const [office,...divisions]=unit.split('|')
    if(!office.trim()||!divisions.length||divisions.some(v=>!v.trim())||new Set(divisions.map(v=>v.toLowerCase())).size!==divisions.length||[...offices.keys()].some(v=>v.toLowerCase()===office.toLowerCase()))throw Error('Invalid or duplicate office or division.')
    offices.set(office,divisions)
  }
  const confirmed=(actual,expected)=>Array.isArray(actual)&&actual.length===expected.length&&expected.every(v=>actual.includes(v))
  if(!confirmed(d.verifiedOffices,[...offices.keys()])||!confirmed(d.verifiedCategories,categories))throw Error('Confirm every office and all categories before publication.')
  const refs=new Set()
  d.rows.forEach((r,i)=>{
    if(!Array.isArray(r)||r.length!==5||!offices.has(r[0])||(r[1]!==''&&!offices.get(r[0]).includes(r[1]))||!categories.includes(r[2])||typeof r[3]!=='string'||!r[3].trim()||!validDate(r[4])||r[4]>d.date)throw Error('Invalid row '+(i+1))
    const key=JSON.stringify([r[2],r[3].trim().toUpperCase()])
    if(refs.has(key))throw Error('Duplicate reference '+(i+1))
    refs.add(key)
  })
}
function publishReport(version,data){
  const today=Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd')
  validateReport_(data,today)
  data={...normalizePendencyDraft_(data,today),verifiedOffices:data.verifiedOffices.slice(),verifiedCategories:data.verifiedCategories.slice()}
  const l=LockService.getDocumentLock()
  l.waitLock(10000)
  try {
    const book=SpreadsheetApp.getActive()
    const sheet=book.getSheetByName('Published_v1')||book.insertSheet('Published_v1')
    if(sheet.getLastRow()!==version) throw Error('Another report was saved. Copy your draft before reopening.')
    if(sheet.getLastRow()){
      const previous=JSON.parse(sheet.getRange(1,2).getValue())
      if(previous.cfg.name!==data.cfg.name)throw Error('Use a fresh template for another region.')
    }
    const value=JSON.stringify(data)
    if(value.length>48000) throw Error('Report exceeds the spreadsheet cell limit. Copy your draft before closing.')
    sheet.appendRow([new Date(),value])
    SpreadsheetApp.flush()
    return true
  } finally {l.releaseLock()}
}

/**
 * Private ADG(B) pendency draft storage. Install this file in the master Apps Script project,
 * then call pendencyDraftRequest_ only AFTER its existing administrator/session validation.
 * Do not expose this helper directly to unauthenticated requests.
 */
const PENDENCY_DRAFT_SHEET_='Pendency_Draft_Revisions_v1'
const PENDENCY_CATEGORIES_=['RTI','RTI Appeal','PG','PG Appeal','Physical PG Appeal']
const PENDENCY_NOTE_MAX_=160
function pendencyNote_(value){
 const s=String(value==null?'':value).replace(/[\r\n\t]+/g,' ').replace(/\s+/g,' ').trim()
 if(s.length>PENDENCY_NOTE_MAX_)throw Error('Notes must be 160 characters or fewer.')
 return s
}
function normalizePendencyDraft_(d,today){
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
 const name=v=>typeof v==='string'&&v.trim()&&v.length<=300&&!/[\x00-\x1f]/.test(v)
 if(!d||d.demo||!validDate(d.date)||d.date>today||!name(d.cfg?.name)||!Array.isArray(d.cfg.units)||!d.cfg.units.length||d.cfg.units.length>100||!Array.isArray(d.cfg.limits)||d.cfg.limits.length!==5||d.cfg.limits.some(v=>!Number.isInteger(v)||v<1||v>3650)||!Array.isArray(d.rows)||d.rows.length>5000)throw Error('Invalid report configuration.')
 const offices=new Map(),officeKeys=new Set()
 for(const unit of d.cfg.units){
  if(typeof unit!=='string'||unit.length>10000)throw Error('Invalid office entry.')
  const [o,...ds]=unit.split('|')
  if(!name(o)||officeKeys.has(o.toLowerCase())||!ds.length||ds.some(v=>!name(v))||new Set(ds.map(v=>v.toLowerCase())).size!==ds.length)throw Error('Invalid or duplicate office or division.')
  officeKeys.add(o.toLowerCase());offices.set(o,ds)
 }
 const key=(category,id)=>JSON.stringify([category,id.toUpperCase()]),refs=new Set()
 const rows=d.rows.map((r,i)=>{
  if(!Array.isArray(r)||r.length!==5||!offices.has(r[0])||(r[1]!==''&&!offices.get(r[0]).includes(r[1]))||!PENDENCY_CATEGORIES_.includes(r[2])||!name(r[3])||!validDate(r[4])||r[4]>d.date)throw Error('Invalid row '+(i+1))
  const k=key(r[2],r[3]);if(refs.has(k))throw Error('Duplicate category/reference in row '+(i+1));refs.add(k)
  return r.slice()
 })
 const notes=new Map(),officeNotes=new Map()
 if(d.caseNotes!==undefined&&!Array.isArray(d.caseNotes))throw Error('Invalid case notes.')
 for(const n of d.caseNotes||[]){
  if(!Array.isArray(n)||n.length!==3||typeof n[1]!=='string'||typeof n[2]!=='string'||!refs.has(key(n[0],n[1]))||notes.has(key(n[0],n[1])))throw Error('Invalid or duplicate case note.')
  notes.set(key(n[0],n[1]),pendencyNote_(n[2]))
 }
 if(d.officeNotes!==undefined&&!Array.isArray(d.officeNotes))throw Error('Invalid office notes.')
 for(const n of d.officeNotes||[]){
  if(!Array.isArray(n)||n.length!==2||!offices.has(n[0])||typeof n[1]!=='string'||officeNotes.has(n[0]))throw Error('Invalid or duplicate office note.')
  officeNotes.set(n[0],pendencyNote_(n[1]))
 }
 return {cfg:{name:d.cfg.name,units:d.cfg.units.slice(),limits:d.cfg.limits.slice()},date:d.date,rows,caseNotes:rows.flatMap(r=>{const n=notes.get(key(r[2],r[3]));return n?[[r[2],r[3].toUpperCase(),n]]:[]}),officeNotes:[...offices.keys()].flatMap(o=>officeNotes.get(o)?[[o,officeNotes.get(o)]]:[]),printNotes:d.printNotes!==false}
}
function pendencyDraftMeta_(sheet,rev){
 if(!sheet||rev<1||rev>=sheet.getLastRow())throw Error('Draft revision not found.')
 const row=sheet.getRange(rev+1,1,1,4).getValues()[0]
 if(Number(row[0])!==rev)throw Error('Draft revision register is inconsistent.')
 const savedAt=row[1] instanceof Date?row[1].toISOString():String(row[1])
 const date=row[2] instanceof Date?Utilities.formatDate(row[2],'Asia/Kolkata','yyyy-MM-dd'):String(row[2])
 return {revision:rev,savedAt,date,count:Number(row[3])}
}
function pendencyReadRevision_(sheet,rev){
 const meta=pendencyDraftMeta_(sheet,rev),row=sheet.getRange(rev+1,5,1,sheet.getLastColumn()-4).getValues()[0]
 return {...meta,report:JSON.parse(row.filter(c=>c!=='').map(c=>{if(typeof c!=='string'||!c.startsWith('J:'))throw Error('Invalid draft chunk.');return c.slice(2)}).join(''))}
}
/**
 * Route draftRead/draftSave/draftGet here only after the live portal has verified admin access.
 * book = the same private Spreadsheet object used by its current published pendency snapshots.
 * publicationNotes=true only if publication validates and preserves caseNotes/officeNotes/printNotes.
 */
function pendencyDraftRequest_(book,operation,request,publicationNotes){
 if(!['draftRead','draftSave','draftGet'].includes(operation))throw Error('Unknown draft operation.')
 if(!book||typeof book.getSheetByName!=='function')throw Error('Private storage is not configured.')
 const lock=LockService.getScriptLock();lock.waitLock(10000)
 try{
  let sheet=book.getSheetByName(PENDENCY_DRAFT_SHEET_),version=sheet?Math.max(0,sheet.getLastRow()-1):0
  if(sheet&&sheet.getLastRow()&&sheet.getRange(1,1).getValue()!=='Revision')throw Error('Unexpected draft sheet format. Contact the administrator.')
  if(operation==='draftSave'){
   const report=normalizePendencyDraft_(request.report,Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd'))
   const json=JSON.stringify(report)
   if(json.length>1000000)throw Error('Draft is too large. Split it into smaller reports.')
   const last=version?pendencyReadRevision_(sheet,version):null
   if(last&&last.report.cfg.name!==report.cfg.name)throw Error('Use a separate spreadsheet for another region.')
   // A retry of the identical payload is idempotent even if the prior response was lost.
   if(!last||JSON.stringify(last.report)!==json){
    if(Number(request.draftVersion)!==version)throw Error('Another draft revision was saved. Check storage before retrying.')
    if(!sheet){sheet=book.insertSheet(PENDENCY_DRAFT_SHEET_);sheet.appendRow(['Revision','Saved at','Report date','Pending cases','Report JSON'])}
    else if(!sheet.getLastRow())sheet.appendRow(['Revision','Saved at','Report date','Pending cases','Report JSON'])
    const chunks=[];for(let i=0;i<json.length;i+=40000)chunks.push(json.slice(i,i+40000))
    // Prefix each chunk with a harmless marker, so no continuation is interpreted as a spreadsheet formula.
    const cells=chunks.map(s=>'J:'+s)
    const required=4+cells.length;if(sheet.getMaxColumns()<required)sheet.insertColumnsAfter(sheet.getMaxColumns(),required-sheet.getMaxColumns())
    sheet.appendRow([version+1,new Date(),report.date,report.rows.length,...cells]);SpreadsheetApp.flush();version++
   }
  }
  const requested=operation==='draftGet'?Number(request.revision):version
  if(operation==='draftGet'&&(!Number.isInteger(requested)||requested<1||requested>version))throw Error('Draft revision not found.')
  const item=requested?pendencyReadRevision_(sheet,requested):null
  const revisions=[];for(let i=version;i>Math.max(0,version-30);i--)revisions.push(pendencyDraftMeta_(sheet,i))
  return {ok:true,draftVersion:version,publicationNotes:publicationNotes===true,report:item?.report||null,savedAt:item?.savedAt||'',revisions}
 }finally{lock.releaseLock()}
}

// Bound private spreadsheet: only trusted editors should have access to this file.
function pendencyDraftApi(operation,request){return pendencyDraftRequest_(SpreadsheetApp.getActive(),operation,request||{},true)}
