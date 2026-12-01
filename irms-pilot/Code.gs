/**
 * IRMS independent pilot. Install in a NEW Apps Script project, never replace ADG(B) Code.gs.
 * Deploy only to an approved domain, execute as owner. Active email must be available.
 * The spreadsheet is private to the owner. No anonymous administrative access.
 */
const IRMS_TABS = ['workspaces','offices','roles','templates','assignments','returns','audit','blueprints','blueprintJobs','accessLinks','dataBank','printSettings'];
const IRMS_HEADERS = ['id','json'];
function irmsInstallOwner_() {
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
function doGet(e) {
  try {
    if(e&&e.parameter&&Object.prototype.hasOwnProperty.call(e.parameter,'access')){
      const id=e.parameter.access;irmsAccessContext_(id);
      const page=HtmlService.createTemplateFromFile('Access');page.linkId=id;
      return page.evaluate().setTitle('IRMS — Assigned return');
    }
    irmsActor_(); return HtmlService.createHtmlOutputFromFile('Index').setTitle('IRMS — Master dashboard'); }
  catch(e) { return HtmlService.createHtmlOutput('Access unavailable. Contact the platform administrator.'); }
}
function irmsDb_(){const id=PropertiesService.getScriptProperties().getProperty('IRMS_DB');if(!id)throw Error('Not installed');return SpreadsheetApp.openById(id);}
function irmsRead_(db,n){const s=db.getSheetByName(n);if(!s&&['blueprints','blueprintJobs','accessLinks','dataBank','printSettings'].includes(n))return [];if(!s)throw Error('Missing storage');return s.getLastRow()<2?[]:s.getRange(2,1,s.getLastRow()-1,2).getValues().map(r=>JSON.parse(r[1]));}
function irmsPut_(db,n,o){let s=db.getSheetByName(n);if(!s&&['blueprints','blueprintJobs','accessLinks','dataBank','printSettings'].includes(n)){s=db.insertSheet(n);s.getRange(1,1,1,2).setValues([IRMS_HEADERS]);s.setFrozenRows(1);}if(!s)throw Error('Missing storage');const rows=irmsRead_(db,n), i=rows.findIndex(r=>r.id===o.id), value=JSON.stringify(o);if(value.length>45000)throw Error('Record too large');if(i<0)s.appendRow([o.id,value]);else s.getRange(i+2,1,1,2).setValues([[o.id,value]]);}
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
 return {master:a.master,email:a.email,workspaces,offices,templates,assignments,roles:irmsRead_(db,'roles').filter(r=>a.master||r.email===a.email||irmsCan_(a,off,r.workspace,'','org')),returns:irmsRead_(db,'returns').filter(r=>irmsCan_(a,off,r.workspace,r.office,'read')),periods:irmsPeriods_(new Date()),audit:a.master?irmsRead_(db,'audit').slice(-100):[]};
}
function irmsPeriods_(date){
 const iso=Utilities.formatDate(date,'Asia/Kolkata','yyyy-MM-dd'),year=Number(iso.slice(0,4)),month=Number(iso.slice(5,7)),fy=month>=4?year:year-1;
 return {monthly:iso.slice(0,7),quarterly:fy+'-FY-Q'+(Math.floor(((month+8)%12)/3)+1),halfyearly:fy+'-FY-H'+(((month+8)%12)<6?1:2),annual:fy+'-FY',once:'once'};
}
function irmsPeriodValid_(freq,p){return typeof p==='string'&&({monthly:/^\d{4}-(0[1-9]|1[0-2])$/,quarterly:/^\d{4}-FY-Q[1-4]$/,halfyearly:/^\d{4}-FY-H[12]$/,annual:/^\d{4}-FY$/,once:/^once$/}[freq]||/$a/).test(p);}
function irmsFields_(fields,nested=false){
 if(!Array.isArray(fields)||!fields.length||fields.length>(nested?12:40))throw Error('Add valid fields (maximum '+(nested?12:40)+')');
 const prior=new Map(),used=new Set();
 return fields.map(f=>{
 const key=irmsText_(f.key,40);if(!/^[a-z][a-z0-9_]*$/.test(key)||used.has(key)||['constructor','prototype','__proto__'].includes(key))throw Error('Invalid or duplicate field key');
 used.add(key);if(!['number','text','date','select','formula',...(nested?[]:['grid'])].includes(f.type))throw Error('Invalid field type');
 const o={key,label:irmsText_(f.label,160),type:f.type,required:!!f.required,periodRule:'none',officeRule:'none'};
 if(f.serial)o.serial=irmsText_(f.serial,30);if(f.section)o.section=irmsText_(f.section,120);if(nested&&f.group)o.group=irmsText_(f.group,120);
 if(f.type==='number'){if(!['sum','latest','none'].includes(f.periodRule))throw Error('Invalid period rule');o.periodRule=f.periodRule;o.officeRule='sum';if(f.min!==undefined&&f.min!==null&&f.min!==''){if(!Number.isFinite(f.min))throw Error('Invalid minimum');o.min=f.min;}if(f.max!==undefined&&f.max!==null&&f.max!==''){if(!Number.isFinite(f.max))throw Error('Invalid maximum');o.max=f.max;}if(o.min!==undefined&&o.max!==undefined&&o.min>o.max)throw Error('Minimum exceeds maximum');}
 if(f.type==='select'){if(!Array.isArray(f.options)||!f.options.length||f.options.length>50)throw Error('Add 1–50 dropdown options');o.options=f.options.map(x=>irmsText_(x,160));if(new Set(o.options).size!==o.options.length)throw Error('Duplicate dropdown option');}
 if(f.type==='formula'){const a=f.formula;if(!a||!['add','subtract','multiply','divide','percent'].includes(a.op)||![a.left,a.right].every(k=>['number','formula'].includes(prior.get(k))))throw Error('Formula must refer to preceding numeric fields: '+o.label);o.formula={op:a.op,left:a.left,right:a.right};}
 if(f.type==='grid'){o.columns=irmsFields_(f.columns,true);o.maxRows=f.maxRows===undefined?20:f.maxRows;if(!Number.isInteger(o.maxRows)||o.maxRows<1||o.maxRows>50)throw Error('Grid row limit must be 1–50');}
 if(f.prefill&&f.prefill!=='manual'){
 if(nested||!['number','text','date','select'].includes(f.type)||!['bank','previous'].includes(f.prefill))throw Error('Invalid prefill configuration');
 o.prefill=f.prefill;if(o.prefill==='bank')o.bankKey=irmsBankKey_(f.bankKey);
 }
 prior.set(key,f.type);return o;
 });
}
function irmsFormula_(f,values){
 const x=values[f.formula.left],y=values[f.formula.right];if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 const op=f.formula.op;const v=op==='add'?x+y:op==='subtract'?x-y:op==='multiply'?x*y:y===0?null:op==='percent'?x/y*100:x/y;
 return Number.isFinite(v)?v:null;
}
function irmsCalculate_(fields,values){fields.filter(f=>f.type==='formula').forEach(f=>values[f.key]=irmsFormula_(f,values));return values;}
function irmsDateValid_(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
function irmsValidateValues_(fields,input,submit){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid field values');
 const values={};
 for(const f of fields){
 const v=Object.prototype.hasOwnProperty.call(input,f.key)?input[f.key]:null;
 if(f.type==='formula'){values[f.key]=irmsFormula_(f,values);if(submit&&f.required&&values[f.key]===null)throw Error('Cannot calculate: '+f.label);continue;}
 if(f.type==='grid'){
  if(v!==null&&v!==undefined&&!Array.isArray(v))throw Error('Invalid grid: '+f.label);
  const rows=v||[];if(rows.length>f.maxRows)throw Error('Too many rows: '+f.label);
  if(submit&&f.required&&!rows.length)throw Error('Required: '+f.label);
  values[f.key]=rows.map(row=>irmsValidateValues_(f.columns,row,submit));continue;
 }
 if(v===''||v==null){if(submit&&f.required)throw Error('Required: '+f.label);values[f.key]=null;continue;}
 if(f.type==='number'){if(!Number.isFinite(v)||f.min!==undefined&&v<f.min||f.max!==undefined&&v>f.max)throw Error('Invalid number or range: '+f.label);values[f.key]=v;}
 else if(f.type==='date'){if(!irmsDateValid_(v))throw Error('Invalid date: '+f.label);values[f.key]=v;}
 else if(f.type==='select'){if(!f.options.includes(v))throw Error('Invalid option: '+f.label);values[f.key]=v;}
 else values[f.key]=irmsText_(v,2000);
 }
 return values;
}

function irmsMutate(op,p){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try {
 const a=irmsActor_(),db=irmsDb_(),ws=irmsRead_(db,'workspaces'),off=irmsRead_(db,'offices'),ts=irmsRead_(db,'templates'),as=irmsRead_(db,'assignments'),rs=irmsRead_(db,'returns');
 let o,tab;const need=(w,office,kind)=>{irmsGet_(ws,w);if(!irmsCan_(a,off,w,office,kind))throw Error('Access denied');};
 if(op==='workspace'){if(!a.master)throw Error('Access denied');tab='workspaces';o={id:irmsId_(),name:irmsText_(p.name,150)};}
 else if(op==='office'){need(p.workspace,'','org');if(p.parent&&irmsGet_(off,p.parent).workspace!==p.workspace)throw Error('Wrong workspace');tab='offices';o={id:irmsId_(),workspace:p.workspace,parent:p.parent||'',name:irmsText_(p.name,150)};}
 else if(op==='role'){need(p.workspace,'','org');const email=irmsText_(p.email,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['orgAdmin','officeAdmin','operator','viewer'].includes(p.role))throw Error('Invalid role');if(p.role==='orgAdmin'&&!a.master)throw Error('Only owner can appoint organisation administrators');if(p.role!=='orgAdmin'&&irmsGet_(off,p.office).workspace!==p.workspace)throw Error('Wrong office');tab='roles';o={id:irmsId_(),workspace:p.workspace,email,role:p.role,office:p.role==='orgAdmin'?'':p.office,active:true};}
 else if(op==='revoke'){o=irmsGet_(irmsRead_(db,'roles'),p.id);need(o.workspace,'','org');if(o.role==='orgAdmin'&&!a.master)throw Error('Only owner can revoke organisation administrators');o.active=false;tab='roles';}
 else if(op==='template'){need(p.workspace,'','org');tab='templates';o={id:irmsId_(),workspace:p.workspace,name:irmsText_(p.name,150),fields:irmsFields_(p.fields),version:1,family:irmsId_()};}
 else if(op==='replicate'){need(p.workspace,'','org');const src=irmsGet_(ts,p.source);need(src.workspace,'','org');tab='templates';o={id:irmsId_(),workspace:p.workspace,name:irmsText_(p.name,150),fields:src.fields,version:1,family:irmsId_(),source:src.id};}
 else if(op==='version'){need(p.workspace,'','org');const src=irmsGet_(ts,p.source);if(src.workspace!==p.workspace)throw Error('Wrong workspace');const family=src.family||src.id;if(ts.some(t=>(t.family||t.id)===family&&t.version>src.version))throw Error('Select latest version');tab='templates';o={id:irmsId_(),workspace:p.workspace,name:irmsText_(p.name,150),fields:irmsFields_(p.fields),version:src.version+1,family,source:src.id};}
 else if(op==='assign'){need(p.workspace,'','org');const office=irmsGet_(off,p.office),t=irmsGet_(ts,p.template);if(office.workspace!==p.workspace||t.workspace!==p.workspace)throw Error('Wrong workspace');if(!['monthly','quarterly','halfyearly','annual','once'].includes(p.frequency))throw Error('Invalid frequency');if(as.some(x=>x.office===p.office&&x.template===p.template&&x.frequency===p.frequency))throw Error('Already assigned');tab='assignments';o={id:irmsId_(),workspace:p.workspace,office:p.office,template:p.template,frequency:p.frequency,dueDays:irmsDueDays_(p.dueDays),startPeriod:irmsStart_(p.frequency,p.startPeriod)};}
 else if(op==='return'){if(!p||typeof p.submit!=='boolean')throw Error('Invalid submission');const x=irmsGet_(as,p.assignment);need(x.workspace,x.office,'write');if(!irmsPeriodValid_(x.frequency,p.period)|| (x.startPeriod&&p.period<x.startPeriod))throw Error('Invalid reporting period');const t=irmsGet_(ts,x.template),old=rs.find(r=>r.assignment===x.id&&r.period===p.period);if(old&&old.status==='submitted')throw Error('Submitted return is locked');if((old?old.rev:0)!==p.rev)throw Error('Return changed; refresh');const values=irmsValidateValues_(t.fields,p.values,p.submit),sources=irmsSaveSources_(db,x,t,p.period,values,p.sources,old);tab='returns';o={id:old?old.id:irmsId_(),workspace:x.workspace,office:x.office,assignment:x.id,template:t.id,period:p.period,values,sources,fields:t.fields,status:p.submit?'submitted':'draft',rev:(old?old.rev:0)+1,updated:new Date().toISOString()};}
 else throw Error('Unknown action');
 irmsPut_(db,tab,o);irmsAudit_(db,a,op,o.id);return {ok:true,id:o.id};
 } finally {lock.releaseLock();}
}
function irmsCompile(workspace,office,template,period){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices');if(!irmsCan_(a,off,workspace,office,'read'))throw Error('Access denied');
 if(irmsGet_(off,office).workspace!==workspace)throw Error('Wrong workspace');const t=irmsGet_(irmsRead_(db,'templates'),template);if(t.workspace!==workspace)throw Error('Wrong workspace');
 const assignments=irmsRead_(db,'assignments').filter(x=>x.workspace===workspace&&x.template===template&&irmsPeriodValid_(x.frequency,period)&&irmsWithin_(off,x.office,office)&&irmsCan_(a,off,workspace,x.office,'read'));
 const ids=new Set(assignments.filter(x=>!x.startPeriod||period>=x.startPeriod).map(x=>x.id)),rows=irmsRead_(db,'returns').filter(r=>ids.has(r.assignment)&&r.period===period), totals={};
 t.fields.filter(f=>f.type==='number').forEach(f=>{const vals=rows.map(r=>r.values[f.key]).filter(v=>typeof v==='number');totals[f.key]=vals.length?vals.reduce((s,v)=>s+v,0):null;});
 irmsCalculate_(t.fields,totals);
 return {expected:ids.size,submitted:rows.filter(r=>r.status==='submitted').length,totals,rows:rows.map(r=>({office:irmsGet_(off,r.office).name,status:r.status,values:r.values}))};
}

function irmsDueDays_(v){if(v===undefined||v==='')return 5;if(!Number.isInteger(v)||v<1||v>90)throw Error('Deadline must be 1–90 calendar days after period end');return v;}
function irmsStart_(freq,p){if(!p)return irmsPeriods_(new Date())[freq];if(!irmsPeriodValid_(freq,p))throw Error('Invalid starting period');return p;}
function irmsMonth_(n){return Math.floor(n/12)+'-'+String(n%12+1).padStart(2,'0');}
function irmsMonths_(period){
 if(irmsPeriodValid_('monthly',period))return [period];
 if(!['quarterly','halfyearly','annual'].some(f=>irmsPeriodValid_(f,period)))throw Error('Select a valid financial period');
 const y=Number(period.slice(0,4)),q=period.match(/-Q([1-4])$/),h=period.match(/-H([12])$/),start=y*12+3+(q?(Number(q[1])-1)*3:h?(Number(h[1])-1)*6:0),count=q?3:h?6:12;
 return Array.from({length:count},(_,i)=>irmsMonth_(start+i));
}
function irmsDeadline_(period,days){
 if(period==='once')return null;
 const months=irmsMonths_(period),last=months[months.length-1],y=Number(last.slice(0,4)),m=Number(last.slice(5));
 return new Date(Date.UTC(y,m,irmsDueDays_(days))).toISOString().slice(0,10);
}
function irmsRecentPeriods_(freq,today){
 const year=Number(today.slice(0,4)),month=Number(today.slice(5,7)),n=year*12+month-1;
 if(freq==='once')return ['once'];
 const step=({monthly:1,quarterly:3,halfyearly:6,annual:12})[freq];if(!step)throw Error('Invalid frequency');
 return Array.from({length:3},(_,i)=>{const v=n-i*step,y=Math.floor(v/12),m=v%12+1,fy=m>=4?y:y-1,offset=(m+8)%12;return freq==='monthly'?irmsMonth_(v):freq==='quarterly'?fy+'-FY-Q'+(Math.floor(offset/3)+1):freq==='halfyearly'?fy+'-FY-H'+(Math.floor(offset/6)+1):fy+'-FY';});
}
function irmsCalendar(workspace){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),today=Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd');
 if(!a.master&&!a.roles.some(r=>r.workspace===workspace))throw Error('Access denied');
 const ts=irmsRead_(db,'templates'),rs=irmsRead_(db,'returns'),as=irmsRead_(db,'assignments').filter(x=>x.workspace===workspace&&irmsCan_(a,off,workspace,x.office,'read'));
 return as.flatMap(x=>irmsRecentPeriods_(x.frequency,today).filter(p=>!x.startPeriod||p>=x.startPeriod).map(period=>{const r=rs.find(r=>r.assignment===x.id&&r.period===period),due=irmsDeadline_(period,x.dueDays);return {assignment:x.id,office:irmsGet_(off,x.office).name,report:irmsGet_(ts,x.template).name,period,due,status:r&&r.status==='submitted'?'Submitted':due&&due<today?'Overdue':r?'Draft':'Pending'};})).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
}
function irmsMonthlyRollup_(fields,months,assignments,returns){
 const rows=assignments.map(a=>{
  const expected=months.filter(m=>!a.startPeriod||m>=a.startPeriod);
  const byMonth=new Map(returns.filter(r=>r.assignment===a.id&&r.status==='submitted'&&expected.includes(r.period)).map(r=>[r.period,r]));
  const values={},missing=expected.filter(m=>!byMonth.has(m));
  fields.filter(f=>f.type==='number').forEach(f=>{
   const v=expected.map(m=>byMonth.get(m)?.values[f.key]);
   if(f.periodRule==='latest'){const final=v[v.length-1];values[f.key]=typeof final==='number'?final:null;}
   else if(f.periodRule==='sum'){values[f.key]=expected.length&&v.every(x=>typeof x==='number')?v.reduce((s,x)=>s+x,0):null;}
   else values[f.key]=null;
  });
  irmsCalculate_(fields,values);return {office:a.office,expected:expected.length,submitted:byMonth.size,missing,values};
 }).filter(r=>r.expected);
 const totals={};fields.filter(f=>f.type==='number').forEach(f=>{const v=rows.map(r=>r.values[f.key]);totals[f.key]=v.length&&v.every(x=>typeof x==='number')?v.reduce((s,x)=>s+x,0):null;});
 irmsCalculate_(fields,totals);return {expected:rows.reduce((s,r)=>s+r.expected,0),submitted:rows.reduce((s,r)=>s+r.submitted,0),rows,totals};
}
function irmsCompilePeriods(workspace,office,template,period){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices');if(!irmsCan_(a,off,workspace,office,'read')||irmsGet_(off,office).workspace!==workspace)throw Error('Access denied');
 const t=irmsGet_(irmsRead_(db,'templates'),template);if(t.workspace!==workspace)throw Error('Wrong workspace');
 const months=irmsMonths_(period);if(months.length<2)throw Error('Choose quarterly, half-yearly or annual period');
 const assignments=irmsRead_(db,'assignments').filter(x=>x.workspace===workspace&&x.template===template&&x.frequency==='monthly'&&irmsWithin_(off,x.office,office)&&irmsCan_(a,off,workspace,x.office,'read'));
 const ids=new Set(assignments.map(x=>x.id)),rs=irmsRead_(db,'returns').filter(r=>ids.has(r.assignment));
 const result=irmsMonthlyRollup_(t.fields,months,assignments,rs);result.rows.forEach(r=>r.office=irmsGet_(off,r.office).name);return result;
}

