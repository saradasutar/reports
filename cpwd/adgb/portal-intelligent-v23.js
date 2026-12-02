/* V23: presentation-only tools over the existing verified reporting state. */
(()=>{
'use strict';
if(!document.body.classList.contains('v22-home'))return;
const $=s=>document.querySelector(s),make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const K='adgbV23Preferences',types=['ALL','MONTHLY','QUARTERLY','HALF_YEARLY','ANNUAL','FORTNIGHTLY','ONE_TIME'],statuses=['all','pending','submitted'];
const tools=[['matrix','Regular reports'],['pending','Pending reports'],['actions','Action required'],['analytics','Office analytics'],['register','Submission register'],['archive','Historical archive'],['importantLinks','Important links'],['recent','Recent submissions']];
const defaults={favorites:['pending','actions'],views:[],width:280,home:'matrix',theme:'light'};
function normalize(p){p=p&&typeof p==='object'?p:{};return {favorites:Array.isArray(p.favorites)?[...new Set(p.favorites.filter(x=>tools.some(t=>t[0]===x)))].slice(0,6):defaults.favorites.slice(),views:Array.isArray(p.views)?p.views.filter(v=>v&&typeof v.name==='string'&&types.includes(v.kind)&&statuses.includes(v.status)).slice(0,8).map(v=>({name:v.name.slice(0,48),kind:v.kind,status:v.status})):[],width:[220,280,340,400].includes(p.width)?p.width:280,home:['matrix','pending','actions'].includes(p.home)?p.home:'matrix',theme:['light','dim','system'].includes(p.theme)?p.theme:'light'};}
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
function show(title){if(!dialog.open)lastFocus=document.activeElement;heading.textContent=title;clear(body);if(!dialog.open)dialog.showModal();}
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
 const width=select([['220','Narrow'],['280','Standard'],['340','Wide'],['400','Extra wide']],String(prefs.width)),home=select([['matrix','Regular reports'],...['pending','actions'].filter(allowed).map(x=>[x,tools.find(t=>t[0]===x)[1]])],prefs.home),theme=select([['light','Light'],['dim','Dim workspace'],['system','Follow system']],prefs.theme);
 const dp=window.ADGBDisplayPreferences?.get(),density=select([['compact','Compact'],['comfortable','Comfortable']],dp?.density||'compact'),sidebar=select([['expanded','Expanded'],['collapsed','Collapsed']],dp?.sidebar||'expanded'),remember=make('input');remember.type='checkbox';remember.checked=dp?.remember===true;
 body.append(field('Report-name column',width),field('Opening page',home),field('Workspace theme',theme));if(dp)body.append(field('Display density',density),field('Desktop sidebar',sidebar),field('Remember current type and status',remember));
 body.append(btn('Save preferences',()=>{prefs={...prefs,favorites:checks.filter(x=>x[1].checked).map(x=>x[0]).slice(0,6),width:Number(width.value),home:home.value||'matrix',theme:theme.value};if(dp)window.ADGBDisplayPreferences.set({density:density.value,sidebar:sidebar.value,remember:remember.checked});save();applyAppearance();renderQuick();close();}));
 body.append(make('h3','Saved report views'));
 const name=make('input');name.placeholder='Name this filter combination';name.maxLength=48;body.append(field('View name',name),btn('Save current type and status',()=>{const label=name.value.trim();if(!label){name.focus();return;}prefs.views=[...prefs.views.filter(v=>v.name!==label),{name:label,...currentView()}].slice(-8);save();renderQuick();settings();}));
 for(const v of prefs.views){const r=make('div');r.className='v23-row';r.append(make('span',v.name+' · '+v.kind+' · '+v.status),btn('Open',()=>{close();apply(v);}),btn('Remove',()=>{prefs.views=prefs.views.filter(x=>x!==v);save();renderQuick();settings();}));body.append(r);}
 body.append(btn('Reset V23 preferences',()=>{if(!confirm('Reset local shortcuts and appearance?'))return;prefs=normalize(null);window.ADGBDisplayPreferences?.set({density:'compact',sidebar:'expanded',remember:false});save();applyAppearance();renderQuick();settings();}));
}
function model(){
 if(!ready()||!allowed('matrix'))return null;
 try{const today=adgbTodayIST(),officeId=$('#officeFilter')?.value||'',offices=state.offices.filter(o=>!officeId||o.id===officeId);
 const subjects=state.subjects,items=[];
 for(const s of subjects){const d=adgbDeadlineForSubject(s),statuses=offices.map(o=>({name:o.name,id:o.id,submitted:!!reportStatusFor(s,o)?.submitted,physical:!!reportStatusFor(s,o)?.receivedPhysically}));
 const pending=statuses.filter(o=>!o.submitted),closed=s.submissionEnabled===false;
 items.push({id:String(s.id),name:String(s.name),kind:adgbKindOf(s),date:d.date||'',review:!!d.review,closed,statuses,pending:pending.length});
 }return {today,officeCount:offices.length,items};}catch{return null;}
}
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;}
function deadlineItems(m){return m.items.filter(x=>!x.closed&&x.pending>0);}
function update(){
 if(!host||!notice)return;
 renderQuick();clear(notice);notice.hidden=true;
 if(!document.body.classList.contains('v24-tools-open'))return;
 const m=model();
 if(!m){notice.hidden=true;return;}
 notice.hidden=false;
 const pending=deadlineItems(m),overdue=pending.filter(x=>!x.review&&validDate(x.date)&&x.date<m.today).reduce((n,x)=>n+x.pending,0),today=pending.filter(x=>!x.review&&x.date===m.today).reduce((n,x)=>n+x.pending,0),review=pending.filter(x=>x.review).length;
 notice.append(make('span','Current office selection'),btn(overdue+' overdue positions',()=>attention('overdue')),btn(today+' due today',()=>attention('today')));
 if(review)notice.append(btn(review+' dates to verify',()=>attention('review')));
 notice.append(btn('Calendar',calendar),btn('Report details',details),btn('Office progress',performance));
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
function details(){show('Report details');const m=model();if(!m){body.append(make('p','Verified data is not available.'));return;}const q=make('input');q.type='search';q.placeholder='Find report subject';q.setAttribute('aria-label','Search report subjects');const results=make('div');body.append(q,results);function draw(){clear(results);const query=q.value.toLowerCase().trim();const rows=m.items.filter(x=>x.name.toLowerCase().includes(query));for(const x of rows.slice(0,100))results.append(reportRow(x));if(rows.length>100)results.append(make('p','Refine your search to see more results.'));if(!rows.length)results.append(make('p','No matching subjects.'));}q.oninput=draw;draw();}
function detail(id){const m=model(),x=m?.items.find(x=>x.id===id);show('Report detail');if(!x){body.append(make('p','This report is not available in the current scope.'));return;}recent=[id,...recent.filter(x=>x!==id)].slice(0,8);body.append(make('h3',x.name),make('p',x.kind.replaceAll('_',' ')+' · '+(x.review?'Verify deadline':x.date||'No configured deadline')));for(const o of x.statuses){const r=make('div');r.className='v23-row';r.append(make('span',o.name),make('strong',o.submitted?(o.physical?'Physically received':'Submitted'):x.closed?'Closed':'Pending'));body.append(r);}body.append(btn('Find in matrix',()=>{if(!allowed('matrix'))return;close();go('matrix');$('[data-adgb-kind="ALL"]')?.click();$('[data-status-filter="all"]')?.click();const q=$('#subjectSearch');if(q){q.value=x.name;q.dispatchEvent(new Event('input',{bubbles:true}));q.focus();}}));}
function performance(){
 show('Current-cycle office progress');const m=model();if(!m){body.append(make('p','Verified data is not available.'));return;}
 body.append(make('p','Current office selection. Counts cover the loaded report subjects; closed, unsubmitted positions are displayed separately.'));
 const offices=new Map();for(const item of m.items)for(const o of item.statuses){const x=offices.get(o.id)||{name:o.name,submitted:0,pending:0,closed:0};if(o.submitted)x.submitted++;else if(item.closed)x.closed++;else x.pending++;offices.set(o.id,x);}
 for(const x of offices.values()){
 const total=x.submitted+x.pending,percent=total?Math.round(x.submitted/total*100):null,r=make('div');r.className='v23-performance';
 const top=make('div');top.className='v23-row';top.append(make('strong',x.name),make('strong',percent===null?'—':percent+'%'));
 const progress=make('progress');progress.max=100;progress.value=percent??0;progress.setAttribute('aria-label',x.name+' submission completion');
 r.append(top,progress,make('small',x.submitted+' submitted · '+x.pending+' open pending · '+x.closed+' closed'));body.append(r);}
 if(!offices.size)body.append(make('p','No offices in the current selection.'));
 if(allowed('analytics'))body.append(btn('Open full office analytics',()=>{close();go('analytics');}));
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
  category('PERSONAL WORKSPACE');for(const v of prefs.views)if(allowed('matrix'))action('Saved view: '+v.name+'  ›',()=>closeThen(()=>apply(v)));action('Report details  ›',details);action('Office progress  ›',performance);action('Reporting attention  ›',()=>attention());action('Find reports and sections  ›',()=>closeThen(()=>$('[data-ux21-launch]')?.click()));action('Recent reports  ›',recentList);action('Preferences & saved views  ›',settings);action('Quick guide  ›',help);
  category('MANAGEMENT');for(const [id,label] of [['subjects','Manage report subjects'],['control','Admin Control Centre'],['health','System health'],['print','Print pending status']]){if(allowed(id))action(label+'  ›',()=>closeThen(()=>go(id)));}action('Account & administration  ›',accountMenu);action('Print / reporting tools  ›',()=>closeThen(()=>{if(!go('matrix'))return;document.body.classList.add('v25-filters-open');filter.setAttribute('aria-expanded','true');filter.textContent='Filters ▴';$('#v25FilterArea')?.scrollIntoView({block:'center'});}));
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
  const s=currentView(),o=$('#officeFilter')?.value,active=s.status!=='all'||!!o;extra.value=extraTypes.some(x=>x[0]===s.kind)?s.kind:'';extra.classList.toggle('v25-type-selected',!!extra.value);
  const open=document.body.classList.contains('v25-filters-open');filter.setAttribute('aria-expanded',String(open));filter.textContent=(active?'Filters •':'Filters')+(open?' ▴':'');filter.setAttribute('aria-label',active?'Filters, active office or status selection':'Report filters');
  const cycle=$('#cycleName');if(mobile.matches&&cycle?.textContent.includes(' submission cycle'))cycle.textContent=cycle.textContent.replace(/\s+submission cycle$/i,'');
 }
 document.addEventListener('click',e=>{if(e.target.closest('[data-status-filter],[data-adgb-kind],#v22ClearFilters'))queueMicrotask(sync);});
 $('#officeFilter')?.addEventListener('change',sync);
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
 applyAppearance();renderQuick();
 $('#officeFilter')?.addEventListener('change',update);
 window.addEventListener('adgb-v22-data',e=>{verifiedSession=e.detail?.verified===true;if(!verifiedSession&&dialog.open)close();update();if(e.detail?.verified&&!opened){opened=true;if(prefs.home!=='matrix')go(prefs.home);}});
 window.addEventListener('adgb-auth-changed',()=>{verifiedSession=false;recent=[];if(dialog.open)close();notice.hidden=true;renderQuick();});
 window.addEventListener('adgb-v23-render',update);
 matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',applyAppearance);
 update();
 try{v25Init();}catch(e){console.error('Mobile navigation could not initialise',e);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();