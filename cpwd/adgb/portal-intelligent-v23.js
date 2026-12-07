/* V23: presentation-only tools over the existing verified reporting state. */
(()=>{
'use strict';
if(!document.body.classList.contains('v22-home'))return;
const $=s=>document.querySelector(s),make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const K='adgbV23Preferences',types=['ALL','MONTHLY','QUARTERLY','HALF_YEARLY','ANNUAL','FORTNIGHTLY','ONE_TIME'],statuses=['all','pending','submitted'];
const tools=[['matrix','Regular reports'],['pending','Pending reports'],['actions','Action required'],['analytics','Office analytics'],['register','Submission register'],['archive','Historical archive'],['importantLinks','Important links'],['recent','Recent submissions']];
const defaults={favorites:['pending','actions'],views:[],width:280,home:'matrix',theme:'light'};
function normalize(p){p=p&&typeof p==='object'?p:{};return {favorites:Array.isArray(p.favorites)?[...new Set(p.favorites.filter(x=>tools.some(t=>t[0]===x)))].slice(0,6):defaults.favorites.slice(),views:Array.isArray(p.views)?p.views.filter(v=>v&&typeof v.name==='string'&&types.includes(v.kind)&&statuses.includes(v.status)).slice(0,8).map(v=>({name:v.name.slice(0,48),kind:v.kind,status:v.status})):[],width:[220,280,340,400].includes(p.width)?p.width:280,home:['matrix','pending','actions','role'].includes(p.home)?p.home:'matrix',theme:['light','dim','system'].includes(p.theme)?p.theme:'light'};}
let prefs=normalize(null);try{prefs=normalize(JSON.parse(localStorage.getItem(K)||'null'));}catch{}
function save(){try{localStorage.setItem(K,JSON.stringify(prefs));}catch{}}
function nav(id){return $('.adgb-side-nav [data-adgb-nav="'+id+'"]');}
function allowed(id){const n=nav(id);return !!n&&!n.hidden&&!n.disabled&&!n.classList.contains('hidden')&&n.dataset.adgbDisabled!=='true'&&n.getAttribute('aria-disabled')!=='true';}
function go(id){if(!allowed(id))return false;const n=nav(id);if(n.closest('#adgbAdvancedNav')?.hidden)$('#adgbMoreTools')?.click();n.click();return true;}
let verifiedSession=false;
function ready(){try{return verifiedSession&&state.connected===true&&!document.body.classList.contains('v22-unverified')&&!$('#v22DataMessage')?.textContent.includes('Connection interrupted')&&!$('#v22DataMessage')?.textContent.includes('Refreshing');}catch{return false;}}
function btn(label,fn){const b=make('button',label);b.type='button';b.className='v23-btn';b.addEventListener('click',fn);return b;}
function field(label,control){const l=make('label');l.append(make('span',label),control);return l;}
function select(options,value){const s=make('select');for(const [k,v] of options){const o=make('option',v);o.value=k;s.append(o);}s.value=value;return s;}
function currentView(){return {kind:$('[data-adgb-kind].active')?.dataset.adgbKind||'ALL',status:$('[data-status-filter].active')?.dataset.statusFilter||'all'};}
function apply(v){if(!go('matrix'))return;$('#v22ClearFilters')?.click();$('[data-adgb-kind="'+v.kind+'"]')?.click();$('[data-status-filter="'+v.status+'"]')?.click();}
function clear(n){n.replaceChildren();}
let host,quick,notice,dialog,body,heading,lastFocus,recent=[],selectedDate='',month='',opened=false;
let pendingRefresh=null;
function show(title){pendingRefresh=null;if(!dialog.open)lastFocus=document.activeElement;heading.textContent=title;clear(body);if(!dialog.open)dialog.showModal();}
function close(){if(dialog.open)dialog.close();}
function applyAppearance(){document.body.classList.toggle('v23-dim',prefs.theme==='dim'||prefs.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.body.style.setProperty('--v23-report-width',prefs.width+'px');}
function renderQuick(){
 clear(quick);
 for(const id of prefs.favorites){if(allowed(id))quick.append(btn(tools.find(t=>t[0]===id)[1],()=>go(id)));}
 if(allowed('matrix'))for(const v of prefs.views.slice(0,2))quick.append(btn(v.name,()=>apply(v)));
}
function settings(){
 show('Personal workspace');
 const intro=make('p','Preferences are saved only in this browser. No report data, credentials or personal records are stored.');intro.className='v23-muted';body.append(intro);
 const checks=[];for(const [id,label] of tools){if(!allowed(id))continue;const input=make('input');input.type='checkbox';input.checked=prefs.favorites.includes(id);checks.push([id,input]);body.append(field(label,input));}
 const width=select([['220','Narrow'],['280','Standard'],['340','Wide'],['400','Extra wide']],String(prefs.width)),home=select([['matrix','Regular reports'],['role','Role-based opening page'],...['pending','actions'].filter(allowed).map(x=>[x,tools.find(t=>t[0]===x)[1]])],prefs.home),theme=select([['light','Light'],['dim','Dim workspace'],['system','Follow system']],prefs.theme);
 const dp=window.ADGBDisplayPreferences?.get(),density=select([['compact','Compact'],['comfortable','Comfortable']],dp?.density||'compact'),sidebar=select([['expanded','Expanded'],['icons','Icons only'],['collapsed','Hidden']],dp?.sidebar||'expanded'),remember=make('input'),rememberPanels=make('input');remember.type='checkbox';remember.checked=dp?.remember===true;rememberPanels.type='checkbox';rememberPanels.checked=dp?.rememberPanels===true;
 body.append(field('Report-name column',width),field('Opening page',home),field('Workspace theme',theme));if(dp)body.append(field('Display density',density),field('Desktop sidebar',sidebar),field('Remember current type and status',remember),field('Remember expanded dashboard sections',rememberPanels));
 const panelChoices=[];if(dp){const sectionList=make('div');sectionList.append(make('p','Choose dashboard sections to open automatically when remembering sections is enabled.'));for(const [id,label] of [['v22CpcDetails','8th CPC consolidated return'],['v22OfficeProgress','Office-wise progress'],['v22Activity','Timeline and recent submissions']]){const box=make('input');box.type='checkbox';box.checked=document.getElementById(id)?.open===true;panelChoices.push([id,box]);sectionList.append(field(label,box));}body.append(sectionList);}
 body.append(btn('Save preferences',()=>{prefs={...prefs,favorites:checks.filter(x=>x[1].checked).map(x=>x[0]).slice(0,6),width:Number(width.value),home:home.value||'matrix',theme:theme.value};if(dp)window.ADGBDisplayPreferences.set({density:density.value,sidebar:sidebar.value,remember:remember.checked,rememberPanels:rememberPanels.checked,panels:panelChoices.filter(x=>x[1].checked).map(x=>x[0])});save();applyAppearance();renderQuick();close();}));
 body.append(make('h3','Saved report views'));
 const name=make('input');name.placeholder='Name this filter combination';name.maxLength=48;body.append(field('View name',name),btn('Save current type and status',()=>{const label=name.value.trim();if(!label){name.focus();return;}prefs.views=[...prefs.views.filter(v=>v.name!==label),{name:label,...currentView()}].slice(-8);save();renderQuick();settings();}));
 for(const v of prefs.views){const r=make('div');r.className='v23-row';r.append(make('span',v.name+' · '+v.kind+' · '+v.status),btn('Open',()=>{close();apply(v);}),btn('Remove',()=>{prefs.views=prefs.views.filter(x=>x!==v);save();renderQuick();settings();}));body.append(r);}
 body.append(btn('Reset V23 preferences',()=>{if(!confirm('Reset local shortcuts and appearance?'))return;prefs=normalize(null);window.ADGBDisplayPreferences?.set({density:'compact',sidebar:'expanded',remember:false,rememberPanels:false,panels:[]});save();applyAppearance();renderQuick();settings();}));
}
function model(){
 if(!ready()||!allowed('matrix'))return null;
 try{const today=adgbTodayIST(),officeId=$('#officeFilter')?.value||'',offices=state.offices.filter(o=>!officeId||o.id===officeId);
 const subjects=state.subjects,items=[];
 for(const s of subjects){const d=adgbDeadlineForSubject(s),statuses=offices.map(o=>({name:o.name,id:o.id,submitted:!!reportStatusFor(s,o)?.submitted,physical:!!reportStatusFor(s,o)?.receivedPhysically}));
 const pending=statuses.filter(o=>!o.submitted),closed=s.submissionEnabled===false;
 items.push({id:String(s.id),name:String(s.name),kind:adgbKindOf(s),date:d.date||'',review:!!d.review,closed,statuses,pending:pending.length});
 }return {today,officeCount:offices.length,offices:offices.map(o=>({id:String(o.id),name:String(o.name)})),cycle:$('#cycleName')?.textContent||'Current reporting cycle',items};}catch{return null;}
}
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;}
function deadlineItems(m){return m.items.filter(x=>!x.closed&&x.pending>0);}
function update(){
 if(!host||!notice)return;
 renderQuick();clear(notice);notice.hidden=true;
 if(dialog?.open&&pendingRefresh)pendingRefresh();
 if(!document.body.classList.contains('v24-tools-open'))return;
 const m=model();
 if(!m){notice.hidden=true;return;}
 notice.hidden=false;
 const pending=deadlineItems(m),overdue=pending.filter(x=>!x.review&&validDate(x.date)&&x.date<m.today).reduce((n,x)=>n+x.pending,0),today=pending.filter(x=>!x.review&&x.date===m.today).reduce((n,x)=>n+x.pending,0),review=pending.filter(x=>x.review).length;
 notice.append(make('span','Current office selection'),btn(overdue+' overdue positions',()=>attention('overdue')),btn(today+' due today',()=>attention('today')));
 if(review)notice.append(btn(review+' dates to verify',()=>attention('review')));
 notice.append(btn('Calendar',calendar),btn('Report details',details),btn('Office progress',performance));if(allowed('pending'))notice.append(btn('Pending statement',pendingStatement));
}
function reportRow(x){const r=make('div');r.className='v23-row';const text=make('div');text.append(make('strong',x.name),make('small',x.kind.replaceAll('_',' ')+' · '+(x.review?'Verify deadline':x.date||'No configured deadline')+' · '+x.pending+' pending office(s)'+(x.closed?' · Closed':'')));r.append(text,btn('Details',()=>detail(x.id)));return r;}
function attention(filter='all'){show('Reporting attention');const m=model();if(!m){body.append(make('p','Verified current-cycle data is not available.'));return;}
 const s=select([['all','All open pending'],['overdue','Overdue'],['today','Due today'],['review','Verify dates'],['undated','No configured date']],filter);body.append(field('Show',s));const list=make('div');body.append(list);
 function draw(){clear(list);const rows=deadlineItems(m).filter(x=>s.value==='all'||s.value==='review'&&x.review||s.value==='undated'&&!x.date&&!x.review||!x.review&&validDate(x.date)&&(s.value==='overdue'&&x.date<m.today||s.value==='today'&&x.date===m.today));rows.sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));for(const x of rows)list.append(reportRow(x));if(!rows.length)list.append(make('p','No matching pending report positions.'));}
 s.onchange=draw;draw();
}
function calendar(){
 show('Current-cycle reporting calendar');const m=model();if(!m){body.append(make('p','Verified report dates are unavailable.'));return;}
 if(!month)month=m.today.slice(0,7);if(!selectedDate)selectedDate=m.today;
 const header=make('div');header.className='v23-row';const grid=make('div');grid.className='v23-calendar';const list=make('div');
 const move=delta=>{const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);month=d.toISOString().slice(0,7);selectedDate=month+'-01';draw();};
 header.append(btn('Previous',()=>move(-1)),make('strong'),btn('Next',()=>move(1)));body.append(make('p','Only deadlines already configured for the current cycle are displayed. Other months are not a forecast.'),header,grid,list);
 function draw(){const date=new Date(month+'-01T00:00:00Z');header.querySelector('strong').textContent=date.toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});clear(grid);clear(list);
 for(const w of ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'])grid.append(make('small',w));for(let i=0;i<(date.getUTCDay()+6)%7;i++)grid.append(make('span'));
 const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate(),dated=m.items.filter(x=>!x.review&&validDate(x.date));
 for(let d=1;d<=last;d++){const day=month+'-'+String(d).padStart(2,'0'),count=dated.filter(x=>x.date===day).length,b=btn(String(d)+(count?' · '+count:''),()=>{selectedDate=day;draw();});b.classList.toggle('selected',day===selectedDate);b.setAttribute('aria-label',day+', '+count+' report deadlines');b.setAttribute('aria-pressed',String(day===selectedDate));grid.append(b);}
 list.append(make('h3',selectedDate));const rows=dated.filter(x=>x.date===selectedDate);for(const x of rows)list.append(reportRow(x));if(!rows.length)list.append(make('p','No configured current-cycle deadline on this date.'));
 }draw();
}