/** Replication Centre: configuration only; never reads or copies returns or roles. */
function irmsReplicationPlan_(offices,templates,assignments,p,periods){
 if(!p||!Array.isArray(p.sourceAssignments)||!Array.isArray(p.destinations))throw Error('Select reports and destination offices');
 const src=irmsGet_(offices,p.sourceOffice),sourceIds=[...new Set(p.sourceAssignments)].sort(),destinationIds=[...new Set(p.destinations)].sort();
 if(!sourceIds.length||!destinationIds.length||sourceIds.length*destinationIds.length>250)throw Error('Select 1–250 report/office combinations');
 if(!['retain','current'].includes(p.startMode))throw Error('Select starting-period mode');
 const source=sourceIds.map(id=>{const a=irmsGet_(assignments,id);if(a.office!==src.id||a.workspace!==src.workspace)throw Error('Invalid source assignment');const t=irmsGet_(templates,a.template);if(t.workspace!==src.workspace)throw Error('Invalid source template');return {a,t};});
 const targets=destinationIds.map(id=>{const o=irmsGet_(offices,id);if(o.id===src.id)throw Error('Source office cannot be a destination');return o;});
 const rows=[],copies=new Map(),planned=new Map();
 const norm=s=>String(s).trim().toLowerCase();
 for(const o of targets)for(const {a,t} of source){
  const same=o.workspace===src.workspace,key=o.workspace+'|'+t.id;
  const exact=same?t:templates.find(x=>x.workspace===o.workspace&&x.replicationSource===t.id&&JSON.stringify(x.fields)===JSON.stringify(t.fields));
  const start=p.startMode==='current'?periods[a.frequency]:(a.startPeriod||periods[a.frequency]);
  if(!irmsPeriodValid_(a.frequency,start))throw Error('Invalid source period');
  const due=irmsDueDays_(a.dueDays),targetTemplate=exact?.id||null;
  const row={destination:o.id,workspace:o.workspace,office:o.name,sourceAssignment:a.id,sourceTemplate:t.id,report:t.name,sourceVersion:t.version,frequency:a.frequency,startPeriod:start,dueDays:due,targetTemplate,copyKey:same?null:key,status:'create',reason:targetTemplate?'Reuse exact template':'Copy template definition'};
  const matches=assignments.filter(x=>x.office===o.id&&x.workspace===o.workspace&&x.frequency===a.frequency).map(x=>({a:x,t:templates.find(y=>y.id===x.template)}));
  const duplicate=matches.find(x=>x.a.template===targetTemplate);
  const conflict=matches.find(x=>x.t&&((same&&(x.t.family||x.t.id)===(t.family||t.id))||(!same&&x.t.replicationSource===t.id)||norm(x.t.name)===norm(t.name)));
  const planKey=o.id+'|'+norm(t.name)+'|'+a.frequency;
  if(duplicate){row.status='skip';row.reason='Already assigned; existing schedule unchanged';}
  else if(conflict){row.status='conflict';row.reason='Existing related or same-name report at this frequency';}
  else if(planned.has(planKey)){row.status='conflict';row.reason='Multiple selected source versions or same-name reports';}
  else if(!same&&!exact&&templates.some(x=>x.workspace===o.workspace&&norm(x.name)===norm(t.name))){row.status='conflict';row.reason='Destination has same-name template; resolve in Report library';}
  if(row.status==='create'){
    planned.set(planKey,true);
    if(!same&&!exact)copies.set(key,{key,workspace:o.workspace,source:t.id,name:t.name,fields:t.fields,sourceVersion:t.version});
  }
  rows.push(row);
 }
 // Different versions of the same source report must not produce ambiguous copies even
 // when they go to different offices in the same destination workspace.
 const byName=new Map();for(const x of copies.values()){const k=x.workspace+'|'+norm(x.name);if(byName.has(k)&&byName.get(k)!==x.key){for(const r of rows)if(r.copyKey===x.key||r.copyKey===byName.get(k)){r.status='conflict';r.reason='Multiple source definitions share the destination template name';}}else byName.set(k,x.key);}
 const activeCopies=[...copies.values()].filter(x=>rows.some(r=>r.copyKey===x.key&&r.status==='create'));
 return {sourceOffice:src.id,rows,copies:activeCopies,summary:{create:rows.filter(r=>r.status==='create').length,skip:rows.filter(r=>r.status==='skip').length,conflict:rows.filter(r=>r.status==='conflict').length,templates:activeCopies.length}};
}
function irmsReplicationContext_(p){
 const actor=irmsActor_(),db=irmsDb_(),offices=irmsRead_(db,'offices'),templates=irmsRead_(db,'templates'),assignments=irmsRead_(db,'assignments');
 if(!p||!Array.isArray(p.destinations)||p.destinations.length>250)throw Error('Invalid destination selection');
 const source=irmsGet_(offices,p.sourceOffice);
 if(!irmsCan_(actor,offices,source.workspace,'','org'))throw Error('Access denied');
 p.destinations.forEach(id=>{const o=irmsGet_(offices,id);if(!irmsCan_(actor,offices,o.workspace,'','org'))throw Error('Access denied');});
 return {actor,db,plan:irmsReplicationPlan_(offices,templates,assignments,p,irmsPeriods_(new Date()))};
}
function irmsReplicationFingerprint_(plan){return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(plan),Utilities.Charset.UTF_8));}
function irmsPreviewReplication(p){
 const {plan}=irmsReplicationContext_(p);
 return {rows:plan.rows,summary:plan.summary,fingerprint:irmsReplicationFingerprint_(plan)};
}
function irmsApplyReplication(p,fingerprint){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const {actor,db,plan}=irmsReplicationContext_(p);
  if(irmsReplicationFingerprint_(plan)!==fingerprint)throw Error('Configuration changed. Preview again before applying.');
  if(plan.summary.conflict)throw Error('Resolve conflicts before applying.');
  const copied=new Map();let templatesCreated=0,assignmentsCreated=0;
  // Templates and assignments are individually durable. On interruption, re-preview;
  // exact copied templates and existing assignments are reused rather than duplicated.
  for(const x of plan.copies){
   const t={id:irmsId_(),workspace:x.workspace,name:x.name,fields:irmsFields_(x.fields),version:1,family:irmsId_(),replicationSource:x.source,sourceVersion:x.sourceVersion};
   irmsPut_(db,'templates',t);copied.set(x.key,t.id);templatesCreated++;irmsAudit_(db,actor,'replication.template',t.id);
  }
  for(const row of plan.rows.filter(r=>r.status==='create')){
   const template=row.targetTemplate||copied.get(row.copyKey);if(!template)throw Error('Destination template unavailable');
   const a={id:irmsId_(),workspace:row.workspace,office:row.destination,template,frequency:row.frequency,startPeriod:row.startPeriod,dueDays:row.dueDays};
   irmsPut_(db,'assignments',a);assignmentsCreated++;irmsAudit_(db,actor,'replication.assignment',a.id);
  }
  return {templatesCreated,assignmentsCreated,skipped:plan.summary.skip};
 }finally{lock.releaseLock();}
}

