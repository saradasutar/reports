/* Shared presentation helpers — no backend calls and no credential storage. */
(function(){
'use strict';
const ids=['L','N','O','P','Q','R'];
const names={L:'Cadre & posts',N:'Employee-month data',O:'Retirements',P:'HRA',Q:'Location HRA',R:'Service & MACP'};
const statuses={SUBMITTED:'Submitted',NIL:'Nil',DRAFT:'Draft saved',LIVE:'Saved',PENDING:'Not started',ERROR:'Load error',CONFLICT:'Conflict',REOPENED:'Reopened',LOCKED:'Locked',SAVING:'Saving…',UNSAVED:'Unsaved changes'};
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
let currentNav=null,resizeObserver=null,observedTabs=null,scheduled=false;
function syncTabHeight(){
 const tabs=document.querySelector('#app .entry-main-tabs, #app .tabs');
 if(tabs&&tabs!==observedTabs){resizeObserver?.disconnect();observedTabs=tabs;if(typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(syncTabHeight);resizeObserver.observe(tabs);}}
 const h=tabs?.getBoundingClientRect().height||0;document.documentElement.style.setProperty('--v18-tabs-height',Math.ceil(h)+'px');
}
function refreshAnnexures(){
 const host=document.getElementById('allAnnexures');
 if(!host||!host.querySelector('[data-shared-annexure]')){currentNav?.remove();currentNav=null;return;}
 if(!currentNav||!currentNav.isConnected||currentNav.nextElementSibling!==host){
  currentNav?.remove();currentNav=make('nav','v18-annexure-nav');currentNav.setAttribute('aria-label','Jump to an annexure');host.before(currentNav);
 }
 const active=currentNav.querySelector('[aria-current="location"]')?.dataset.annexure;
 const label=make('span','v18-label','Annexures');const children=[label];
 ids.forEach(a=>{
  const card=host.querySelector('[data-shared-annexure="'+a+'"]');if(!card)return;
  const state=card.dataset.v18State||'PENDING',link=make('a','',a);link.href='#'+card.id;link.dataset.state=state;link.dataset.annexure=a;
  link.title='Annexure '+a+' — '+names[a]+' · '+(statuses[state]||state);
  link.setAttribute('aria-label',link.title);link.append(make('small','',statuses[state]||state));
  if(active===a)link.setAttribute('aria-current','location');
  link.onclick=e=>{e.preventDefault();currentNav.querySelectorAll('[aria-current]').forEach(x=>x.removeAttribute('aria-current'));link.setAttribute('aria-current','location');card.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});};
  children.push(link);
 });
 const end=document.getElementById('wfUnit');if(end&&end.textContent.trim()){const submit=make('a','','Review & submit ↓');submit.href='#wfUnit';submit.onclick=e=>{e.preventDefault();end.scrollIntoView({block:'start'});};children.push(submit);}
 const focused=currentNav.contains(document.activeElement)?document.activeElement?.dataset.annexure:null;
 currentNav.replaceChildren(...children);
 if(focused)currentNav.querySelector('[data-annexure="'+focused+'"]')?.focus({preventScroll:true});
}
function annotate(states){const host=document.getElementById('allAnnexures');if(!host)return;ids.forEach(a=>{const el=host.querySelector('[data-shared-annexure="'+a+'"]');if(el&&states[a])el.dataset.v18State=String(states[a]);});refreshAnnexures();}
function enhance(){
 syncTabHeight();const host=document.getElementById('allAnnexures');
 if(currentNav&&(!host||!host.querySelector('[data-shared-annexure]'))){currentNav.remove();currentNav=null;}
 const tab=document.querySelector('#app .entry-main-tabs, #app .tabs');
 tab?.querySelectorAll('.tab,.entry-main-tab').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
}
function boot(){
 const head=document.querySelector('body>header .top-inner,body>header .head');
 if(head&&!head.querySelector('.v18-header-tools')){
  const tools=make('div','v18-header-tools'),clock=make('span','v18-clock'),toggle=make('button','','Compact view');toggle.type='button';
  function updateClock(){clock.textContent=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date())+' IST';}
  let compact=false;try{compact=localStorage.getItem('adgb.reporting.density')==='compact';}catch(e){}
  function apply(){document.body.classList.toggle('v18-compact',compact);toggle.textContent=compact?'Comfortable view':'Compact view';toggle.setAttribute('aria-pressed',String(compact));}
  toggle.onclick=()=>{compact=!compact;apply();try{localStorage.setItem('adgb.reporting.density',compact?'compact':'comfortable');}catch(e){}};
  updateClock();setInterval(updateClock,30000);apply();tools.append(clock,toggle);head.append(tools);
 }
 const app=document.getElementById('app');if(app){new MutationObserver(records=>{if(!records.some(r=>r.type==='childList'||r.attributeName==='class'))return;if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;enhance();});}).observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});}
 enhance();
}
globalThis.ADGBReportingV18={annotate,refreshAnnexures};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