/* V38: pending positions only, from the current verified authorised snapshot. */
function pendingRows(m,officeId,kind,deadline){
 const ranks={overdue:0,today:1,upcoming:2,review:3,undated:4},labels={overdue:'Overdue',today:'Due today',upcoming:'Upcoming',review:'Verify date',undated:'No deadline'};
 const rows=[];
 for(const x of m.items){
  if(x.closed||(kind!=='ALL'&&x.kind!==kind))continue;
  const key=x.review||(x.date&&!validDate(x.date))?'review':!x.date?'undated':x.date<m.today?'overdue':x.date===m.today?'today':'upcoming';
  if(deadline!=='all'&&deadline!==key)continue;
  for(const o of x.statuses)if(!o.submitted&&(!officeId||String(o.id)===officeId))rows.push({officeId:String(o.id),office:o.name,subject:x.name,kind:x.kind.replaceAll('_',' '),date:key==='review'?'Verify date':x.date||'Not set',key,status:labels[key]});
 }
 return rows.sort((a,b)=>ranks[a.key]-ranks[b.key]||a.date.localeCompare(b.date)||a.office.localeCompare(b.office)||a.subject.localeCompare(b.subject));
}
/* V46: one reminder heading per office, using only already-filtered pending positions. */
function pendingOfficeGroups(rows){
 const groups=new Map();
 for(const x of rows){const key=String(x.officeId||x.office);if(!groups.has(key))groups.set(key,{name:x.office,rows:[]});groups.get(key).rows.push(x);}
 return [...groups.values()];
}
function pendingReminderText(d,typeLabel,deadlineLabel){
 const groups=pendingOfficeGroups(d.rows);
 const out=['O/o ADG(B), CPWD Bengaluru','Pending report reminder — '+d.m.cycle,'As of '+d.m.today+' (IST) · '+d.office,'Report type: '+typeLabel+' · '+deadlineLabel,d.rows.length+' open pending position(s) across '+groups.length+' office(s)'];
 for(const g of groups){out.push('',g.name+' ('+g.rows.length+' pending)');g.rows.forEach((x,i)=>out.push((i+1)+'. '+x.subject+' ('+x.kind+') — '+x.status+'; deadline: '+x.date));}
 out.push('','Kindly submit the pending reports through the Report Submission Portal. For dates marked for verification, please confirm the applicable deadline.');
 return out.join('\n');
}
/* V47: build a standalone A4 statement from the same authorised, filtered snapshot. */
function pendingPrintDocument(doc,d,typeLabel,deadlineLabel){
 doc.title='Pending Report Statement';doc.documentElement.lang='en';
 const style=doc.createElement('style');style.textContent='@page{size:A4 portrait;margin:12mm 12mm 16mm;@bottom-center{content:"Page " counter(page) " of " counter(pages);font:9pt Arial;color:#333}}body{font:10pt Arial,sans-serif;color:#111;margin:20px;line-height:1.35}h1,h2{text-align:center;margin:3px 0;break-after:avoid}h1{font-size:15pt}h2{font-size:11pt}p{margin:5px 0}table{border-collapse:collapse;width:100%;margin:8px 0;table-layout:fixed}th,td{border:0.6pt solid #777;text-align:left;padding:4px;overflow-wrap:anywhere;vertical-align:top}th{background:#f2f2f2;color:#111;font-weight:700}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.office-heading{font-weight:bold;background:#f2f2f2;break-after:avoid;page-break-after:avoid}.office-heading td{border-top:1.2pt solid #444}.report-office{font-size:9pt;color:#222;display:block;margin-top:2px}.report-status{font-weight:700}.sign{text-align:right;margin-top:22px;break-inside:avoid}.sign p{margin:6px 0}button{padding:9px 14px;font:inherit}@media print{body{margin:0}button,.screen-help{display:none!important}th,.office-heading{print-color-adjust:exact;-webkit-print-color-adjust:exact}}';
 doc.head.append(style);
 function el(tag,t,parent=doc.body){const e=doc.createElement(tag);e.textContent=t;parent.append(e);return e;}
 el('h2','O/o Additional Director General (B), CPWD, Bengaluru');el('h1','Pending Report Statement');
 el('p',d.m.cycle+' · As of '+d.m.today+' (IST)');el('p',d.office+' · '+typeLabel+' · '+deadlineLabel);
 const groups=pendingOfficeGroups(d.rows);
 el('p',d.rows.length+' open pending positions across '+groups.length+' office(s) · '+d.rows.filter(x=>x.key==='overdue').length+' overdue · '+d.rows.filter(x=>x.key==='today').length+' due today');
 const table=el('table',''),cols=el('colgroup','',table);for(const width of ['7%','54%','19%','20%'])el('col','',cols).style.width=width;
 const thead=el('thead','',table),head=el('tr','',thead);for(const label of ['Sl.','Report subject / type','Deadline','Status'])el('th',label,head).scope='col';
 const tb=el('tbody','',table);let serial=0;
 for(const g of groups){const heading=el('tr','',tb);heading.className='office-heading';const cell=el('td',g.name+' — '+g.rows.length+' pending',heading);cell.colSpan=4;for(const x of g.rows){const tr=el('tr','',tb);el('td',String(++serial),tr);const subject=el('td',x.subject+' ('+x.kind+')',tr);el('span',g.name,subject).className='report-office';el('td',x.date,tr);el('td',x.status,tr).className='report-status';}}
 el('p','Closed and submitted returns excluded. Dates requiring verification are not classified as overdue.');
 const sign=el('div','');sign.className='sign';for(const line of ['Signature: __________________','Designation: __________________','Office: __________________'])el('p',line,sign);
 const help=el('p','Use Print / Save PDF with A4 paper. If page numbering is not supplied by your browser, enable its Headers and footers option.');help.className='screen-help';
 const button=el('button','Print / Save PDF');button.type='button';return button;
}
/* V48: CSV with Excel-compatible UTF-8 BOM and formula-injection protection. */
function pendingCsvCell(value){
 let text=String(value??'');
 if(/^[\s\uFEFF]*[=+\-@]/u.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
function pendingCsvText(d,typeLabel,deadlineLabel){
 const records=[['Sl.','Office','Report subject','Report type','Deadline','Status','Reporting cycle','As of (IST)','Report type filter','Deadline filter']];
 let serial=0;
 for(const g of pendingOfficeGroups(d.rows))for(const x of g.rows)records.push([++serial,g.name,x.subject,x.kind,x.date,x.status,d.m.cycle,d.m.today,typeLabel,deadlineLabel]);
 return '\uFEFF'+records.map(row=>row.map(pendingCsvCell).join(',')).join('\r\n')+'\r\n';
}
/* V49: derive office progress from the same verified reporting snapshot. */
function officeProgressRows(m){
 const offices=new Map(m.offices.map(o=>[String(o.id),{id:String(o.id),name:o.name,submitted:0,pending:0,closed:0,overdue:0,dueToday:0,verify:0}]));
 for(const item of m.items)for(const o of item.statuses){
  const x=offices.get(String(o.id));if(!x)continue;
  if(o.submitted){x.submitted++;continue;}
  if(item.closed){x.closed++;continue;}
  x.pending++;
  if(item.review||(item.date&&!validDate(item.date)))x.verify++;
  else if(item.date&&item.date<m.today)x.overdue++;
  else if(item.date===m.today)x.dueToday++;
 }
 return [...offices.values()].map(x=>({...x,percent:x.submitted+x.pending?Math.round(100*x.submitted/(x.submitted+x.pending)):null})).sort((a,b)=>b.overdue-a.overdue||b.dueToday-a.dueToday||b.pending-a.pending||a.name.localeCompare(b.name));
}
/* V52: count the active filters in the mobile workspace. */
function activeReportFilters(view,office,search){return Number(!!view?.status&&view.status!=='all')+Number(!!view?.kind&&view.kind!=='ALL')+Number(!!String(office??'').trim())+Number(!!String(search??'').trim());}
function pendingStatement(initialOffice){
 const requestedOffice=typeof initialOffice==='string'?initialOffice:'';let firstDraw=true;
 if(!allowed('matrix')||!allowed('pending'))return;
 show('Pending report statement');
 const scope=make('p'),of=select([['','All offices in current selection']],''),
 kind=select(types.map(k=>[k,k==='ALL'?'All report types':k.replaceAll('_',' ')]),'ALL'),
 deadline=select([['all','All open pending'],['overdue','Overdue'],['today','Due today'],['upcoming','Upcoming'],['review','Verify dates'],['undated','No deadline']],'all');
 const controls=make('div');controls.className='v38-filters';controls.append(field('Office',of),field('Report type',kind),field('Deadline',deadline));
 const summary=make('p'),list=make('div'),actions=make('div'),status=make('p');status.setAttribute('role','status');actions.className='v38-actions';
 function snapshot(){const m=model();if(!m||!allowed('pending'))return null;if(of.value&&!m.offices.some(o=>o.id===of.value))return null;return {m,rows:pendingRows(m,of.value,kind.value,deadline.value),office:of.value?m.offices.find(o=>o.id===of.value).name:'All offices in current selection'};}
 function exportAllowed(){return allowed('print')&&typeof isRecognizedAsAdmin==='function'&&isRecognizedAsAdmin();}
 function textFor(d){return pendingReminderText(d,kind.options[kind.selectedIndex].text,deadline.options[deadline.selectedIndex].text);}
 const copy=btn('Copy reminder',async()=>{const d=snapshot();if(!d||!exportAllowed()||!d.rows.length){draw();return;}const text=textFor(d);body.querySelectorAll('textarea[aria-label="Reminder text"]').forEach(e=>e.remove());try{await navigator.clipboard.writeText(text);status.textContent='Reminder copied. Review before forwarding.';}catch{status.textContent='Clipboard unavailable. Select and copy the reminder below.';const area=make('textarea');area.readOnly=true;area.value=text;area.rows=8;area.setAttribute('aria-label','Reminder text');status.after(area);area.focus();area.select();}});
 const print=btn('Print / Save PDF',()=>{const d=snapshot();if(!d||!exportAllowed()||!d.rows.length){draw();return;}const w=window.open('','_blank');if(!w){status.textContent='Print preview was blocked. Allow pop-ups for this website, then use Print / Save PDF again.';return;}try{w.opener=null;const button=pendingPrintDocument(w.document,d,kind.options[kind.selectedIndex].text,deadline.options[deadline.selectedIndex].text);button.onclick=()=>w.print();status.textContent='Print preview opened. Use its Print / Save PDF button if the print dialog does not appear.';w.focus();try{w.print();}catch{}}catch{w.close();status.textContent='Print preview could not be prepared. Please retry.';}});
 const csv=btn('Excel / CSV',()=>{const d=snapshot();if(!d||!exportAllowed()||!d.rows.length){draw();return;}let url;try{const blob=new Blob([pendingCsvText(d,kind.options[kind.selectedIndex].text,deadline.options[deadline.selectedIndex].text)],{type:'text/csv;charset=utf-8'});url=URL.createObjectURL(blob);const link=make('a');link.href=url;link.download='ADGB-Pending-Reports-'+d.m.today+'.csv';document.body.append(link);try{link.click();}finally{link.remove();}status.textContent='CSV prepared for download. Open it in Excel; the file contains the current filtered pending positions.';}catch{status.textContent='CSV export could not be prepared. Please retry.';}finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);}});
 actions.append(copy,print,csv);body.append(scope,controls,summary,actions,status,list);
 function draw(){const m=model();clear(list);status.textContent='';body.querySelectorAll('textarea[aria-label="Reminder text"]').forEach(e=>e.remove());if(!m||!allowed('pending')){scope.textContent='Verified current-cycle data is unavailable. Refresh the portal before using this statement.';controls.hidden=true;summary.textContent='';copy.disabled=true;print.disabled=true;csv.disabled=true;return;}controls.hidden=false;const previous=firstDraw&&requestedOffice?requestedOffice:of.value;firstDraw=false;of.replaceChildren();for(const [id,name] of [['','All offices in current selection'],...m.offices.map(o=>[o.id,o.name])]){const opt=make('option',name);opt.value=id;of.append(opt);}of.value=m.offices.some(o=>o.id===previous)?previous:'';const d=snapshot();if(!d){summary.textContent='Select an authorised office.';copy.disabled=true;print.disabled=true;csv.disabled=true;return;}scope.textContent=m.cycle+' · As of '+m.today+' (IST). Covers the current office selection; excludes closed and submitted returns.';summary.textContent=d.rows.length+' pending positions across '+pendingOfficeGroups(d.rows).length+' office(s) · '+d.rows.filter(x=>x.key==='overdue').length+' overdue · '+d.rows.filter(x=>x.key==='today').length+' due today';copy.hidden=print.hidden=csv.hidden=!exportAllowed();copy.disabled=print.disabled=csv.disabled=!d.rows.length;for(const x of d.rows){const row=make('div');row.className='v23-row v38-row';const desc=make('div');desc.append(make('strong',x.subject),make('small',x.office+' · '+x.kind));const tag=make('span',x.status+' · '+x.date);tag.className='v38-status';tag.dataset.priority=x.key;row.append(desc,tag);list.append(row);}if(!d.rows.length)list.append(make('p','No matching open pending positions.'));}
 for(const control of [of,kind,deadline])control.onchange=draw;
 pendingRefresh=draw;draw();
}

