/* Master reporting intelligence: derived only from authorised current-cycle records.
 * No network, no writes, no persistent report storage. */
(function(){
'use strict';
const str=v=>String(v??'').trim();
function validDay(v){const x=str(v);if(!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const d=new Date(x+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x;}
function priority(row,today){
 if(row.submissionClosed&&!row.submitted)return 'closed';
 if(row.submitted)return 'submitted';
 if(row.deadlineReview||row.dueDate&&!validDay(row.dueDate))return 'verify';
 if(!row.dueDate)return 'undated';
 return row.dueDate<today?'overdue':row.dueDate===today?'today':'upcoming';
}
function model(rows,today){
 const result={total:0,submitted:0,open:0,closed:0,overdue:0,today:0,upcoming:0,verify:0,undated:0,offices:[],kinds:[],calendar:[],exceptions:[],pending:[]};
 if(!validDay(today))return result;
 const offices=new Map(),kinds=new Set(),dates=new Map();
 for(const raw of Array.isArray(rows)?rows:[]){
  const row={...raw,office:str(raw.office)||'Unnamed office',officeId:str(raw.officeId)||'UNSPECIFIED',subject:str(raw.subject)||'Unnamed report',kind:str(raw.kind)||'Unspecified'};
  const p=priority(row,today);kinds.add(row.kind);result.total++;
  if(!offices.has(row.officeId))offices.set(row.officeId,{id:row.officeId,name:row.office,total:0,submitted:0,open:0,closed:0,overdue:0,today:0,byKind:Object.create(null)});
  const o=offices.get(row.officeId);o.total++;
  if(p==='submitted'){result.submitted++;o.submitted++;}
  else if(p==='closed'){result.closed++;o.closed++;}
  else{
   result.open++;o.open++;result[p]++;if(p==='overdue'||p==='today')o[p]++;
   o.byKind[row.kind]=(o.byKind[row.kind]||0)+1;
   result.pending.push({...row,priority:p});
   if((p==='overdue'||p==='today'||p==='upcoming')&&validDay(row.dueDate)){const n=dates.get(row.dueDate)||{date:row.dueDate,count:0,offices:new Set(),subjects:new Set()};n.count++;n.offices.add(row.officeId);n.subjects.add(row.subject);dates.set(row.dueDate,n);}
  }
  const issues=[];
  if(row.deadlineReview||row.dueDate&&!validDay(row.dueDate))issues.push('Deadline needs verification');
  if(!row.submissionClosed&&!row.submitted&&!row.dueDate&&!row.deadlineReview)issues.push('No deadline configured');
  if(row.submitted&&(!row.submittedAt||!Number.isFinite(new Date(row.submittedAt).getTime())))issues.push('Submission timestamp unavailable');
  if(!str(raw.subject)||!str(raw.officeId))issues.push('Missing report or office identifier');
  if(issues.length)result.exceptions.push({office:row.office,subject:row.subject,issues:issues.join('; ')});
 }
 result.offices=[...offices.values()].sort((a,b)=>b.open-a.open||a.name.localeCompare(b.name));
 result.kinds=[...kinds].sort();
 result.calendar=[...dates.values()].sort((a,b)=>a.date.localeCompare(b.date)).map(d=>({date:d.date,count:d.count,offices:d.offices.size,subjects:d.subjects.size}));
 result.pending.sort((a,b)=>a.office.localeCompare(b.office)||a.subject.localeCompare(b.subject));
 return result;
}
function brief(m,cycle,today){
 const active=m.total-m.closed,rate=active?Math.round(m.submitted*100/active)+'%':'Not applicable';
 return ['O/o Additional Director General (B), CPWD, Bengaluru','Reporting status — '+cycle,'As on '+today+' (IST)','Recorded positions: '+m.total,'Submitted: '+m.submitted+' | Open pending: '+m.open+' | Closed without submission: '+m.closed,'Completion of non-closed positions: '+rate,'Overdue: '+m.overdue+' | Due today: '+m.today+' | Upcoming: '+m.upcoming,'Date verification: '+m.verify+' | No deadline: '+m.undated,'','Office-wise status:',...m.offices.map(o=>o.name+': '+o.submitted+' submitted; '+o.open+' open pending; '+o.closed+' closed.'),'','Prepared from the verified current-cycle portal snapshot. Review before official circulation.'].join('\n');
}
function reminder(m,office,cycle,today){
 const rows=m.pending.filter(r=>!office||r.officeId===office);
 return ['Subject: Submission of pending reports — '+cycle,'','The concerned offices are requested to furnish the following pending reports at the earliest, observing the prescribed due dates wherever applicable.','Position as on '+today+' (IST):',...rows.map((r,i)=>(i+1)+'. '+r.office+' — '+r.subject+' ('+(r.priority==='verify'?'date to verify':r.priority==='undated'?'no configured deadline':r.dueDate)+')'),'','This is a draft for verification and approval before issue.'].join('\n');
}
const api={model,brief,reminder,validDay};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
const $=id=>document.getElementById(id),node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
let tab='workload',office='',draftType='brief';
function table(headers,rows,heat=false){
 const wrap=node('div');wrap.className='adgb-insights-scroll';const tbl=node('table');tbl.className='adgb-register-table';const head=node('thead'),tr=node('tr');headers.forEach(x=>tr.append(node('th',x)));head.append(tr);const body=node('tbody');
 for(const row of rows){const line=node('tr');row.forEach((v,i)=>{const cell=node(i===0?'th':'td',String(v));if(heat&&i>0&&Number(v)>0)cell.dataset.heat=Number(v)>=10?'high':Number(v)>=5?'medium':'low';line.append(cell);});body.append(line);}
 tbl.append(head,body);wrap.append(tbl);return wrap;
}
function ready(){try{return state.connected===true&&adgbV70SnapshotVerified_&&adgbV75SnapshotScope_===adgbV40Scope_()&&adgbFeatureAllowedClient_('analytics')&&!document.documentElement.classList.contains('adgb-auth-locking')&&navigator.onLine!==false;}catch{return false;}}
function render(){
 const root=$('adgbMasterAnalysis'),host=$('adgbMasterAnalysisBody'),status=$('adgbMasterAnalysisStatus');if(!root||!host||!status)return;
 host.replaceChildren();root.querySelectorAll('[data-master-analysis]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.masterAnalysis===tab)));
 if(!root.open||adgbInsightsView!=='analytics'){status.textContent='Open to calculate the current reporting snapshot.';return;}
 if(!ready()){status.textContent='No verified current-session snapshot. Refresh reports first.';return;}
 const today=adgbTodayIST(),cycle=str($('cycleName')?.textContent),m=model(adgbRegisterData(),today);
 status.textContent=m.total+' report positions · '+m.open+' open pending · '+m.closed+' closed without submission. Read-only; no changes are written.';
 if(tab==='workload'){
  host.append(node('p','Open pending positions by reporting type and office. Darker cells indicate more pending positions. Closed positions are excluded.'));
  host.append(table(['Office',...m.kinds,'Total open','Overdue','Due today'],m.offices.map(o=>[o.name,...m.kinds.map(k=>o.byKind[k]||0),o.open,o.overdue,o.today]),true));
 }else if(tab==='calendar'){
  host.append(node('p','Only valid configured dates for open pending reports. '+m.verify+' positions require date verification; '+m.undated+' have no deadline.'));
  host.append(table(['Deadline (IST)','Open positions','Offices','Distinct report names'],m.calendar.map(d=>[d.date,d.count,d.offices,d.subjects])));
  if(!m.calendar.length)host.append(node('p','No dated open pending positions.'));
  window.ADGBMasterCalendar?.mount(host,m,today);
 }else if(tab==='exceptions'){
  host.append(node('p','Current-cycle metadata checks only; this does not verify the contents of uploaded PDFs or underlying Annexure totals.'));
  host.append(table(['Office','Report','Check required'],m.exceptions.map(x=>[x.office,x.subject,x.issues])));
  if(!m.exceptions.length)host.append(node('p','No metadata issues detected by these checks.'));
 }else{
  if(!isRecognizedAsAdmin()||!adgbV70ExportReady_()){host.append(node('p','Verified administrator session and reporting-export permission required.'));return;}
  const controls=node('div');controls.className='adgb-master-controls';const mode=node('select');mode.setAttribute('aria-label','Draft type');
  for(const [v,l] of [['brief','Executive briefing'],['reminder','Office reminder draft']]){const o=node('option',l);o.value=v;mode.append(o);}mode.value=draftType;mode.onchange=()=>{draftType=mode.value;render();};controls.append(mode);
  if(draftType==='reminder'){const picker=node('select');picker.setAttribute('aria-label','Office for reminder');const all=node('option','All authorised offices');all.value='';picker.append(all);for(const o of m.offices){const opt=node('option',o.name);opt.value=o.id;picker.append(opt);}picker.value=office;picker.onchange=()=>{office=picker.value;render();};controls.append(picker);}
  const text=node('textarea');text.readOnly=true;text.rows=11;text.setAttribute('aria-label','Generated draft');text.value=draftType==='brief'?brief(m,cycle,today):reminder(m,office,cycle,today);
  const copy=node('button','Copy draft');copy.type='button';copy.onclick=async()=>{if(!ready()||!isRecognizedAsAdmin()||!adgbV70ExportReady_())return render();try{await navigator.clipboard.writeText(text.value);status.textContent='Draft copied. Nothing has been sent.';}catch{status.textContent='Select and copy the draft manually.';}};controls.append(copy);host.append(controls,text,node('p','Draft only. Review figures, authority and recipients before official issue.'));
 }
}
function init(){
 const root=$('adgbMasterAnalysis');if(!root)return;
 root.addEventListener('toggle',render);root.querySelectorAll('[data-master-analysis]').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.masterAnalysis;render();}));
 window.addEventListener('adgb-v22-data',render);window.addEventListener('adgb-auth-changed',()=>{office='';draftType='brief';const h=$('adgbMasterAnalysisBody');if(h)h.replaceChildren();root.open=false;});
}
window.ADGBMasterReporting=Object.freeze({...api,render});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();