/** Named, immutable configuration snapshots. Never copy submissions or user access. */
function irmsBlueprintSnapshot_(offices,templates,assignments,workspace,root){
 const all=offices.filter(o=>o.workspace===workspace);if(root)irmsGet_(all,root);
 const pending=all.filter(o=>!root||irmsWithin_(all,o.id,root)),order=[];
 if(!pending.length||pending.length>100)throw Error('Blueprint must contain 1–100 offices');
 while(pending.length){
  const i=pending.findIndex(o=>o.id===root||!o.parent||order.some(x=>x.id===o.parent));
  if(i<0)throw Error('Invalid hierarchy: missing parent or cycle');
  const o=pending.splice(i,1)[0],parent=o.id===root?'':o.parent||'',name=irmsText_(o.name,150);
  if(order.some(x=>x.parent===parent&&x.name.toLowerCase()===name.toLowerCase()))throw Error('Duplicate sibling office names');
  order.push({id:o.id,parent,name});
 }
 const ids=new Set(order.map(o=>o.id)),aa=assignments.filter(a=>a.workspace===workspace&&ids.has(a.office));
 if(aa.length>200)throw Error('Blueprint limited to 200 assignments');
 const ts=[...new Set(aa.map(a=>a.template))].map(id=>{const t=irmsGet_(templates,id);if(t.workspace!==workspace)throw Error('Invalid template scope');return {id:t.id,family:t.family||t.id,name:irmsText_(t.name,150),version:t.version||1,fields:irmsFields_(t.fields)};});
 const mapped=aa.map(a=>{if(!['monthly','quarterly','halfyearly','annual','once'].includes(a.frequency)||a.startPeriod&&!irmsPeriodValid_(a.frequency,a.startPeriod))throw Error('Invalid schedule');return {id:a.id,office:a.office,template:a.template,frequency:a.frequency,startPeriod:a.startPeriod||'',dueDays:irmsDueDays_(a.dueDays)};});
 if(new Set(mapped.map(a=>a.office+'|'+a.template+'|'+a.frequency)).size!==mapped.length)throw Error('Duplicate source assignments');
 return {offices:order,templates:ts,assignments:mapped};
}
function irmsBlueprintCreate(p){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices');irmsGet_(irmsRead_(db,'workspaces'),p.workspace);
 if(!irmsCan_(a,off,p.workspace,'','org'))throw Error('Access denied');
 const name=irmsText_(p.name,150);if(irmsRead_(db,'blueprints').some(b=>b.workspace===p.workspace&&b.name.toLowerCase()===name.toLowerCase()))throw Error('Blueprint name already exists');
 const b={id:irmsId_(),workspace:p.workspace,name,kind:p.root?'office':'organisation',created:new Date().toISOString(),snapshot:irmsBlueprintSnapshot_(off,irmsRead_(db,'templates'),irmsRead_(db,'assignments'),p.workspace,p.root||'')};
 irmsPut_(db,'blueprints',b);irmsAudit_(db,a,'blueprint.create',b.id);return {id:b.id};}finally{lock.releaseLock();}
}
function irmsBlueprintList(){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),can=w=>irmsCan_(a,off,w,'','org');
 const blueprints=irmsRead_(db,'blueprints').filter(b=>can(b.workspace)).map(b=>({id:b.id,workspace:b.workspace,name:b.name,kind:b.kind,created:b.created,offices:b.snapshot.offices.length,templates:b.snapshot.templates.length,assignments:b.snapshot.assignments.length}));
 const jobs=irmsRead_(db,'blueprintJobs').filter(j=>(a.master||j.actor===a.email)&&can(j.sourceWorkspace)&&(j.mode==='new'?a.master:can(j.workspace))).map(j=>({id:j.id,name:j.name,status:j.status,created:j.created,workspace:j.workspace}));
 return {blueprints,jobs};
}
function irmsEqualFields_(a,b){return JSON.stringify(irmsFields_(a))===JSON.stringify(irmsFields_(b));}
function irmsBlueprintPlan_(b,p,workspaces,offices,templates,periods){
 const norm=v=>String(v).trim().toLowerCase(),s=b.snapshot;
 if(!['new','existing'].includes(p.mode)||!['current','retain'].includes(p.startMode))throw Error('Invalid deployment options');
 const isNew=p.mode==='new',name=irmsText_(p.name,150);let target='',parent='';
 if(isNew){if(workspaces.some(w=>norm(w.name)===norm(name)))throw Error('Workspace name already exists');}
 else{target=irmsGet_(workspaces,p.destination).id;parent=p.parent||'';
 if(parent&&irmsGet_(offices,parent).workspace!==target)throw Error('Parent outside destination');
 if(b.kind!=='office'||s.offices.filter(o=>!o.parent).length!==1)throw Error('Only an office blueprint can be added to an existing workspace');
 if(offices.some(o=>o.workspace===target&&(o.parent||'')===parent&&norm(o.name)===norm(name)))throw Error('Office name already exists under this parent');}
 const mapped=s.offices.map(o=>({id:o.id,parent:o.parent,name:!isNew&&!o.parent?name:o.name}));
 const tm=s.templates.map(t=>{const exact=!isNew&&templates.find(x=>x.workspace===target&&(x.id===t.id||x.blueprintSource===t.id)&&irmsEqualFields_(x.fields,t.fields));
 if(!isNew&&!exact&&templates.some(x=>x.workspace===target&&norm(x.name)===norm(t.name)))throw Error('Conflicting destination report: '+t.name);
 return {source:t.id,reuse:exact?exact.id:'',family:t.family,name:t.name,version:t.version,fields:t.fields};});
 const aa=s.assignments.map(a=>{const startPeriod=p.startMode==='retain'&&a.startPeriod?a.startPeriod:periods[a.frequency];if(!irmsPeriodValid_(a.frequency,startPeriod))throw Error('Invalid reporting period');return {...a,startPeriod};});
 return {blueprint:b.id,sourceWorkspace:b.workspace,mode:p.mode,name,target,parent,offices:mapped,templates:tm,assignments:aa};
}
function irmsBlueprintContext_(p){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),b=irmsGet_(irmsRead_(db,'blueprints'),p.blueprint);
 if(!irmsCan_(a,off,b.workspace,'','org'))throw Error('Access denied');
 if(p.mode==='new'&&!a.master)throw Error('Only master administrator can create a workspace');
 if(p.mode==='existing'&&!irmsCan_(a,off,p.destination,'','org'))throw Error('Access denied');
 return {a,db,plan:irmsBlueprintPlan_(b,p,irmsRead_(db,'workspaces'),off,irmsRead_(db,'templates'),irmsPeriods_(new Date()))};
}
function irmsPreviewBlueprint(p){
 const {plan}=irmsBlueprintContext_(p);return {fingerprint:irmsReplicationFingerprint_(plan),offices:plan.offices,templates:plan.templates.map(t=>({name:t.name,version:t.version,action:t.reuse?'Reuse':'Create'})),assignments:plan.assignments.length};
}
function irmsBlueprintExecute_(db,a,j){
 const plan=j.plan;
 // Stable job-derived IDs permit retry after an interrupted, non-transactional write.
 const put=(tab,o)=>{const rows=irmsRead_(db,tab),old=rows.find(x=>x.id===o.id);
 if(old){if(JSON.stringify(old)!==JSON.stringify(o))throw Error('Deployment record changed; administrator review required');return;}
 const norm=x=>String(x).trim().toLowerCase();
 if(tab==='workspaces'&&rows.some(x=>norm(x.name)===norm(o.name)))throw Error('Workspace name now exists');
 if(tab==='offices'&&rows.some(x=>x.workspace===o.workspace&&(x.parent||'')===o.parent&&norm(x.name)===norm(o.name)))throw Error('Office name now exists');
 if(tab==='templates'&&rows.some(x=>x.workspace===o.workspace&&norm(x.name)===norm(o.name)&&!String(x.id).startsWith(j.id+'-template-')))throw Error('Template name now exists');
 irmsPut_(db,tab,o);irmsAudit_(db,a,'blueprint.'+tab,o.id);};
 if(j.mode==='new')put('workspaces',{id:j.workspace,name:plan.name});
 if(plan.parent&&irmsGet_(irmsRead_(db,'offices'),plan.parent).workspace!==j.workspace)throw Error('Destination parent changed');
 const oi=new Map(plan.offices.map((o,i)=>[o.id,j.id+'-office-'+i]));
 for(const o of plan.offices)put('offices',{id:oi.get(o.id),workspace:j.workspace,parent:o.parent?oi.get(o.parent):plan.parent,name:o.name});
 const ti=new Map(),families=new Map();
 plan.templates.forEach((t,i)=>{if(t.reuse){const existing=irmsGet_(irmsRead_(db,'templates'),t.reuse);if(existing.workspace!==j.workspace||!irmsEqualFields_(existing.fields,t.fields))throw Error('Reused template changed');ti.set(t.source,t.reuse);return;}
 if(!families.has(t.family))families.set(t.family,j.id+'-family-'+families.size);const id=j.id+'-template-'+i;ti.set(t.source,id);
 put('templates',{id,workspace:j.workspace,name:t.name,fields:t.fields,version:t.version,family:families.get(t.family),blueprintSource:t.source});});
 plan.assignments.forEach((x,i)=>put('assignments',{id:j.id+'-assignment-'+i,workspace:j.workspace,office:oi.get(x.office),template:ti.get(x.template),frequency:x.frequency,startPeriod:x.startPeriod,dueDays:x.dueDays}));
 j.status='completed';irmsPut_(db,'blueprintJobs',j);irmsAudit_(db,a,'blueprint.completed',j.id);
 return {job:j.id,workspace:j.workspace,offices:plan.offices.length,templates:plan.templates.filter(t=>!t.reuse).length,assignments:plan.assignments.length};
}
function irmsApplyBlueprint(p,fingerprint){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{const {a,db,plan}=irmsBlueprintContext_(p);if(irmsReplicationFingerprint_(plan)!==fingerprint)throw Error('Configuration changed; preview again');
 const j={id:irmsId_(),actor:a.email,sourceWorkspace:plan.sourceWorkspace,mode:plan.mode,name:plan.name,workspace:plan.mode==='new'?irmsId_():plan.target,status:'pending',created:new Date().toISOString(),plan};
 irmsPut_(db,'blueprintJobs',j);return irmsBlueprintExecute_(db,a,j);}finally{lock.releaseLock();}
}
function irmsResumeBlueprint(id){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),j=irmsGet_(irmsRead_(db,'blueprintJobs'),id);
 if((!a.master&&j.actor!==a.email)||!irmsCan_(a,off,j.sourceWorkspace,'','org')||(j.mode==='new'?!a.master:!irmsCan_(a,off,j.workspace,'','org')))throw Error('Access denied');
 if(j.status==='completed')return {job:j.id,workspace:j.workspace,alreadyCompleted:true};return irmsBlueprintExecute_(db,a,j);}finally{lock.releaseLock();}
}