function details(){show('Report details');const m=model();if(!m){body.append(make('p','Verified data is not available.'));return;}const q=make('input');q.type='search';q.placeholder='Find report subject';q.setAttribute('aria-label','Search report subjects');const results=make('div');body.append(q,results);function draw(){clear(results);const query=q.value.toLowerCase().trim();const rows=m.items.filter(x=>x.name.toLowerCase().includes(query));for(const x of rows.slice(0,100))results.append(reportRow(x));if(rows.length>100)results.append(make('p','Refine your search to see more results.'));if(!rows.length)results.append(make('p','No matching subjects.'));}q.oninput=draw;draw();}
function detail(id){const m=model(),x=m?.items.find(x=>x.id===id);show('Report detail');if(!x){body.append(make('p','This report is not available in the current scope.'));return;}recent=[id,...recent.filter(x=>x!==id)].slice(0,8);body.append(make('h3',x.name),make('p',x.kind.replaceAll('_',' ')+' · '+(x.review?'Verify deadline':x.date||'No configured deadline')));for(const o of x.statuses){const r=make('div');r.className='v23-row';r.append(make('span',o.name),make('strong',o.submitted?(o.physical?'Physically received':'Submitted'):x.closed?'Closed':'Pending'));body.append(r);}body.append(btn('Find in matrix',()=>{if(!allowed('matrix'))return;close();go('matrix');$('[data-adgb-kind="ALL"]')?.click();$('[data-status-filter="all"]')?.click();const q=$('#subjectSearch');if(q){q.value=x.name;q.dispatchEvent(new Event('input',{bubbles:true}));q.focus();}}));}
function performance(){
 show('Current-cycle office progress');const intro=make('p'),overview=make('p'),list=make('div');body.append(intro,overview,list);
 const pending=btn('Pending report statement',()=>pendingStatement());const analytics=btn('Open full office analytics',()=>{close();go('analytics');});body.append(pending,analytics);
 function draw(){
 const m=model();clear(list);overview.textContent='';pending.hidden=true;analytics.hidden=true;
 if(!m){intro.textContent='Verified current-cycle data is unavailable. Refresh the portal to verify office progress.';return;}
 intro.textContent=m.cycle+' · As of '+m.today+' (IST). Current office selection; closed unsubmitted positions are excluded from completion percentages.';
 const rows=officeProgressRows(m),sum=k=>rows.reduce((n,x)=>n+x[k],0),submitted=sum('submitted'),open=sum('pending'),total=submitted+open;
 overview.textContent=(total?Math.round(100*submitted/total)+'% complete':'No open or submitted positions')+' · '+submitted+' submitted · '+open+' pending · '+sum('overdue')+' overdue · '+sum('dueToday')+' due today · '+sum('closed')+' closed';
 for(const x of rows){
  const r=make('div');r.className='v23-performance';const top=make('div');top.className='v23-row';top.append(make('strong',x.name),make('strong',x.percent===null?'—':x.percent+'%'));r.append(top);
  if(x.percent!==null){const progress=make('progress');progress.max=100;progress.value=x.percent;progress.setAttribute('aria-label',x.name+' submission completion');r.append(progress);}
  r.append(make('small',x.submitted+' submitted · '+x.pending+' pending · '+x.overdue+' overdue · '+x.dueToday+' due today · '+x.verify+' dates to verify · '+x.closed+' closed'));
  if(x.pending&&allowed('pending'))r.append(btn('View pending reports',()=>pendingStatement(x.id)));
  list.append(r);
 }
 if(!rows.length)list.append(make('p','No offices in the current selection.'));
 pending.hidden=!allowed('pending')||!open;analytics.hidden=!allowed('analytics');
 }
 pendingRefresh=draw;draw();
}
function help(){
 show('Quick guide');for(const [t,d] of [['Regular reports','Select the report category, office and status. The matrix remains the main working area.'],['My workspace','Use Preferences to choose shortcuts, save report type and status combinations, and change display density in Appearance.'],['Calendar','Shows configured deadlines for the current reporting cycle only. Verify unset or inconsistent dates before acting.'],['Report details','Read current office statuses and find the report in the existing matrix. Upload, edit and print use the original authorised controls.'],['8th CPC and projects','Open the separate workspaces from the sidebar.'],['Connection','If current figures cannot be verified, use Refresh or Retry connection. Do not treat unavailable data as zero.']]){body.append(make('h3',t),make('p',d));}
}
function recentList(){show('Recently viewed this session');const m=model();if(!m){body.append(make('p','Verified data is not available.'));return;}const items=recent.map(id=>m.items.find(x=>x.id===id)).filter(Boolean);for(const x of items)body.append(reportRow(x));if(!items.length)body.append(make('p','Open a report detail to start your recent list.'));}
function v25Init(){
 const header=$('header .header-inner'),filter=$('#v25FilterToggle');
 if(!header||!filter)return;
 const mobile=matchMedia('(max-width:760px)');
 const iconPaths={home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',reports:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h2M14 14h2"/>',projects:'<path d="M3 7h7l2 2h9v11H3z"/>',more:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',account:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>'};
 function icon(id){const wrapper=make('span');wrapper.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+iconPaths[id]+'</svg>';return wrapper.firstChild;}
 function available(el){return !!el&&!el.hidden&&!el.disabled&&!el.classList.contains('hidden')&&el.getAttribute('aria-disabled')!=='true'&&el.dataset.adgbDisabled!=='true';}
 function action(label,fn){const b=btn(label,fn);b.classList.add('v25-menu-action');body.append(b);return b;}
 function category(text){const h=make('p',text);h.className='v25-menu-caption';body.append(h);}
 function closeThen(fn){close();fn();}
 function selectTab(id){for(const b of bottom.querySelectorAll('button')){if(b.dataset.v25Tab===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}}
 function mainReports(home){if(!go(home?'dashboard':'matrix'))return;selectTab(home?'home':'reports');if(mobile.matches){const target=home?$('#top'):$('#v25FilterToggle');target?.scrollIntoView({block:'start',behavior:'instant'});}}
 function projects(){show('Projects & workspaces');category('INFORMATION COLLECTION');for(const [label,href] of [['8th CPC returns','./8cpc.html'],['Project centre','./8cpc.html?view=projects'],['Information projects','./information-projects.html']])action(label+'  ›',()=>location.assign(href));const raw=$('#rawDataTabButton');if(available(raw))action('Raw data  ›',()=>closeThen(()=>{raw.click();$('#rawDataPanel')?.scrollIntoView({block:'start'});}));category('ORGANISATIONS');action('All organisations  ›',()=>location.assign('../../'));}
 function accountMenu(){
  const login=$('#adgbPublicLogin'),publicBar=$('#adgbPublicBar'),userBar=$('#adgbUserBar');
  if(available(login)&&available(publicBar)){close();login.click();return;}
  if(!available(userBar))return;
  show('Account');const name=$('#adgbUserName')?.textContent||'Account',role=$('#adgbUserRole')?.textContent||'';body.append(make('h3',name),make('p',role));
  for(const [id,label] of [['adgbDriveFolderLink','Current files'],['adgbAccessControl','Access control'],['adgbSecuritySettings','Security settings'],['adgbManageUsers','Manage users'],['adminButton','Manage report subjects'],['adgbLogout','Sign out']]){
   const original=document.getElementById(id);if(available(original))action(label+'  ›',()=>{if(available(original))closeThen(()=>original.click());});
  }
 }
 function more(){
  show('More tools');category('REPORTING');
  for(const [id,label] of tools){if(id==='matrix'||!allowed(id))continue;action(label+'  ›',()=>closeThen(()=>go(id)));}
  category('PERSONAL WORKSPACE');for(const v of prefs.views)if(allowed('matrix'))action('Saved view: '+v.name+'  ›',()=>closeThen(()=>apply(v)));action('Report details  ›',details);action('Office progress  ›',performance);action('Reporting attention  ›',()=>attention());if(allowed('pending'))action('Pending report statement  ›',pendingStatement);action('Find reports and sections  ›',()=>closeThen(()=>$('[data-ux21-launch]')?.click()));action('Recent reports  ›',recentList);action('Preferences & saved views  ›',settings);action('Quick guide  ›',help);
  category('MANAGEMENT');for(const [id,label] of [['subjects','Manage report subjects'],['notices','Noticeboard'],['control','Settings'],['health','System health'],['print','Print pending status']]){if(allowed(id))action(label+'  ›',()=>closeThen(()=>go(id)));}action('Account & administration  ›',accountMenu);action('Print / reporting tools  ›',()=>closeThen(()=>{if(!go('matrix'))return;document.body.classList.add('v25-filters-open');filter.setAttribute('aria-expanded','true');filter.textContent='Filters ▴';$('#v25FilterArea')?.scrollIntoView({block:'center'});}));
 }
 const account=make('button');account.type='button';account.id='v25Account';account.className='v25-mobile-only';account.setAttribute('aria-label','Account or sign in');account.append(icon('account'),make('span','Account'));account.addEventListener('click',accountMenu);header.append(account);
 const bottom=make('nav');bottom.className='v25-bottom-nav';bottom.setAttribute('aria-label','Mobile reporting navigation');
 for(const [id,label,fn] of [['home','Home',()=>mainReports(true)],['reports','Reports',()=>mainReports(false)],['calendar','Calendar',calendar],['projects','Projects',projects],['more','More',more]]){const b=make('button');b.type='button';b.dataset.v25Tab=id;b.append(icon(id),make('span',label));b.addEventListener('click',fn);bottom.append(b);}
 document.body.append(bottom);selectTab('reports');
 const kindHost=$('.adgb-kind-filter'),extraTypes=[['','More types'],['HALF_YEARLY','Half-yearly'],['ANNUAL','Annual'],['FORTNIGHTLY','Fortnightly'],['ONE_TIME','One-time']];
 const extra=select(extraTypes,'');extra.className='v25-mobile-only v25-extra-types';extra.setAttribute('aria-label','More report types');if(kindHost){kindHost.append(extra);extra.addEventListener('change',()=>{if(extra.value)$('[data-adgb-kind="'+extra.value+'"]')?.click();});}
 filter.addEventListener('click',()=>{document.body.classList.toggle('v25-filters-open');sync();});
 function sync(){
  const logged=available($('#adgbUserBar')),pub=available($('#adgbPublicBar'));
  account.querySelector('span').textContent=logged?'Account':pub?'Login':'Account';
  account.hidden=!logged&&!pub;account.setAttribute('aria-label',logged?'Open account menu':'Sign in to reporting portal');
  for(const id of ['home','reports','calendar']){const b=bottom.querySelector('[data-v25-tab="'+id+'"]');if(b)b.disabled=!allowed(id==='home'?'dashboard':'matrix');}
  const s=currentView(),count=activeReportFilters(s,$('#officeFilter')?.value,$('#subjectSearch')?.value);extra.value=extraTypes.some(x=>x[0]===s.kind)?s.kind:'';extra.classList.toggle('v25-type-selected',!!extra.value);
  const open=document.body.classList.contains('v25-filters-open');filter.setAttribute('aria-expanded',String(open));filter.textContent=(count?'Filters ('+count+')':'Filters')+(open?' ▴':'');filter.setAttribute('aria-label',count?'Report filters, '+count+' active filters':'Report filters');
  const cycle=$('#cycleName');if(mobile.matches&&cycle?.textContent.includes(' submission cycle'))cycle.textContent=cycle.textContent.replace(/\s+submission cycle$/i,'');
 }
 document.addEventListener('click',e=>{if(e.target.closest('[data-status-filter],[data-adgb-kind],#v22ClearFilters'))queueMicrotask(sync);});
 $('#officeFilter')?.addEventListener('change',sync);
 $('#subjectSearch')?.addEventListener('input',sync);
 window.addEventListener('adgb-auth-changed',()=>queueMicrotask(sync));window.addEventListener('adgb-access-changed',()=>queueMicrotask(sync));window.addEventListener('adgb-v22-data',sync);window.addEventListener('adgb-v23-render',sync);
 mobile.addEventListener?.('change',sync);sync();document.body.classList.add('v25-ready');
}

function init(){
 const title=$('.ux21-shortcuts');if(!title)return;
 host=make('section');host.className='v23-toolbar';quick=make('div');quick.className='v23-quick';notice=make('div');notice.className='v23-attention';notice.hidden=true;
 const label=make('div','MY WORKSPACE');label.className='v23-label';const actions=make('div');actions.className='v23-actions';actions.append(btn('Recent',recentList),btn('Preferences',settings),btn('Help',help));
 host.id='v24WorkspaceTools';host.append(label,quick,actions,notice);title.insertAdjacentElement('afterend',host);
 const toggle=$('#v24ToolsToggle');if(toggle){toggle.addEventListener('click',()=>{const open=document.body.classList.toggle('v24-tools-open');toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'Tools ▴':'Tools ▾';if(open)update();});}
 dialog=make('dialog');dialog.className='v23-drawer';heading=make('h2','Workspace');heading.id='v23DialogTitle';dialog.setAttribute('aria-labelledby',heading.id);
 const head=make('div');head.className='v23-drawer-head';head.append(heading,btn('Close',close));body=make('div');body.className='v23-drawer-body';dialog.append(head,body);document.body.append(dialog);dialog.addEventListener('close',()=>{if(dialog.open)return;clear(body);if(lastFocus?.isConnected&&lastFocus.getClientRects().length)lastFocus.focus();});
 window.ADGBOpenWorkspacePreferences=settings;
 for(const selector of ['.adgb-heading-tools','.v25-report-tools']){const mount=$(selector);if(!mount)continue;const b=btn('Pending statement',pendingStatement);b.classList.add('v38-launch');mount.append(b);const sync=()=>{b.hidden=!allowed('matrix')||!allowed('pending');};window.addEventListener('adgb-auth-changed',()=>queueMicrotask(sync));window.addEventListener('adgb-access-changed',()=>queueMicrotask(sync));window.addEventListener('adgb-v22-data',sync);sync();}
 applyAppearance();renderQuick();
 $('#officeFilter')?.addEventListener('change',update);
 window.addEventListener('adgb-v22-data',e=>{verifiedSession=e.detail?.verified===true;if(!verifiedSession&&dialog.open)close();update();if(e.detail?.verified&&!opened){opened=true;let home=prefs.home;if(home==='role'){const role=$('#adgbUserRole')?.textContent.trim()||'';home=window.ADGB_AUTH?.token&&role==='Administrator'?'actions':window.ADGB_AUTH?.token&&/^Office\b/i.test(role)?'pending':'matrix';}if(home!=='matrix'&&allowed(home)&&(!document.body.dataset.adgbWorkspace||document.body.dataset.adgbWorkspace==='reports'))go(home);}});
 window.addEventListener('adgb-auth-changed',()=>{verifiedSession=false;recent=[];if(dialog.open)close();notice.hidden=true;renderQuick();});
 window.addEventListener('adgb-v23-render',update);
 matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',applyAppearance);
 update();
 try{v25Init();}catch(e){console.error('Mobile navigation could not initialise',e);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();