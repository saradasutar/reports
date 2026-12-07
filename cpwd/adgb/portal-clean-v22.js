/* V22 presentation and preferences only. Never stores credentials or report data. */
(()=>{
'use strict';
if(!document.body.classList.contains('v22-home'))return;
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const key='adgbV22Appearance',defaults={density:'compact',sidebar:'expanded',remember:false,kind:'ALL',status:'all',rememberPanels:false,panels:[]};
const panelIds=['v22CpcDetails','v22OfficeProgress','v22Activity'];
const sidebarMode=v=>['expanded','icons','collapsed'].includes(v)?v:'expanded';
const panelList=v=>Array.isArray(v)?panelIds.filter(id=>v.includes(id)):[];
function read(){try{const p=JSON.parse(localStorage.getItem(key)||'{}');return {density:p.density==='comfortable'?'comfortable':'compact',sidebar:sidebarMode(p.sidebar),remember:p.remember===true,rememberPanels:p.rememberPanels===true,panels:panelList(p.panels),kind:['ALL','MONTHLY','QUARTERLY','ANNUAL','HALF_YEARLY','FORTNIGHTLY','ONE_TIME'].includes(p.kind)?p.kind:'ALL',status:['all','pending','submitted'].includes(p.status)?p.status:'all'};}catch{return {...defaults};}}
let prefs=read(),restored=false;
function save(){try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}}
function setDensity(){document.body.classList.toggle('v22-comfortable',prefs.density==='comfortable');}
function syncSidebar(){const b=$('[data-ux21-wide]');if(!b)return;const collapsed=document.body.classList.contains('ux21-wide');b.textContent=collapsed?'Show sidebar':'Hide sidebar';b.setAttribute('aria-pressed',String(collapsed));}
function setSidebar(){document.body.classList.toggle('ux21-wide',prefs.sidebar==='collapsed');document.body.classList.toggle('adgb-sidebar-icons',prefs.sidebar==='icons');syncSidebar();}
function setPanelPreferences(){if(!prefs.rememberPanels)return;for(const id of panelIds){const panel=document.getElementById(id);if(panel)panel.open=prefs.panels.includes(id);}}
function sidebarLabels(){for(const el of all('.adgb-side-nav .adgb-nav-item')){const span=el.querySelector('span');const label=span?.textContent.trim();if(label){el.setAttribute('aria-label',label);if(!el.hasAttribute('title'))el.title=label;}}}
function canUse(el){return !!el&&!el.hidden&&!el.disabled&&el.getAttribute('data-adgb-disabled')!=='true';}
function reports(){const raw=$('#rawDataTabButton'),report=$('#reportsTabButton');if(raw?.classList.contains('active')&&report)report.click();}
function setFilter(status){const el=$('[data-status-filter="'+status+'"]');if(canUse(el))el.click();}
function setKind(kind){const el=$('[data-adgb-kind="'+kind+'"]');if(canUse(el))el.click();}
function updatePreferences(p){
 const density=p?.density==='comfortable'?'comfortable':'compact',sidebar=sidebarMode(p?.sidebar),remember=p?.remember===true;
 const rememberPanels=p?.rememberPanels===undefined?prefs.rememberPanels:p.rememberPanels===true;
 const panels=rememberPanels?(p?.panels===undefined?panelIds.filter(id=>document.getElementById(id)?.open):panelList(p.panels)):[];
 prefs={...prefs,density,sidebar,remember,rememberPanels,panels,kind:remember?($('[data-adgb-kind].active')?.dataset.adgbKind||'ALL'):'ALL',status:remember?($('[data-status-filter].active')?.dataset.statusFilter||'all'):'all'};
 save();setDensity();setSidebar();setPanelPreferences();
}
function connect(){
 setDensity();setSidebar();sidebarLabels();setPanelPreferences();
 for(const id of panelIds){document.getElementById(id)?.addEventListener('toggle',()=>{if(!prefs.rememberPanels)return;prefs.panels=panelIds.filter(x=>document.getElementById(x)?.open);save();});}
 window.ADGBDisplayPreferences=Object.freeze({get:()=>({...prefs}),set:updatePreferences});
 const prefsDialog=$('#v22Preferences'),density=$('#v22Density'),sidebar=$('#v22Sidebar'),remember=$('#v22Remember');
 $('[data-v22-settings]')?.addEventListener('click',()=>{if(typeof window.ADGBOpenWorkspacePreferences==='function'){window.ADGBOpenWorkspacePreferences();return;}density.value=prefs.density;sidebar.value=prefs.sidebar;remember.checked=prefs.remember;prefsDialog.showModal();});
 $('#v22SavePreferences')?.addEventListener('click',()=>{prefs={...prefs,density:density.value,sidebar:sidebar.value,remember:remember.checked};if(prefs.remember){prefs.kind=$('[data-adgb-kind].active')?.dataset.adgbKind||'ALL';prefs.status=$('[data-status-filter].active')?.dataset.statusFilter||'all';}else{prefs.kind='ALL';prefs.status='all';}save();setDensity();setSidebar();prefsDialog.close();});
 $('#v22ResetPreferences')?.addEventListener('click',()=>{prefs={...defaults};density.value=prefs.density;sidebar.value=prefs.sidebar;remember.checked=false;save();setDensity();setSidebar();});
 $('[data-ux21-wide]')?.addEventListener('click',()=>{prefs.sidebar=document.body.classList.contains('ux21-wide')?'collapsed':document.body.classList.contains('adgb-sidebar-icons')?'icons':'expanded';save();syncSidebar();});
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-adgb-nav]');if(!canUse(b))return;
  const nav=b.dataset.adgbNav;
  if(['dashboard','matrix','pending','recent','analytics','actions','register','archive','health','control','notices'].includes(nav))reports();
  if(nav==='recent'){const details=$('#v22Activity');if(details)details.open=true;const activity=$('#adgbRecentActivity'),toggle=$('#adgbRecentToggle');if(activity?.hidden&&toggle)toggle.click();}
  if(['dashboard','matrix','pending'].includes(nav)&&!['control','notices'].includes(document.body.dataset.adgbWorkspace)){for(const id of ['adgbArchivePanel','adgbRegisterPanel','adgbAnalyticsPanel','adgbActionPanel','adgbControlPanel','adgbHealthPanel','adgbNoticeAdmin']){const p=document.getElementById(id);if(p)p.hidden=true;}}
  if(nav==='matrix'||nav==='dashboard')setFilter('all');
 },true);
 for(const [selector,filter] of [['.stat-card.total','all'],['.stat-card.submitted','submitted'],['.stat-card.pending','pending']]){
  const card=$(selector);if(!card)continue;card.dataset.v22Card=filter;card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','Show '+filter+' reports');
  const go=()=>{if(document.body.classList.contains('v22-unverified'))return;reports();const nav=$('.adgb-side-nav [data-adgb-nav="matrix"]');if(canUse(nav))nav.click();setFilter(filter);$('#matrixTitle')?.scrollIntoView({block:'start'});};
  card.addEventListener('click',go);card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go();}});
 }
 all('[data-adgb-kind],[data-status-filter]').forEach(b=>b.addEventListener('click',()=>{if(!prefs.remember||!restored)return;if(b.dataset.adgbKind)prefs.kind=b.dataset.adgbKind;else prefs.status=b.dataset.statusFilter;save();}));
 $('#v22ClearFilters')?.addEventListener('click',()=>{setKind('ALL');setFilter('all');const o=$('#officeFilter'),q=$('#subjectSearch');if(o){o.value='';o.dispatchEvent(new Event('change',{bubbles:true}));}if(q){q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));}});
}
function dataState(detail){
 const verified=detail?.verified===true,retained=detail?.retained===true,loading=detail?.loading===true;
 document.body.classList.toggle('v22-unverified',!verified&&!retained);
 const msg=$('#v22DataMessage');
 if(msg){msg.hidden=verified&&!loading&&!retained;msg.textContent=loading?(retained?'Refreshing live data; showing last confirmed figures.':'Connecting to the reporting service. Figures will appear after verification.'):retained?'Connection interrupted. Showing last confirmed figures; refresh to verify the latest status.':verified?'':'Live report data could not be verified. Use Refresh or Retry connection. No data has been deleted.';}
 if(!verified&&!retained){for(const id of ['totalCount','completeCount','awaitingCount','adgbDueTodayCount','progressPercent']){const e=document.getElementById(id);if(e)e.textContent='—';}}
 if(verified&&!restored){restored=true;if(prefs.remember){const k=prefs.kind,s=prefs.status;setKind(k);setFilter(s);}}
}
window.addEventListener('adgb-v22-data',e=>dataState(e.detail));
function init(){connect();if(document.body.classList.contains('v22-unverified'))dataState({loading:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();