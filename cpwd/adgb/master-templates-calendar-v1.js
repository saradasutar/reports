/* Reuse existing V31 builder and V20 calendar. No duplicate data store or automatic writes. */
(()=>{
'use strict';
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
function combine(regular,projects,today){
 const result=[];
 for(const r of Array.isArray(regular)?regular:[])if(validDate(r.date))result.push({date:r.date,source:'Regular reports',title:r.count+' open positions · '+r.subjects+' distinct report names',state:r.date<today?'Overdue':r.date===today?'Due today':'Upcoming'});
 for(const p of Array.isArray(projects)?projects:[]){
  if(!p||typeof p.title!=='string')continue;
  const date=validDate(p.dueDate)?p.dueDate:'';
  result.push({date,source:'Collection project',title:p.title,state:String(p.status||'Unknown')+' · '+(!p.dueDate?'Not set':!date?'Verify date':date<today?'Date passed':date===today?'Today':'Upcoming')});
 }
 return result.sort((a,b)=>(a.date||'9999-99-99').localeCompare(b.date||'9999-99-99')||a.title.localeCompare(b.title));
}
function cloneSchema(source,name,orgId,officeIds,frequency,scopes){
 const schema=source?.schema;
 name=String(name||'').trim();
 if(!schema||!Array.isArray(schema.sections)||!name||name.length>120)throw Error('Enter a valid template name (maximum 120 characters).');
 if(!['ONCE','MONTHLY','QUARTERLY','ANNUAL'].includes(frequency))throw Error('Choose a reporting frequency.');
 const org=scopes.find(s=>s.kind==='ORG'&&s.id===orgId);
 if(!org||!Array.isArray(officeIds)||!officeIds.length||officeIds.length>100||new Set(officeIds).size!==officeIds.length||officeIds.some(id=>!scopes.some(s=>s.kind==='OFFICE'&&s.orgId===orgId&&s.id===id)))throw Error('Select active offices in the target organisation.');
 return {name,orgId,frequency,officeIds:[...officeIds].sort(),sections:JSON.parse(JSON.stringify(schema.sections))};
}
if(typeof module==='object'&&module.exports){module.exports={combine,cloneSchema,validDate};return;}
const $=id=>document.getElementById(id),node=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
function admin(){try{return !!window.ADGB_AUTH?.token&&isRecognizedAsAdmin()&&!document.documentElement.classList.contains('adgb-auth-locking');}catch{return false;}}
function authScope(){return String(window.ADGB_AUTH?.token||'');}
function button(txt,fn){const b=node('button',txt);b.type='button';b.onclick=fn;return b;}
function option(value,label){const o=node('option',label);o.value=value;return o;}
function table(headers,rows){const wrap=node('div');wrap.className='adgb-insights-scroll';const tbl=node('table');tbl.className='adgb-register-table';const head=node('thead'),tr=node('tr');headers.forEach(x=>tr.append(node('th',x)));head.append(tr);tbl.append(head);const body=node('tbody');for(const r of rows){const line=node('tr');r.forEach(x=>{const cell=node('td');if(x instanceof Node)cell.append(x);else cell.textContent=String(x??'—');line.append(cell);});body.append(line);}tbl.append(body);wrap.append(tbl);return wrap;}
async function request(action,scope,payload={}){const r=await postToBackend({action,sessionToken:scope,...payload});if(!r?.ok)throw Error(r?.message||'Backend response unavailable.');return r;}
// Combined deadline view, projects explicitly fetched once per administrator session.
let cal={scope:'',items:null,busy:false,error:'',generation:0};
function calendarReset(){cal={scope:'',items:null,busy:false,error:'',generation:cal.generation+1};}
function mountCalendar(host,m,today){
 if(!admin())return;
 const token=authScope();if(cal.scope!==token){calendarReset();cal.scope=token;}
 const area=node('section');area.className='adgb-master-calendar';area.append(node('h3','Combined regular and project deadlines'));
 const hint=node('p','Project dates describe configured deadlines only, not proof of pending submissions. Project dates are fetched separately.');area.append(hint);
 const refresh=button(cal.busy?'Loading projects…':cal.items?'Refresh project deadlines':'Include collection project deadlines',async()=>{
  if(cal.busy||!admin()||token!==authScope())return;
  const g=cal.generation;cal.busy=true;cal.error='';refresh.disabled=true;refresh.textContent='Loading projects…';
  try{const r=await request('v20Calendar',token);if(g!==cal.generation||!admin()||token!==authScope())return;if(!Array.isArray(r.items))throw Error('Invalid calendar response.');if(r.today!==today)throw Error('Reporting date changed; refresh the dashboard.');cal.items=r.items;}
  catch(e){if(g===cal.generation){cal.items=null;cal.error=e.message||'Project calendar unavailable';}}
  finally{if(g===cal.generation){cal.busy=false;window.ADGBMasterReporting?.render();}}
 });refresh.disabled=cal.busy;area.append(refresh);
 if(cal.error)area.append(node('p','Project calendar not verified: '+cal.error));
 if(cal.items){const rows=combine(m.calendar,cal.items,today),month=node('input');month.type='month';month.setAttribute('aria-label','Filter deadline month');const kind=node('select');kind.setAttribute('aria-label','Deadline source');kind.append(option('','All sources'),option('Regular reports','Regular reports'),option('Collection project','Collection projects'));const controls=node('div');controls.className='adgb-master-controls';controls.append(month,kind,button('Clear filters',()=>{month.value='';kind.value='';draw();}));area.append(controls);const dest=node('div');area.append(dest);
 function draw(){const visible=rows.filter(r=>(!month.value||r.date.startsWith(month.value))&&(!kind.value||r.source===kind.value));dest.replaceChildren(node('p',visible.length+' deadline entries · regular totals and project counts are not interchangeable.'));dest.append(table(['Date (IST)','Source','Report / project','Status'],visible.map(r=>[r.date||'—',r.source,r.title,r.state])));}month.onchange=kind.onchange=draw;draw();
 }host.append(area);
}
// Versioned template library. Only CREATE from an existing schema, no hidden writes.
let stateT={scope:'',records:[],scopes:[],busy:false,loaded:false,uncertain:null,generation:0};
function status(txt){$('adgbMasterTemplateStatus').textContent=txt;}
function reset(){stateT={scope:'',records:[],scopes:[],busy:false,loaded:false,uncertain:null,generation:stateT.generation+1};$('adgbMasterTemplateRows')?.replaceChildren();$('adgbMasterTemplateEditor')?.replaceChildren();if($('adgbMasterTemplateLoad'))$('adgbMasterTemplateLoad').disabled=false;if($('adgbMasterTemplateStatus'))status('Load the live library to check available templates and organisations.');}
function current(g,token){return stateT.generation===g&&admin()&&authScope()===token&&stateT.scope===token;}
function render(){
 const host=$('adgbMasterTemplateRows');host.replaceChildren();$('adgbMasterTemplateLoad').disabled=stateT.busy;
 if(!stateT.loaded||!admin()||stateT.scope!==authScope())return;
 const q=$('adgbMasterTemplateSearch').value.trim().toLowerCase(),rows=stateT.records.filter(r=>r?.schema&&((r.schema.name||'')+' '+(r.schema.frequency||'')).toLowerCase().includes(q));
 host.append(node('p',rows.length+' of '+stateT.records.length+' versioned templates.'));
 host.append(table(['Template','Frequency','Revision','State','Format'],rows.map(r=>[r.schema.name,r.schema.frequency,r.revision,r.active?'Active':'Archived',button('Copy format',()=>edit(r))])));
 if(!rows.length)host.append(node('p','No matching templates. Existing legacy project forms are not automatically converted.'));
}
async function load(){
 if(!admin()||stateT.busy)return;
 const token=authScope(),previous=stateT.scope===token?stateT.uncertain:null;reset();stateT.scope=token;stateT.uncertain=previous;
 const g=stateT.generation;stateT.busy=true;render();status('Loading versioned templates…');
 try{const r=await request('v31Builder',token,{operation:'LIST'});if(!current(g,token))return;if(r.builderVersion!==31||!Array.isArray(r.records)||!Array.isArray(r.scopes))throw Error('Compatible V31 template builder required.');
 stateT.records=r.records;stateT.scopes=r.scopes;stateT.loaded=true;
 if(stateT.uncertain){const pending=stateT.uncertain,found=r.records.some(x=>x.active&&x.schema?.name?.toLowerCase()===pending.schema.name.toLowerCase()&&x.schema.orgId===pending.schema.orgId);status(found?'A matching active template exists. Inspect the library before creating another.':'Previous creation remains unconfirmed. No matching active name was found. Retry only the original request.');if(found)stateT.uncertain=null;else retryControl();}
 else status('Template library loaded. Choose an existing template to copy. No reports are modified.');
 }catch(e){if(current(g,token))status('Template library unavailable: '+(e.message||''));}finally{if(current(g,token)){stateT.busy=false;render();}}
}
function retryControl(){const h=$('adgbMasterTemplateEditor');h.replaceChildren(node('p','Unconfirmed request: '+stateT.uncertain.schema.name),button('Retry original request',()=>save(stateT.uncertain)),button('Discard retry identity',()=>{if(confirm('Discard this unconfirmed request? Check the live library before creating a replacement.')){stateT.uncertain=null;h.replaceChildren();status('Retry identity discarded. Reload library before another creation.');stateT.loaded=false;render();}}));}
function edit(r){
 if(!admin()||!stateT.loaded||stateT.busy||stateT.uncertain)return;
 const host=$('adgbMasterTemplateEditor');host.replaceChildren(node('h3','Copy '+r.schema.name+' · revision '+r.revision));
 const name=node('input');name.value=(r.schema.name+' — Copy').slice(0,120);name.maxLength=120;name.setAttribute('aria-label','New template name');
 const org=node('select');org.setAttribute('aria-label','Target organisation');org.append(option('','Choose active organisation'));for(const x of stateT.scopes.filter(x=>x.kind==='ORG'))org.append(option(x.id,x.name));
 const freq=node('select');freq.setAttribute('aria-label','Reporting frequency');for(const f of ['ONCE','MONTHLY','QUARTERLY','ANNUAL'])freq.append(option(f,f));freq.value=r.schema.frequency;
 const offices=node('div');offices.className='adgb-master-template-offices';let checks=[];org.onchange=()=>{offices.replaceChildren();checks=[];for(const o of stateT.scopes.filter(o=>o.kind==='OFFICE'&&o.orgId===org.value)){const label=node('label'),b=node('input');b.type='checkbox';label.append(b,document.createTextNode(o.name));checks.push([o.id,b]);offices.append(label);}if(!checks.length)offices.append(node('p','No active new registry offices in this organisation.'));};
 const controls=node('div');controls.className='adgb-master-controls';controls.append(name,org,freq);host.append(controls,offices,node('h4','Fields copied from source format'),table(['Annexure','Field','Type','Required','Aggregation'],r.schema.sections.flatMap(s=>s.fields.map(f=>[s.title,f.label,f.type,f.required?'Yes':'No',f.aggregation]))));
 host.append(button('Create separate template',()=>{try{const schema=cloneSchema(r,name.value,org.value,checks.filter(x=>x[1].checked).map(x=>x[0]),freq.value,stateT.scopes);if(!confirm('Create a separate reporting template for '+schema.name+'? No submission data or access grants will be copied.'))return;const payload={operation:'CREATE',requestId:crypto.randomUUID().replaceAll('-',''),confirm:true,schema};save(payload);}catch(e){status(e.message);}}),button('Cancel',()=>host.replaceChildren()));
}
async function save(payload){
 if(!admin()||stateT.busy||!stateT.loaded||!payload)return;
 const token=authScope(),g=stateT.generation;stateT.busy=true;stateT.uncertain=payload;$('adgbMasterTemplateEditor').replaceChildren(node('p','Confirming template creation…'));render();
 try{const r=await request('v31Builder',token,payload);if(!current(g,token))return;if(!r.entry?.id||r.entry.revision!==1||r.entry.schema?.name!==payload.schema.name)throw Error('Creation not confirmed.');stateT.uncertain=null;stateT.records=stateT.records.filter(x=>x.id!==r.entry.id).concat(r.entry);$('adgbMasterTemplateEditor').replaceChildren();status('Template created: '+r.entry.schema.name+' · revision 1. Existing records and permissions unchanged.');}
 catch(e){if(current(g,token)){status('Creation not confirmed: '+(e.message||'Unknown outcome')+' Reload before any new request.');stateT.loaded=false;$('adgbMasterTemplateEditor').replaceChildren();}}
 finally{if(current(g,token)){stateT.busy=false;render();}}
}
function init(){if(!$('adgbMasterTemplateLoad'))return;$('adgbMasterTemplateLoad').onclick=load;$('adgbMasterTemplateSearch').oninput=render;window.addEventListener('adgb-auth-changed',()=>{reset();calendarReset();});window.addEventListener('adgb-access-changed',()=>{if(!admin()){reset();calendarReset();}});}
window.ADGBMasterTemplates=Object.freeze({busy:()=>stateT.busy});window.ADGBMasterCalendar=Object.freeze({mount:mountCalendar});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();