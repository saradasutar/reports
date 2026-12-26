// Dedicated private spreadsheet only. Run setupAlerts_ from the Apps Script editor once.
function setupAlerts_(){
 const book=SpreadsheetApp.getActive(),email=Session.getActiveUser().getEmail()
 if(!book||!email||book.getSheetByName('AlertAccess'))throw Error('Use a dedicated private spreadsheet and run once as owner.')
 book.insertSheet('AlertAccess').getRange(1,1,2,2).setValues([['Workspace email','Office (* for admin)'],[email,'*']])
 PropertiesService.getScriptProperties().setProperty('ALERT_BOOK',book.getId())
}
function doGet(){return HtmlService.createHtmlOutputFromFile('index').setTitle('RTI & PG alerts').addMetaTag('viewport','width=device-width,initial-scale=1')}
function access_(){
 const email=Session.getActiveUser().getEmail().trim().toLowerCase()
 if(!email)throw Error('A verified Workspace account is required.')
 const book=SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('ALERT_BOOK'))
 const roles=book.getSheetByName('AlertAccess').getDataRange().getDisplayValues().slice(1).filter(r=>r[0].trim().toLowerCase()===email)
 if(roles.length!==1||!roles[0][1].trim())throw Error('Ask your administrator to verify office access.')
 return {book,role:roles[0][1].trim()}
}
function alertView_(d,role,marks){
 const admin=role==='*'
 if(!admin&&!d.cfg.units.some(u=>u.split('|')[0]===role))throw Error('Office not in current report.')
 const visible=d.rows.map((r,i)=>admin||r[0]===role?r:[r[0],'',r[2],'',r[4]])
 return {...d,rows:visible,marks}
}
function change_(d,role,marks,version,p){
 if(p.version!==version)throw Error('New report published. Reload to see the current list.')
 if(!Number.isInteger(p.i)||!d.rows[p.i]||!['Pending','Under process','Disposed'].includes(p.status))throw Error('Invalid update.')
 if(role!=='*'&&role!==d.rows[p.i][0])throw Error('Only the assigned office may update this case.')
 if((marks[p.i]||'Pending')!==p.before)throw Error('Status changed. Refresh before editing.')
 if(p.status==='Pending')delete marks[p.i]
 else marks[p.i]=p.status
}
function alerts(p){
 const {book,role}=access_(),lock=LockService.getScriptLock()
 lock.waitLock(15000)
 try{
  const sheet=book.getSheetByName('Published_v1'),version=sheet?.getLastRow()||0
  const result={version,role,url:ScriptApp.getService().getUrl(),reports:[]}
  if(!version){if(p)throw Error('No published report.');return result}
  const [raw,notes]=sheet.getRange(version,2,1,2).getValues()[0],d=JSON.parse(raw),marks=JSON.parse(notes||'{}')
  if(p){
   change_(d,role,marks,version,p)
   sheet.getRange(version,3).setValue(JSON.stringify(marks));SpreadsheetApp.flush()
  }
  const latest=alertView_(d,role,marks)
  if(!p&&role==='*'&&version>1)result.reports=sheet.getRange(1,2,version-1,2).getValues().map(([s,m])=>({...JSON.parse(s),marks:JSON.parse(m||'{}')}))
  result.reports.push(latest)
  return result
 }finally{lock.releaseLock()}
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
    if(!Array.isArray(r)||r.length!==5||!offices.get(r[0])?.includes(r[1])||!categories.includes(r[2])||typeof r[3]!=='string'||!r[3].trim()||!validDate(r[4])||r[4]>d.date)throw Error('Invalid row '+(i+1))
    const key=r[3].trim().toUpperCase()
    if(refs.has(key))throw Error('Duplicate reference '+(i+1))
    refs.add(key)
  })
}
function publishReport(version,data){
  validateReport_(data,Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd'))
  const {book,role}=access_();if(role!=='*')throw Error('Admin required.');const l=LockService.getScriptLock()
  l.waitLock(10000)
  try {
    const sheet=book.getSheetByName('Published_v1')||book.insertSheet('Published_v1')
    if(sheet.getLastRow()!==version) throw Error('Another report was saved. Copy your draft before reopening.')
    if(sheet.getLastRow()){
      const previous=JSON.parse(sheet.getRange(1,2).getValue())
      if(previous.cfg.name!==data.cfg.name)throw Error('Use a fresh template for another region.')
    }
    if(version && JSON.parse(sheet.getRange(version,2).getValue()).date>data.date)throw Error('Cannot publish an older report.');const {cfg,date,rows,verifiedOffices,verifiedCategories}=data;const value=JSON.stringify({cfg,date,rows,verifiedOffices,verifiedCategories})
    if(value.length>48000) throw Error('Report exceeds the spreadsheet cell limit. Copy your draft before closing.')
    sheet.appendRow([new Date(),value,'{}'])
    SpreadsheetApp.flush()
    return true
  } finally {l.releaseLock()}
}
