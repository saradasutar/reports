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
    const key=r[3].trim().toUpperCase()
    if(refs.has(key))throw Error('Duplicate reference '+(i+1))
    refs.add(key)
  })
}
function publishReport(version,data){
  validateReport_(data,Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd'))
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
