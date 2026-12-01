/**
 * IRMS independent pilot. Install in a NEW Apps Script project, never replace ADG(B) Code.gs.
 * Deploy only to an approved domain, execute as owner. Active email must be available.
 * The spreadsheet is private to the owner. No anonymous administrative access.
 */
const IRMS_TABS = ['workspaces','offices','roles','templates','assignments','returns','audit'];
const IRMS_HEADERS = ['id','json'];
function irmsInstallOwner() {
  const email = String(Session.getEffectiveUser().getEmail()).trim().toLowerCase();
  if (!email) throw Error('Owner email unavailable');
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('IRMS_DB')) throw Error('Already installed');
  const db = SpreadsheetApp.create('IRMS isolated pilot — private configuration and returns');
  IRMS_TABS.forEach(n => {const s=db.insertSheet(n);s.getRange(1,1,1,2).setValues([IRMS_HEADERS]);s.setFrozenRows(1);});
  db.deleteSheet(db.getSheets()[0]);
  p.setProperties({IRMS_DB:db.getId(),IRMS_OWNER:email});
  return 'Installed. Restrict deployment to approved authenticated domain.';
}
function doGet() {
  try { irmsActor_(); return HtmlService.createHtmlOutputFromFile('Index').setTitle('IRMS — Master dashboard'); }
  catch(e) { return HtmlService.createHtmlOutput('Access unavailable. Contact the platform administrator.'); }
}
function irmsDb_(){const id=PropertiesService.getScriptProperties().getProperty('IRMS_DB');if(!id)throw Error('Not installed');return SpreadsheetApp.openById(id);}
function irmsRead_(db,n){const s=db.getSheetByName(n);return s.getLastRow()<2?[]:s.getRange(2,1,s.getLastRow()-1,2).getValues().map(r=>JSON.parse(r[1]));}
function irmsPut_(db,n,o){const s=db.getSheetByName(n), rows=irmsRead_(db,n), i=rows.findIndex(r=>r.id===o.id), value=JSON.stringify(o);if(value.length>45000)throw Error('Record too large');if(i<0)s.appendRow([o.id,value]);else s.getRange(i+2,1,1,2).setValues([[o.id,value]]);}
function irmsId_(){return Utilities.getUuid();}
function irmsText_(v,n){if(typeof v!=='string'||!v.trim()||v.length>n)throw Error('Invalid text');return v.trim();}
function irmsGet_(arr,id){const x=arr.find(r=>r.id===id);if(!x)throw Error('Record unavailable');return x;}
function irmsActor_(){
 const p=PropertiesService.getScriptProperties(),email=String(Session.getActiveUser().getEmail()||'').toLowerCase().trim();
 if(!email)throw Error('Verified identity required');
 if(email===p.getProperty('IRMS_OWNER'))return {email,master:true,roles:[]};
 const roles=irmsRead_(irmsDb_(),'roles').filter(r=>r.email===email&&r.active);
 if(!roles.length)throw Error('Access denied');return {email,master:false,roles};
}
function irmsWithin_(offices,child,ancestor){let cur=child,seen=new Set();while(cur){if(cur===ancestor)return true;if(seen.has(cur))throw Error('Invalid hierarchy');seen.add(cur);const o=offices.find(x=>x.id===cur);cur=o?o.parent:'';}return false;}
function irmsCan_(a,offices,w,o,kind){
 if(a.master)return true;
 return a.roles.some(r=>r.workspace===w&&(r.role==='orgAdmin'||(kind!=='org'&&r.office&&o&&(r.role==='officeAdmin'?irmsWithin_(offices,o,r.office):r.office===o&&(kind==='read'||(kind==='write'&&r.role==='operator'))))));
}
function irmsAudit_(db,a,op,target){irmsPut_(db,'audit',{id:irmsId_(),at:new Date().toISOString(),actor:a.email,op,target});}
function irmsLoad(){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),allowed=w=>a.master||a.roles.some(r=>r.workspace===w);
 const workspaces=irmsRead_(db,'workspaces').filter(w=>allowed(w.id));
 const offices=off.filter(o=>irmsCan_(a,off,o.workspace,o.id,'read'));
 const assignments=irmsRead_(db,'assignments').filter(x=>irmsCan_(a,off,x.workspace,x.office,'read'));
 const tids=new Set(assignments.map(x=>x.template));
 const templates=irmsRead_(db,'templates').filter(t=>a.master||irmsCan_(a,off,t.workspace,'','org')||tids.has(t.id));
 return {master:a.master,email:a.email,workspaces,offices,templates,assignments,roles:irmsRead_(db,'roles').filter(r=>a.master||irmsCan_(a,off,r.workspace,'','org')),returns:irmsRead_(db,'returns').filter(r=>irmsCan_(a,off,r.workspace,r.office,'read')),periods:irmsPeriods_(new Date()),audit:a.master?irmsRead_(db,'audit').slice(-100):[]};
}
function irmsPeriods_(date){
 const iso=Utilities.formatDate(date,'Asia/Kolkata','yyyy-MM-dd'),year=Number(iso.slice(0,4)),month=Number(iso.slice(5,7)),fy=month>=4?year:year-1;
 return {monthly:iso.slice(0,7),quarterly:fy+'-FY-Q'+(Math.floor(((month+8)%12)/3)+1),halfyearly:fy+'-FY-H'+(((month+8)%12)<6?1:2),annual:fy+'-FY',once:'once'};
}
function irmsPeriodValid_(freq,p){return typeof p==='string'&&({monthly:/^\d{4}-(0[1-9]|1[0-2])$/,quarterly:/^\d{4}-FY-Q[1-4]$/,halfyearly:/^\d{4}-FY-H[12]$/,annual:/^\d{4}-FY$/,once:/^once$/}[freq]||/$a/).test(p);}
function irmsFields_(fields){if(!Array.isArray(fields)||!fields.length||fields.length>40)throw Error('Add 1–40 fields');const used=new Set();return fields.map(f=>{const key=irmsText_(f.key,40);if(!/^[a-z][a-z0-9_]*$/.test(key)||used.has(key)||['constructor','prototype','__proto__'].includes(key))throw Error('Invalid or duplicate field key');used.add(key);if(!['number','text'].includes(f.type))throw Error('Invalid field type');if(!['sum','latest','none'].includes(f.periodRule))throw Error('Invalid period rule');return {key,label:irmsText_(f.label,160),type:f.type,required:!!f.required,periodRule:f.type==='number'?f.periodRule:'none',officeRule:f.type==='number'?'sum':'none'};});}
function irmsMutate(op,p){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try {
 const a=irmsActor_(),db=irmsDb_(),ws=irmsRead_(db,'workspaces'),off=irmsRead_(db,'offices'),ts=irmsRead_(db,'templates'),as=irmsRead_(db,'assignments'),rs=irmsRead_(db,'returns');
 let o,tab;const need=(w,office,kind)=>{irmsGet_(ws,w);if(!irmsCan_(a,off,w,office,kind))throw Error('Access denied');};
 if(op==='workspace'){if(!a.master)throw Error('Access denied');tab='workspaces';o={id:irmsId_(),name:irmsText_(p.name,150)};}
 else if(op==='office'){need(p.workspace,'','org');if(p.parent&&irmsGet_(off,p.parent).workspace!==p.workspace)throw Error('Wrong workspace');tab='offices';o={id:irmsId_(),workspace:p.workspace,parent:p.parent||'',name:irmsText_(p.name,150)};}
 else if(op==='role'){need(p.workspace,'','org');const email=irmsText_(p.email,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['orgAdmin','officeAdmin','operator','viewer'].includes(p.role))throw Error('Invalid role');if(p.role==='orgAdmin'&&!a.master)throw Error('Only owner can appoint organisation administrators');if(p.role!=='orgAdmin'&&irmsGet_(off,p.office).workspace!==p.workspace)throw Error('Wrong office');tab='roles';o={id:irmsId_(),workspace:p.workspace,email,role:p.role,office:p.role==='orgAdmin'?'':p.office,active:true};}
 else if(op==='revoke'){o=irmsGet_(irmsRead_(db,'roles'),p.id);need(o.workspace,'','org');if(o.role==='orgAdmin'&&!a.master)throw Error('Only owner can revoke organisation administrators');o.active=false;tab='roles';}
 else if(op==='template'){need(p.workspace,'','org');tab='templates';o={id:irmsId_(),workspace:p.workspace,name:irmsText_(p.name,150),fields:irmsFields_(p.fields),version:1};}
 else if(op==='replicate'){need(p.workspace,'','org');const src=irmsGet_(ts,p.source);need(src.workspace,'','org');tab='templates';o={id:irmsId_(),workspace:p.workspace,name:irmsText_(p.name,150),fields:src.fields,version:1,source:src.id};}
 else if(op==='assign'){need(p.workspace,'','org');const office=irmsGet_(off,p.office),t=irmsGet_(ts,p.template);if(office.workspace!==p.workspace||t.workspace!==p.workspace)throw Error('Wrong workspace');if(!['monthly','quarterly','halfyearly','annual','once'].includes(p.frequency))throw Error('Invalid frequency');if(as.some(x=>x.office===p.office&&x.template===p.template&&x.frequency===p.frequency))throw Error('Already assigned');tab='assignments';o={id:irmsId_(),workspace:p.workspace,office:p.office,template:p.template,frequency:p.frequency};}
 else if(op==='return'){const x=irmsGet_(as,p.assignment);need(x.workspace,x.office,'write');if(!irmsPeriodValid_(x.frequency,p.period))throw Error('Invalid reporting period');const t=irmsGet_(ts,x.template),old=rs.find(r=>r.assignment===x.id&&r.period===p.period);if(old&&old.status==='submitted')throw Error('Submitted return is locked');if((old?old.rev:0)!==p.rev)throw Error('Return changed; refresh');const values={};t.fields.forEach(f=>{const v=p.values&&p.values[f.key];if(v===''||v==null){if(p.submit&&f.required)throw Error('Required: '+f.label);values[f.key]=null;}else if(f.type==='number'){if(typeof v!=='number'||!Number.isFinite(v))throw Error('Invalid number');values[f.key]=v;}else{values[f.key]=irmsText_(v,2000);}});tab='returns';o={id:old?old.id:irmsId_(),workspace:x.workspace,office:x.office,assignment:x.id,template:t.id,period:p.period,values,fields:t.fields,status:p.submit?'submitted':'draft',rev:(old?old.rev:0)+1,updated:new Date().toISOString()};}
 else throw Error('Unknown action');
 irmsPut_(db,tab,o);irmsAudit_(db,a,op,o.id);return {ok:true,id:o.id};
 } finally {lock.releaseLock();}
}
function irmsCompile(workspace,office,template,period){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices');if(!irmsCan_(a,off,workspace,office,'read'))throw Error('Access denied');
 if(irmsGet_(off,office).workspace!==workspace)throw Error('Wrong workspace');const t=irmsGet_(irmsRead_(db,'templates'),template);if(t.workspace!==workspace)throw Error('Wrong workspace');
 const assignments=irmsRead_(db,'assignments').filter(x=>x.workspace===workspace&&x.template===template&&irmsPeriodValid_(x.frequency,period)&&irmsWithin_(off,x.office,office)&&irmsCan_(a,off,workspace,x.office,'read'));
 const ids=new Set(assignments.map(x=>x.id)),rows=irmsRead_(db,'returns').filter(r=>ids.has(r.assignment)&&r.period===period), totals={};
 t.fields.filter(f=>f.type==='number').forEach(f=>{const vals=rows.map(r=>r.values[f.key]).filter(v=>typeof v==='number');totals[f.key]=vals.length?vals.reduce((s,v)=>s+v,0):null;});
 return {expected:assignments.length,submitted:rows.filter(r=>r.status==='submitted').length,totals,rows:rows.map(r=>({office:irmsGet_(off,r.office).name,status:r.status,values:r.values}))};
}