/** Identity-bound access URLs: a URL never grants anonymous or administrative authority. */
function irmsEmail_(){const email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();if(!email)throw Error('Verified institutional identity required');return email;}
function irmsLinkManager_(actor,offices,w,o){
 return actor.master||actor.roles.some(r=>r.active!==false&&r.workspace===w&&(r.role==='orgAdmin'||r.role==='officeAdmin'&&r.office&&irmsWithin_(offices,o,r.office)));
}
function irmsLinkState_(link,now){return link.state==='revoked'?'revoked':(!Number.isFinite(link.expires)||link.expires<=now)?'expired':link.state==='paused'?'paused':link.state==='active'?'active':'invalid';}
function irmsLinkGuard_(link,email,now,action){
 if(!link||link.recipient!==email||irmsLinkState_(link,now)!=='active')throw Error('Access unavailable');
 if(!['view','draft','submit'].includes(link.permission))throw Error('Access unavailable');
 if(action==='view')return;
 if(action==='draft'&&['draft','submit'].includes(link.permission))return;
 if(action==='submit'&&link.permission==='submit')return;
 throw Error('This link does not permit that action');
}
function irmsLinkDays_(v){if(!Number.isInteger(v)||v<1||v>90)throw Error('Validity must be 1–90 days');return v;}
function irmsLinkTransition_(link,op,now,days){
 const state=irmsLinkState_(link,now);
 if(state==='revoked')throw Error('Revoked links cannot be reactivated');
 if(op==='revoke')return {...link,state:'revoked',updated:new Date(now).toISOString()};
 if(state==='expired')throw Error('Expired link: issue a new link');
 if(op==='pause'&&state==='active')return {...link,state:'paused',updated:new Date(now).toISOString()};
 if(op==='resume'&&state==='paused')return {...link,state:'active',updated:new Date(now).toISOString()};
 if(op==='renew'&&['active','paused'].includes(state))return {...link,expires:now+irmsLinkDays_(days)*86400000,updated:new Date(now).toISOString()};
 throw Error('Invalid link action');
}
function irmsAccessContext_(id,action='view'){
 const email=irmsEmail_(),db=irmsDb_();
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id))throw Error('Access unavailable');
 const link=irmsRead_(db,'accessLinks').find(l=>l.id===id);irmsLinkGuard_(link,email,Date.now(),action);
 const off=irmsRead_(db,'offices'),owner=PropertiesService.getScriptProperties().getProperty('IRMS_OWNER');
 const issuer={master:link.issuer===owner,roles:irmsRead_(db,'roles').filter(r=>r.email===link.issuer&&r.active)};
 const assignment=irmsGet_(irmsRead_(db,'assignments'),link.assignment);
 if(assignment.workspace!==link.workspace||assignment.office!==link.office||!irmsLinkManager_(issuer,off,link.workspace,link.office)||!irmsPeriodValid_(assignment.frequency,link.period)||(assignment.startPeriod&&link.period<assignment.startPeriod))throw Error('Access unavailable');
 const t=irmsGet_(irmsRead_(db,'templates'),assignment.template);if(t.workspace!==link.workspace)throw Error('Access unavailable');
 return {email,db,link,assignment,t,office:irmsGet_(off,link.office)};
}
function irmsLinkUrl_(id){const url=ScriptApp.getService().getUrl();return url?url+'?access='+encodeURIComponent(id):'';}
function irmsCreateAccessLink(p){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
 const actor=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),x=irmsGet_(irmsRead_(db,'assignments'),p.assignment);
 if(!irmsLinkManager_(actor,off,x.workspace,x.office))throw Error('Access denied');
 if(!irmsPeriodValid_(x.frequency,p.period)||(x.startPeriod&&p.period<x.startPeriod))throw Error('Invalid period');
 const recipient=irmsText_(p.recipient,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))throw Error('Invalid recipient email');
 if(!['view','draft','submit'].includes(p.permission))throw Error('Invalid permission');
 const now=Date.now(),o={id:irmsId_(),workspace:x.workspace,office:x.office,assignment:x.id,period:p.period,recipient,permission:p.permission,issuer:actor.email,state:'active',created:new Date(now).toISOString(),expires:now+irmsLinkDays_(p.days)*86400000};
 irmsPut_(db,'accessLinks',o);irmsAudit_(db,actor,'access.create',o.id);return {id:o.id,url:irmsLinkUrl_(o.id)};
 }finally{lock.releaseLock();}
}
function irmsAccessLinks(workspace){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),as=irmsRead_(db,'assignments'),ts=irmsRead_(db,'templates'),now=Date.now();
 const links=irmsRead_(db,'accessLinks').filter(l=>l.workspace===workspace&&irmsLinkManager_(a,off,l.workspace,l.office));
 const ids=new Set(links.map(l=>l.id));
 return {links:links.map(l=>({id:l.id,office:irmsGet_(off,l.office).name,report:irmsGet_(ts,irmsGet_(as,l.assignment).template).name,period:l.period,recipient:l.recipient,permission:l.permission,state:irmsLinkState_(l,now),expires:new Date(l.expires).toISOString(),url:irmsLinkUrl_(l.id)})),
 history:irmsRead_(db,'audit').filter(r=>ids.has(r.target)&&String(r.op).startsWith('access.')).slice(-100).reverse()};
}
function irmsManageAccessLink(id,op,days){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),l=irmsGet_(irmsRead_(db,'accessLinks'),id);
 if(!irmsLinkManager_(a,off,l.workspace,l.office))throw Error('Access denied');
 const updated=irmsLinkTransition_(l,op,Date.now(),days);irmsPut_(db,'accessLinks',updated);irmsAudit_(db,a,'access.'+op,id);return {ok:true};}finally{lock.releaseLock();}
}
function irmsLinkLoad(id){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{const {email,db,link,assignment,t,office}=irmsAccessContext_(id);
 const old=irmsRead_(db,'returns').find(r=>r.assignment===assignment.id&&r.period===link.period);
 irmsAudit_(db,{email},'access.open',id);
 return {office:office.name,report:t.name,period:link.period,permission:link.permission,fields:t.fields,values:old?old.values:{},printSettings:irmsPrintFor_(db,t.id),sources:old?.sources||{},status:old?old.status:'new',rev:old?old.rev:0,expires:new Date(link.expires).toISOString()};}finally{lock.releaseLock();}
}
function irmsLinkSave(id,p){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
 if(!p||typeof p.submit!=='boolean')throw Error('Invalid submission');
 const {email,db,link,assignment,t}=irmsAccessContext_(id,p.submit?'submit':'draft');
 const old=irmsRead_(db,'returns').find(r=>r.assignment===assignment.id&&r.period===link.period);
 if(old&&old.status==='submitted')throw Error('Submitted return is locked');
 if((old?old.rev:0)!==p.rev)throw Error('Return changed; refresh');
 const values=irmsValidateValues_(t.fields,p.values,p.submit),sources=irmsSaveSources_(db,assignment,t,link.period,values,p.sources,old);
 const o={id:old?old.id:irmsId_(),workspace:link.workspace,office:link.office,assignment:assignment.id,template:t.id,period:link.period,values,sources,fields:t.fields,status:p.submit?'submitted':'draft',rev:(old?old.rev:0)+1,updated:new Date().toISOString()};
 irmsPut_(db,'returns',o);irmsAudit_(db,{email},p.submit?'access.submit':'access.save',id);return {ok:true,rev:o.rev,status:o.status,values:o.values,sources:o.sources};
 }finally{lock.releaseLock();}
}

function irmsPreviewSchema(workspace,fields){const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices');irmsGet_(irmsRead_(db,'workspaces'),workspace);if(!irmsCan_(a,off,workspace,'','org'))throw Error('Access denied');return irmsFields_(fields);}

/** Central Data Bank: append-only office-specific scalar records with effective dates. */
function irmsBankKey_(key){const s=irmsText_(key,40);if(!/^[a-z][a-z0-9_]*$/.test(s)||['constructor','prototype','__proto__'].includes(s))throw Error('Use a valid lowercase data key');return s;}
function irmsBankValue_(type,value){if(type==='number'){if(!Number.isFinite(value))throw Error('Invalid number');return value;}if(type==='date'){if(!irmsDateValid_(value))throw Error('Invalid date');return value;}if(type==='text')return irmsText_(value,2000);throw Error('Invalid data type');}
function irmsBankManager_(a,offices,w,o){return irmsLinkManager_(a,offices,w,o);}
function irmsBankScope_(r,x){return r.workspace===x.workspace&&r.office===x.office;}
function irmsBankCurrent_(rows,x,key,asOf){
 return rows.filter(r=>irmsBankScope_(r,x)&&r.key===key&&r.effective<=asOf).sort((a,b)=>b.effective.localeCompare(a.effective)||b.version-a.version)[0]||null;
}
function irmsBankAsOf_(frequency,period,today){
 if(!irmsPeriodValid_(frequency,period)||!irmsDateValid_(today))throw Error('Invalid reporting period');
 if(frequency==='once')return today;
 const end=irmsDeadline_(period,1),d=new Date(end+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);
 return [today,d.toISOString().slice(0,10)].sort()[0];
}
function irmsPriorPeriod_(frequency,period){
 if(!irmsPeriodValid_(frequency,period))throw Error('Invalid reporting period');
 if(frequency==='once')return null;
 const first=irmsMonths_(period)[0],d=new Date(first+'-01T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);
 return irmsRecentPeriods_(frequency,d.toISOString().slice(0,10))[0];
}
function irmsBankList(workspace,office){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),o=irmsGet_(off,office);
 if(o.workspace!==workspace||!irmsBankManager_(a,off,workspace,office))throw Error('Access denied');
 const rows=irmsRead_(db,'dataBank').filter(r=>r.workspace===workspace&&r.office===office);
 const today=Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd'),keys=[...new Set(rows.map(r=>r.key))].sort();
 return {current:keys.map(k=>irmsBankCurrent_(rows,{workspace,office},k,today)).filter(Boolean),history:rows.slice().sort((a,b)=>b.created.localeCompare(a.created)||b.version-a.version).slice(0,200),total:rows.length,asOf:today};
}
function irmsBankAdd(p){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),o=irmsGet_(off,p.office);
 if(o.workspace!==p.workspace||!irmsBankManager_(a,off,o.workspace,o.id))throw Error('Access denied');
 const key=irmsBankKey_(p.key),label=irmsText_(p.label,160);
 if(!irmsDateValid_(p.effective))throw Error('Invalid effective date');
 const rows=irmsRead_(db,'dataBank').filter(r=>r.workspace===o.workspace&&r.office===o.id&&r.key===key);
 if(rows.some(r=>r.type!==p.type))throw Error('Data key type cannot change; create a new key');
 const value=irmsBankValue_(p.type,p.value);
 const r={id:irmsId_(),workspace:o.workspace,office:o.id,key,label,type:p.type,value,effective:p.effective,version:rows.reduce((m,x)=>Math.max(m,x.version),0)+1,created:new Date().toISOString(),actor:a.email};
 irmsPut_(db,'dataBank',r);irmsAudit_(db,a,'bank.add',r.id);return {id:r.id,version:r.version};
 }finally{lock.releaseLock();}
}
function irmsBankPrefill_(fields,x,period,bank,returns,today){
 const asOf=irmsBankAsOf_(x.frequency,period,today),prior=irmsPriorPeriod_(x.frequency,period),values={},sources={},warnings=[];
 const old=prior&&returns.find(r=>r.assignment===x.id&&irmsBankScope_(r,x)&&r.period===prior&&r.status==='submitted'&&r.template===x.template);
 fields.forEach(f=>{
 if(!['bank','previous'].includes(f.prefill))return;
 let v,ref;
 if(f.prefill==='bank'){
  const r=irmsBankCurrent_(bank,x,f.bankKey,asOf);
  if(r&&r.type===(f.type==='select'?'text':f.type)){v=r.value;ref={kind:'bank',id:r.id,key:r.key,effective:r.effective,version:r.version};}
 }else if(old&&(!x.startPeriod||prior>=x.startPeriod)){v=old.values[f.key];ref={kind:'previous',id:old.id,period:prior,revision:old.rev};}
 if(v===undefined||v===null||v===''){warnings.push(f.label+': no eligible source value');return;}
 try{values[f.key]=irmsValidateValues_([f],{[f.key]:v},false)[f.key];sources[f.key]=ref;}catch(e){warnings.push(f.label+': source does not meet field validation');}
 });
 return {values,sources,warnings,asOf,prior};
}
function irmsSourceMatch_(f,ref,value,x,period,bank,returns,today){
 if(!ref||value==null||!['bank','previous'].includes(f.prefill))return null;
 if(f.prefill==='bank'&&ref.kind==='bank'){
 const r=bank.find(r=>r.id===ref.id&&irmsBankScope_(r,x)&&r.key===f.bankKey&&r.type===(f.type==='select'?'text':f.type)&&r.effective<=irmsBankAsOf_(x.frequency,period,today));
 if(r&&r.value===value)return {kind:'bank',id:r.id,key:r.key,effective:r.effective,version:r.version};
 }
 if(f.prefill==='previous'&&ref.kind==='previous'){
 const prior=irmsPriorPeriod_(x.frequency,period);
 const r=prior&&(!x.startPeriod||prior>=x.startPeriod)&&returns.find(r=>r.id===ref.id&&r.assignment===x.id&&irmsBankScope_(r,x)&&r.period===prior&&r.template===x.template&&r.status==='submitted');
 if(r&&r.values[f.key]===value)return {kind:'previous',id:r.id,period:prior,revision:r.rev};
 }
 return null;
}
function irmsSaveSources_(db,x,t,period,values,refs,old){
 const fields=t.fields.filter(f=>f.prefill);if(!fields.length)return {};
 const today=Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd'),bank=fields.some(f=>f.prefill==='bank')?irmsRead_(db,'dataBank'):[],returns=fields.some(f=>f.prefill==='previous')?irmsRead_(db,'returns'):[];
 const result={};fields.forEach(f=>{
 const ref=refs&&Object.prototype.hasOwnProperty.call(refs,f.key)?refs[f.key]:null;
 // Keep the original saved provenance if the value was unchanged.
 if(old?.sources?.[f.key]&&old.values[f.key]===values[f.key]){result[f.key]=old.sources[f.key];return;}
 const match=irmsSourceMatch_(f,ref,values[f.key],x,period,bank,returns,today);if(match)result[f.key]=match;
 });return result;
}
function irmsPrefillFor_(db,x,t,period){
 if(!irmsPeriodValid_(x.frequency,period)||(x.startPeriod&&period<x.startPeriod))throw Error('Invalid period');
 if(irmsRead_(db,'returns').some(r=>r.assignment===x.id&&r.period===period&&r.status==='submitted'))throw Error('Submitted return is locked');
 const today=Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd');
 return irmsBankPrefill_(t.fields,x,period,irmsRead_(db,'dataBank'),irmsRead_(db,'returns'),today);
}
function irmsPrefillReturn(assignment,period){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),x=irmsGet_(irmsRead_(db,'assignments'),assignment);
 if(!irmsCan_(a,off,x.workspace,x.office,'write'))throw Error('Access denied');
 const t=irmsGet_(irmsRead_(db,'templates'),x.template);if(t.workspace!==x.workspace)throw Error('Invalid template');
 return irmsPrefillFor_(db,x,t,period);
}
function irmsLinkPrefill(id){const {db,assignment,t,link}=irmsAccessContext_(id,'draft');return irmsPrefillFor_(db,assignment,t,link.period);}

/** Print, import and export centre. No public files or external services. */
function irmsPrintOptions_(p){
 if(!p||!['A4 portrait','A4 landscape','A3 landscape'].includes(p.layout))throw Error('Invalid paper layout');
 const font=Number(p.font),margin=Number(p.margin);
 if(![9,10,11,12].includes(font)||![8,10,12,15,20].includes(margin))throw Error('Invalid print settings');
 return {layout:p.layout,font,margin,signature:p.signature!==false};
}
function irmsPrintFor_(db,id){const r=irmsRead_(db,'printSettings').find(x=>x.id===id);return r?irmsPrintOptions_(r):{layout:'A4 portrait',font:10,margin:12,signature:true};}
function irmsPrintSettings(workspace,template){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),t=irmsGet_(irmsRead_(db,'templates'),template);
 if(t.workspace!==workspace||(!irmsCan_(a,off,workspace,'','org')&&!irmsRead_(db,'assignments').some(x=>x.template===template&&x.workspace===workspace&&irmsCan_(a,off,workspace,x.office,'read'))))throw Error('Access denied');
 return irmsPrintFor_(db,template);
}
function irmsSavePrintSettings(workspace,template,p){
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),t=irmsGet_(irmsRead_(db,'templates'),template);
 if(t.workspace!==workspace||!irmsCan_(a,off,workspace,'','org'))throw Error('Access denied');
 irmsPut_(db,'printSettings',{id:template,...irmsPrintOptions_(p)});irmsAudit_(db,a,'print.settings',template);return {ok:true};
 }finally{lock.releaseLock();}
}
function irmsCsvParse_(text){
 if(typeof text!=='string'||text.length>250000)throw Error('CSV limit: 250,000 characters');
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 text=text.replace(/^\uFEFF/,'');
 const push=()=>{row.push(cell);cell='';closed=false;};
 const line=()=>{push();if(row.some(v=>v!==''))rows.push(row);row=[];};
 for(let i=0;i<text.length;i++){
 const ch=text[i];if(quoted){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=ch;continue;}
 if(ch===','){push();continue;}if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;line();continue;}
 if(ch==='"'&&!cell&&!closed){quoted=true;continue;}if(ch==='"'||closed)throw Error('Malformed CSV quoting');cell+=ch;
 }if(quoted)throw Error('Unclosed CSV quote');if(row.length||cell||closed)line();
 if(rows.length>501)throw Error('Maximum 500 CSV data rows');return rows;
}
const IRMS_IMPORT_COLUMNS=['report','key','label','type','required','period_rule','serial','section','group','options','min','max','formula_op','formula_left','formula_right','grid_parent','max_rows','prefill','bank_key'];
function irmsImportPlan_(csv,existing,workspace){
 const rows=irmsCsvParse_(csv);if(rows.length<2)throw Error('Add a header and data rows');
 const headers=rows.shift().map(x=>x.trim().toLowerCase());
 if(new Set(headers).size!==headers.length||!['report','key','label','type'].every(k=>headers.includes(k))||headers.some(k=>!IRMS_IMPORT_COLUMNS.includes(k)))throw Error('Invalid import headers; use supplied CSV format');
 const groups=new Map();
 rows.forEach((row,i)=>{
 if(row.length!==headers.length)throw Error('Column count mismatch at data row '+(i+1));
 const v=Object.fromEntries(headers.map((k,j)=>[k,row[j].trim()])),report=irmsText_(v.report,150),name=report.toLowerCase();
 if(!groups.has(name))groups.set(name,{name:report,rows:[]});if(groups.get(name).name!==report)throw Error('Inconsistent report name');
 const field={key:v.key,label:v.label,type:v.type,required:['yes','true','1'].includes((v.required||'').toLowerCase()),periodRule:v.period_rule||'none',serial:v.serial,section:v.section,group:v.group};
 if(v.required&&!['yes','true','1','no','false','0'].includes(v.required.toLowerCase()))throw Error('Invalid required flag');
 if(v.options)field.options=v.options.split('|').map(x=>x.trim());if(v.min)field.min=Number(v.min);if(v.max)field.max=Number(v.max);
 if(v.type==='formula')field.formula={op:v.formula_op,left:v.formula_left,right:v.formula_right};
 if(v.type==='grid'){field.columns=[];field.maxRows=v.max_rows?Number(v.max_rows):20;}
 if(v.prefill)field.prefill=v.prefill;if(v.bank_key)field.bankKey=v.bank_key;
 groups.get(name).rows.push({field,parent:v.grid_parent||''});
 });
 if(groups.size>20)throw Error('Maximum 20 reports per import');
 return [...groups.values()].map(g=>{
 const fields=g.rows.filter(x=>!x.parent).map(x=>x.field);
 g.rows.filter(x=>x.parent).forEach(x=>{const p=fields.find(f=>f.key===x.parent&&f.type==='grid');if(!p)throw Error('Unknown grid parent '+x.parent);p.columns.push(x.field);});
 const schema=irmsFields_(fields);if(JSON.stringify(schema).length>40000)throw Error('Template exceeds storage limit');
 return {name:g.name,fields:schema,status:existing.some(t=>t.workspace===workspace&&t.name.toLowerCase()===g.name.toLowerCase())?'conflict':'create'};
 });
}
function irmsImportContext_(workspace,csv){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices');irmsGet_(irmsRead_(db,'workspaces'),workspace);
 if(!irmsCan_(a,off,workspace,'','org'))throw Error('Access denied');
 return {a,db,plan:irmsImportPlan_(csv,irmsRead_(db,'templates'),workspace)};
}
function irmsPreviewImport(workspace,csv){const {plan}=irmsImportContext_(workspace,csv);return {reports:plan.map(p=>({name:p.name,fields:p.fields.length,status:p.status})),fingerprint:irmsReplicationFingerprint_({workspace,plan})};}
function irmsApplyImport(workspace,csv,fingerprint){
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{
 const {a,db,plan}=irmsImportContext_(workspace,csv);if(irmsReplicationFingerprint_({workspace,plan})!==fingerprint)throw Error('Configuration changed; preview again');
 if(plan.some(p=>p.status==='conflict'))throw Error('Resolve name conflicts before importing');
 for(const p of plan){const t={id:irmsId_(),workspace,name:p.name,fields:p.fields,version:1,family:irmsId_()};irmsPut_(db,'templates',t);irmsAudit_(db,a,'import.template',t.id);}
 return {created:plan.length};
 }finally{lock.releaseLock();}
}
function irmsXml_(v){return String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));}
function irmsCol_(i){let s='';for(let n=i+1;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;}
function irmsXlsxParts_(sheets){
 if(!sheets.length||sheets.length>45)throw Error('Invalid export sheet count');
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const part=(name,xml)=>({name,xml:decl+xml}),out=[],used=new Set();
 const names=sheets.map((s,i)=>{let n=String(s.name).replace(/[\[\]:*?\/\\]/g,'_').replace(/^'+|'+$/g,'').slice(0,25)||'Sheet';let v=n,j=1;while(used.has(v.toLowerCase()))v=n+'_'+j++;used.add(v.toLowerCase());return v;});
 out.push(part('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'));
 out.push(part('_rels/.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'));
 out.push(part('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+names.map((n,i)=>'<sheet name="'+irmsXml_(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'));
 out.push(part('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pkg+'">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>'));
 out.push(part('xl/styles.xml','<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>'));
 let cells=0;
 sheets.forEach((s,i)=>{
 const rows=s.rows;if(!rows.length)throw Error('Empty sheet');const width=Math.max(...rows.map(r=>r.length));cells+=rows.length*width;if(cells>60000)throw Error('Export exceeds 60,000 cells; narrow selection');
 const data=rows.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,k)=>{const address=irmsCol_(k)+(j+1),sty=j===0?' s="1"':'';if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+address+'"'+sty+'><v>'+v+'</v></c>';if(v==null)return '<c r="'+address+'"'+sty+'/>';return '<c r="'+address+'"'+sty+' t="inlineStr"><is><t xml:space="preserve">'+irmsXml_(v)+'</t></is></c>';}).join('')+'</row>').join('');
 const range='A1:'+irmsCol_(width-1)+rows.length;
 out.push(part('xl/worksheets/sheet'+(i+1)+'.xml','<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="'+width+'" width="24" customWidth="1"/></cols><sheetData>'+data+'</sheetData><autoFilter ref="'+range+'"/></worksheet>'));
 });return out;
}
function irmsExportSheets_(fields,rows,summary){
 const label=f=>(f.serial?'('+f.serial+') ':'')+f.label;
 const scalar=fields.filter(f=>f.type!=='grid'),sheets=[{name:'Summary',rows:[['Metric','Value'],...summary]},{name:'Office returns',rows:[['Office','Status',...scalar.map(label)],...rows.map(r=>[r.office,r.status,...scalar.map(f=>r.values[f.key]??null)])]}];
 fields.filter(f=>f.type==='grid').forEach(f=>sheets.push({name:f.label,rows:[['Office','Status','Row',...f.columns.map(label)],...rows.flatMap(r=>(Array.isArray(r.values[f.key])?r.values[f.key]:[]).map((x,i)=>[r.office,r.status,i+1,...f.columns.map(c=>x[c.key]??null)]))]}));
 return sheets;
}
function irmsExportFile_(sheets){
 const parts=irmsXlsxParts_(sheets);if(parts.reduce((n,p)=>n+p.xml.length,0)>8000000)throw Error('Export too large; narrow selection');const blob=Utilities.zip(parts.map(p=>Utilities.newBlob(p.xml,'application/xml',p.name)),'IRMS-report.xlsx');
 return {filename:'IRMS-report.xlsx',base64:Utilities.base64Encode(blob.getBytes())};
}
function irmsExportCompilationSheets_(t,o,period,assignments,rs,off,submittedOnly){
 const rows=assignments.map(x=>{const r=rs.find(r=>r.assignment===x.id&&r.period===period);return {office:irmsGet_(off,x.office).name,status:r?.status||'pending',values:r&&(!submittedOnly||r.status==='submitted')?r.values:{}};});
 const totals={};t.fields.filter(f=>f.type==='number').forEach(f=>{const values=rows.map(r=>r.values[f.key]);totals[f.key]=values.length&&values.every(Number.isFinite)?values.reduce((s,v)=>s+v,0):null;});irmsCalculate_(t.fields,totals);
 const summary=[['Report',t.name],['Version',t.version],['Period',period],['Office scope',o.name],['Mode',submittedOnly?'Submitted only':'Live (includes drafts)'],['Expected',rows.length],['Submitted',rows.filter(r=>r.status==='submitted').length],['Note','Incomplete totals are blank; grids are detail rows only.'],...t.fields.filter(f=>['number','formula'].includes(f.type)).map(f=>[f.label,totals[f.key]??null])];
 return irmsExportSheets_(t.fields,rows,summary);
}
function irmsExportCompilation(workspace,office,template,period,submittedOnly){
 if(typeof submittedOnly!=='boolean'||!['monthly','quarterly','halfyearly','annual','once'].some(f=>irmsPeriodValid_(f,period)))throw Error('Invalid export period or mode');
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),o=irmsGet_(off,office),t=irmsGet_(irmsRead_(db,'templates'),template);
 if(o.workspace!==workspace||t.workspace!==workspace||!irmsCan_(a,off,workspace,office,'read'))throw Error('Access denied');
 const visible=irmsRead_(db,'assignments').filter(x=>x.workspace===workspace&&x.template===template&&irmsWithin_(off,x.office,office)&&irmsCan_(a,off,workspace,x.office,'read'));
 if(!visible.length&&!irmsCan_(a,off,workspace,'','org'))throw Error('Access denied');
 const assignments=visible.filter(x=>irmsPeriodValid_(x.frequency,period)&&(!x.startPeriod||period>=x.startPeriod));
 return irmsExportFile_(irmsExportCompilationSheets_(t,o,period,assignments,irmsRead_(db,'returns'),off,submittedOnly));
}
function irmsExportPeriodCompilation(workspace,office,template,period){
 const a=irmsActor_(),db=irmsDb_(),off=irmsRead_(db,'offices'),o=irmsGet_(off,office),t=irmsGet_(irmsRead_(db,'templates'),template);
 if(o.workspace!==workspace||t.workspace!==workspace||!irmsCan_(a,off,workspace,office,'read'))throw Error('Access denied');
 const months=irmsMonths_(period);if(months.length<2)throw Error('Select quarterly, half-yearly or annual period');
 const assignments=irmsRead_(db,'assignments').filter(x=>x.workspace===workspace&&x.template===template&&x.frequency==='monthly'&&irmsWithin_(off,x.office,office)&&irmsCan_(a,off,workspace,x.office,'read'));
 if(!assignments.length&&!irmsCan_(a,off,workspace,'','org'))throw Error('Access denied');
 const ids=new Set(assignments.map(x=>x.id)),r=irmsMonthlyRollup_(t.fields,months,assignments,irmsRead_(db,'returns').filter(x=>ids.has(x.assignment))),fields=t.fields.filter(f=>['number','formula'].includes(f.type));
 return irmsExportFile_([{name:'Summary',rows:[['Metric','Value'],['Report',t.name],['Version',t.version],['Period',period],['Scope',o.name],['Expected monthly returns',r.expected],['Submitted monthly returns',r.submitted],['Note','Monthly submitted returns only; missing values stay blank; grids not aggregated.'],...fields.map(f=>[f.label,r.totals[f.key]??null])]},{name:'Office rollup',rows:[['Office','Submitted','Expected','Missing periods',...fields.map(f=>f.label)],...r.rows.map(x=>[irmsGet_(off,x.office).name,x.submitted,x.expected,x.missing.join(', '),...fields.map(f=>x.values[f.key]??null)])]}]);
}

/** Owner-only backup and recovery. Recovery NEVER replaces or switches the active database. */
const IRMS_OPTIONAL_TABS=['blueprints','blueprintJobs','accessLinks','dataBank','printSettings'];
const IRMS_BACKUP_LIMIT=8000000;
function irmsOwner_(){const a=irmsActor_();if(!a.master)throw Error('Master administrator only');return a;}
function irmsScan_(db){
 const data={},issues=[],counts={};
 for(const name of IRMS_TABS){
  data[name]=[];const sheet=db.getSheetByName(name);
  if(!sheet){if(!IRMS_OPTIONAL_TABS.includes(name))issues.push(name+': missing required sheet');counts[name]=0;continue;}
  if(sheet.getLastRow()<1){issues.push(name+': missing header');counts[name]=0;continue;}
  const headers=sheet.getRange(1,1,1,2).getValues()[0];if(headers[0]!=='id'||headers[1]!=='json')issues.push(name+': incorrect header');
  const n=sheet.getLastRow()-1;counts[name]=n;if(n>50000)throw Error('Health scan exceeds pilot row limit');
  const rows=n?sheet.getRange(2,1,n,2).getValues():[];
  rows.forEach((row,i)=>{try{const obj=JSON.parse(row[1]);if(!obj||typeof obj!=='object'||Array.isArray(obj)||typeof obj.id!=='string'||obj.id!==row[0])throw Error('invalid');data[name].push(obj);}catch(e){issues.push(name+' row '+(i+2)+': malformed record or mismatched ID');}});
 }
 return {data,issues,counts};
}
function irmsIntegrity_(data){
 const issues=[],warn=[],maps={};const bad=(tab,i,msg)=>issues.push(tab+' record '+(i+1)+': '+msg);
 for(const tab of IRMS_TABS){
  if(!Array.isArray(data[tab])){issues.push(tab+': invalid record list');maps[tab]=new Map();continue;}
  const m=new Map();data[tab].forEach((r,i)=>{if(!r||typeof r.id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,179}$/.test(r.id)||m.has(r.id))bad(tab,i,'invalid or duplicate ID');else m.set(r.id,r);});maps[tab]=m;
 }
 const rows=tab=>[...maps[tab].values()],get=(tab,id)=>maps[tab].get(id);
 const officeScope=(r)=>get('workspaces',r.workspace)&&get('offices',r.office)?.workspace===r.workspace;
 rows('offices').forEach((o,i)=>{if(!get('workspaces',o.workspace))bad('offices',i,'unknown workspace');let cur=o,seen=new Set();while(cur){if(seen.has(cur.id)){bad('offices',i,'hierarchy cycle');break;}seen.add(cur.id);if(!cur.parent)break;const p=get('offices',cur.parent);if(!p||p.workspace!==o.workspace){bad('offices',i,'invalid parent scope');break;}cur=p;}});
 rows('templates').forEach((t,i)=>{if(!get('workspaces',t.workspace))bad('templates',i,'unknown workspace');try{irmsFields_(t.fields);}catch(e){bad('templates',i,'invalid field schema');}});
 rows('roles').forEach((r,i)=>{if(!get('workspaces',r.workspace)||!['orgAdmin','officeAdmin','operator','viewer'].includes(r.role)||r.role!=='orgAdmin'&&!officeScope(r))bad('roles',i,'invalid role or scope');});
 const assignments=new Set();
 rows('assignments').forEach((r,i)=>{if(!officeScope(r)||get('templates',r.template)?.workspace!==r.workspace)bad('assignments',i,'invalid office or template scope');if(!['monthly','quarterly','halfyearly','annual','once'].includes(r.frequency)||r.startPeriod&&!irmsPeriodValid_(r.frequency,r.startPeriod))bad('assignments',i,'invalid reporting frequency or start');const k=JSON.stringify([r.office,r.template,r.frequency]);if(assignments.has(k))bad('assignments',i,'duplicate assignment');assignments.add(k);});
 const seenReturns=new Set();
 rows('returns').forEach((r,i)=>{const a=get('assignments',r.assignment);if(!a||!officeScope(r)||a.workspace!==r.workspace||a.office!==r.office||a.template!==r.template||!irmsPeriodValid_(a.frequency,r.period)||a.startPeriod&&r.period<a.startPeriod)bad('returns',i,'invalid assignment or period');if(!['draft','submitted'].includes(r.status)||!Number.isInteger(r.rev)||r.rev<1)bad('returns',i,'invalid status or revision');const k=JSON.stringify([r.assignment,r.period]);if(seenReturns.has(k))bad('returns',i,'duplicate period return');seenReturns.add(k);try{const t=get('templates',r.template);if(t){const validated=irmsValidateValues_(t.fields,r.values,r.status==='submitted');for(const f of t.fields)if(f.type==='formula'&&validated[f.key]!==r.values[f.key])throw Error('formula mismatch');}}catch(e){bad('returns',i,'invalid saved values');}});
 rows('accessLinks').forEach((r,i)=>{const a=get('assignments',r.assignment);if(!a||!officeScope(r)||a.office!==r.office||a.workspace!==r.workspace||!irmsPeriodValid_(a.frequency,r.period)||!['view','draft','submit'].includes(r.permission)||!['active','paused','revoked'].includes(r.state)||!Number.isFinite(r.expires))bad('accessLinks',i,'invalid grant scope or state');});
 rows('dataBank').forEach((r,i)=>{try{if(!officeScope(r)||!irmsDateValid_(r.effective)||!Number.isInteger(r.version)||r.version<1)throw Error('invalid');irmsBankKey_(r.key);irmsBankValue_(r.type,r.value);}catch(e){bad('dataBank',i,'invalid master data record');}});
 rows('printSettings').forEach((r,i)=>{try{if(!get('templates',r.id))throw Error('invalid');irmsPrintOptions_(r);}catch(e){bad('printSettings',i,'invalid template or print settings');}});
 rows('blueprints').forEach((r,i)=>{if(!get('workspaces',r.workspace)||!r.snapshot||!['offices','templates','assignments'].every(k=>Array.isArray(r.snapshot[k])))bad('blueprints',i,'invalid snapshot reference or structure');});
 rows('blueprintJobs').forEach((r,i)=>{if(!['pending','completed'].includes(r.status)||!r.plan)bad('blueprintJobs',i,'invalid job');else if(r.status==='pending')warn.push('blueprintJobs record '+(i+1)+': interrupted or pending deployment');});
 return {issues,warnings:warn};
}
function irmsPrivateDrive_(item,owner){
 if(item.getSharingAccess()!==DriveApp.Access.PRIVATE||!item.getOwner()||item.getOwner().getEmail().toLowerCase()!==owner||[...item.getEditors(),...item.getViewers()].some(u=>u.getEmail().toLowerCase()!==owner))throw Error('Backup storage must be private and owner-controlled');
}
function irmsBackupFolder_(create){
 const p=PropertiesService.getScriptProperties(),owner=p.getProperty('IRMS_OWNER'),id=p.getProperty('IRMS_BACKUP_FOLDER');let folder;
 if(id)folder=DriveApp.getFolderById(id);
 else if(create){folder=DriveApp.createFolder('IRMS private backups and recovery');p.setProperty('IRMS_BACKUP_FOLDER',folder.getId());}
 else return null;
 irmsPrivateDrive_(folder,owner);return folder;
}
function irmsBackupEnvelope_(data,created){
 const payload=JSON.stringify({format:'IRMS-backup-v1',created,data});
 if(payload.length>IRMS_BACKUP_LIMIT)throw Error('Backup exceeds pilot size limit');
 return JSON.stringify({payload,checksum:irmsReplicationFingerprint_(payload)});
}
function irmsBackupDecode_(text){
 if(typeof text!=='string'||text.length>IRMS_BACKUP_LIMIT*2+10000)throw Error('Backup exceeds pilot size limit');
 const e=JSON.parse(text);if(!e||typeof e.payload!=='string'||e.payload.length>IRMS_BACKUP_LIMIT||e.checksum!==irmsReplicationFingerprint_(e.payload))throw Error('Backup checksum mismatch');
 const p=JSON.parse(e.payload);if(p.format!=='IRMS-backup-v1'||!p.data||typeof p.created!=='string')throw Error('Unsupported backup format');
 const result=irmsIntegrity_(p.data);if(result.issues.length)throw Error('Backup integrity check failed: '+result.issues.slice(0,3).join('; '));return p;
}
function irmsBackupRecord_(outcome){PropertiesService.getScriptProperties().setProperty('IRMS_BACKUP_LAST',JSON.stringify(outcome));}
function irmsBackupRun_(actor){
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
 const db=irmsDb_(),s=irmsScan_(db),v=irmsIntegrity_(s.data);
 if(s.issues.length||v.issues.length)throw Error('Integrity errors detected; run health scan before backup');
 const now=new Date().toISOString(),text=irmsBackupEnvelope_(s.data,now),folder=irmsBackupFolder_(true);
 const file=folder.createFile('IRMS-backup-'+now.replace(/[:.]/g,'-')+'-'+irmsId_()+'.json',text,MimeType.PLAIN_TEXT);
 irmsPrivateDrive_(file,PropertiesService.getScriptProperties().getProperty('IRMS_OWNER'));
 irmsBackupDecode_(file.getBlob().getDataAsString('UTF-8'));
 irmsBackupRecord_({status:'success',at:now,id:file.getId()});irmsAudit_(db,actor,'backup.created',file.getId());
 return {id:file.getId(),name:file.getName(),created:now,records:Object.values(s.counts).reduce((n,x)=>n+x,0)};
 }catch(e){irmsBackupRecord_({status:'failed',at:new Date().toISOString(),message:String(e.message||e).slice(0,300)});throw e;}finally{lock.releaseLock();}
}
function irmsCreateBackup(){return irmsBackupRun_(irmsOwner_());}
function irmsDailyBackup_(){
 const p=PropertiesService.getScriptProperties(),owner=p.getProperty('IRMS_OWNER');
 if(p.getProperty('IRMS_BACKUP_ENABLED')!=='yes'||String(Session.getEffectiveUser().getEmail()).toLowerCase()!==owner)throw Error('Backup scheduler not authorised');
 return irmsBackupRun_({email:owner});
}
function irmsSetBackupSchedule(enabled){
 const actor=irmsOwner_();if(typeof enabled!=='boolean')throw Error('Invalid schedule');
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{
 const p=PropertiesService.getScriptProperties();p.setProperty('IRMS_BACKUP_ENABLED','no');
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='irmsDailyBackup_').forEach(t=>ScriptApp.deleteTrigger(t));
 if(enabled){irmsBackupFolder_(true);ScriptApp.newTrigger('irmsDailyBackup_').timeBased().everyDays(1).atHour(2).inTimezone('Asia/Kolkata').create();p.setProperty('IRMS_BACKUP_ENABLED','yes');}
 irmsAudit_(irmsDb_(),actor,'backup.schedule',enabled?'enabled':'disabled');return {enabled};
 }finally{lock.releaseLock();}
}
function irmsBackupList(){
 irmsOwner_();const folder=irmsBackupFolder_(false),p=PropertiesService.getScriptProperties(),items=[];
 if(folder){const files=folder.getFiles();while(files.hasNext()){const f=files.next();if(/^IRMS-backup-.*\.json$/.test(f.getName())&&!f.isTrashed())items.push({id:f.getId(),name:f.getName(),created:f.getDateCreated().toISOString(),size:f.getSize()});if(items.length>2000)throw Error('Too many backups; owner must archive older files privately');}}
 items.sort((a,b)=>b.created.localeCompare(a.created));
 return {items:items.slice(0,100),total:items.length,enabled:p.getProperty('IRMS_BACKUP_ENABLED')==='yes',triggerCount:ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='irmsDailyBackup_').length,last:JSON.parse(p.getProperty('IRMS_BACKUP_LAST')||'null')};
}
function irmsBackupFile_(id){
 const folder=irmsBackupFolder_(false);if(!folder||typeof id!=='string')throw Error('Backup unavailable');
 const file=DriveApp.getFileById(id),parents=file.getParents();let found=false;while(parents.hasNext())if(parents.next().getId()===folder.getId())found=true;
 if(!found||file.isTrashed()||!/^IRMS-backup-.*\.json$/.test(file.getName())||file.getSize()>IRMS_BACKUP_LIMIT*2+10000)throw Error('Backup unavailable');
 irmsPrivateDrive_(file,PropertiesService.getScriptProperties().getProperty('IRMS_OWNER'));return file;
}
function irmsPreviewRecovery(id){
 irmsOwner_();const f=irmsBackupFile_(id),p=irmsBackupDecode_(f.getBlob().getDataAsString('UTF-8'));
 return {id,created:p.created,counts:Object.fromEntries(IRMS_TABS.map(t=>[t,p.data[t].length])),fingerprint:irmsReplicationFingerprint_(p)};
}
function irmsRecoverCopy(id,fingerprint){
 const actor=irmsOwner_(),lock=LockService.getScriptLock();lock.waitLock(20000);try{
 const f=irmsBackupFile_(id),p=irmsBackupDecode_(f.getBlob().getDataAsString('UTF-8'));if(irmsReplicationFingerprint_(p)!==fingerprint)throw Error('Backup changed; preview again');
 const db=SpreadsheetApp.create('IRMS RECOVERY COPY — '+new Date().toISOString()),first=db.getSheets()[0];
 // Never update IRMS_DB, roles, links, or the source database.
 for(const tab of IRMS_TABS){const s=db.insertSheet(tab),rows=p.data[tab].map(r=>[r.id,JSON.stringify(r)]);if(rows.length+1>s.getMaxRows())s.insertRowsAfter(s.getMaxRows(),rows.length+1-s.getMaxRows());s.getRange(1,1,1,2).setValues([IRMS_HEADERS]);if(rows.length)s.getRange(2,1,rows.length,2).setValues(rows);s.setFrozenRows(1);}
 db.deleteSheet(first);SpreadsheetApp.flush();
 const scan=irmsScan_(db),integrity=irmsIntegrity_(scan.data);if(scan.issues.length||integrity.issues.length||irmsReplicationFingerprint_(scan.data)!==irmsReplicationFingerprint_(p.data))throw Error('Recovery verification failed; copy not activated');
 const copy=DriveApp.getFileById(db.getId());copy.moveTo(irmsBackupFolder_(true));irmsPrivateDrive_(copy,PropertiesService.getScriptProperties().getProperty('IRMS_OWNER'));
 irmsAudit_(irmsDb_(),actor,'backup.recoveryCopy',db.getId());return {name:db.getName(),id:db.getId(),url:db.getUrl(),verified:true};
 }finally{lock.releaseLock();}
}
function irmsHealthReport(){
 irmsOwner_();const begin=Date.now(),s=irmsScan_(irmsDb_()),v=irmsIntegrity_(s.data),issues=[...s.issues,...v.issues];
 return {status:issues.length?'attention':v.warnings.length?'warning':'healthy',counts:s.counts,issueCount:issues.length,warningCount:v.warnings.length,issues:issues.slice(0,100),warnings:v.warnings.slice(0,100),elapsedMs:Date.now()-begin,checked:new Date().toISOString()};
}
