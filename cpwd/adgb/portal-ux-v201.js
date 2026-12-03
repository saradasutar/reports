/* V20.1 — contextual navigation. No new APIs, storage of official data or permission changes. */
(function(){
'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const body=document.body;if(!body?.classList.contains('adgb-ux21'))return;
const home=body.classList.contains('ux21-home'),cpc=body.classList.contains('ux21-cpc'),catalog=body.classList.contains('ux21-catalog');
function isAvailable(el){return !!el&&!el.disabled&&!el.hidden&&!el.classList.contains('hidden')&&el.getAttribute('data-adgb-disabled')!=='true'&&el.getClientRects().length>0;}
const label=el=>(el.textContent||'').replace(/^[^\p{L}\p{N}]+/u,'').replace(/\s+/g,' ').trim();
const link=(name,href,group)=>({name,group,go:()=>location.assign(href)});
function actions(query=''){
 const list=[];
 const compact=home&&body.classList.contains('v22-home')&&matchMedia('(max-width:760px)').matches;
 if(home){
 for(const el of all('.adgb-side-nav [data-adgb-nav]')){
 const advanced=el.closest('#adgbAdvancedNav');
 const blocked=el.hidden||el.disabled||el.classList.contains('hidden')||el.getAttribute('data-adgb-disabled')==='true';
 if(blocked)continue;
 /* Respect existing role-gated controls even while More tools is collapsed. */
 if(advanced&&advanced.hidden){if(!$('#adgbMoreTools')||(!isAvailable($('#adgbMoreTools'))&&!body.classList.contains('ux21-wide')&&!compact))continue;}
 else if(!isAvailable(el)&&!body.classList.contains('ux21-wide')&&!compact)continue;
 list.push({name:label(el),group:advanced?'Portal tools':'Main dashboard',go:()=>{if(advanced?.hidden)$('#adgbMoreTools')?.click();el.click();}});
 }
 }
 if(compact){
  const raw=$('#rawDataTabButton'),appearance=$('[data-v22-settings]');
  if(raw&&!raw.hidden&&!raw.disabled&&!raw.classList.contains('hidden'))list.push({name:'Raw data',group:'Reporting workspace',go:()=>raw.click()});
  if(appearance)list.push({name:'Appearance & display density',group:'Preferences',go:()=>appearance.click()});
 }
 if(home&&body.classList.contains('v22-home')&&query.trim().length>=2){
  // Only search records already returned by the authorised regular-report loader.
  try{
   const nav=$('.adgb-side-nav [data-adgb-nav="matrix"]');
   if(state.connected&&nav&&!nav.hidden&&!nav.disabled&&nav.dataset.adgbDisabled!=='true'){
    const terms=query.toLocaleLowerCase().split(/\s+/).filter(Boolean),names=[...new Set(state.subjects.map(s=>String(s.name||'')).filter(Boolean))];
    for(const name of names.filter(n=>terms.every(t=>n.toLocaleLowerCase().includes(t))).slice(0,40)){
     list.push({name,group:'Current-cycle report',go:()=>{nav.click();const type=$('[data-adgb-kind="ALL"]');type?.click();const office=$('#officeFilter');if(office){office.value='';office.dispatchEvent(new Event('change',{bubbles:true}));}const q=$('#subjectSearch');if(q){q.value=name;q.dispatchEvent(new Event('input',{bubbles:true}));q.focus();}}});
    }
   }
  }catch{/* Other workspace navigation stays available. */}
 }
 if(cpc){
 for(const el of all('#tabs [data-tab]'))if(isAvailable(el))list.push({name:label(el),group:'Reporting workspace',go:()=>el.click()});
 if($('#projectsPanel')&&!$('#projectsPanel').classList.contains('hidden'))for(const el of all('[data-v198-tab]'))if(isAvailable(el)||(!el.hidden&&!el.disabled&&el.getAttribute('aria-pressed')==='false'&&el.closest('.v198-nav')?.getClientRects().length))list.push({name:label(el),group:'Project centre',go:()=>el.click()});
 }
 if(home||catalog||cpc)list.push(link('Main report dashboard','./index.html','Navigation'),link('8th CPC data collection','./8cpc.html','Navigation'),link('Project catalogue','./information-projects.html','Navigation'),link('Integrated project centre','./8cpc.html?view=projects','Navigation'),link('Reporting user guide','./reporting-guide-v20.html','Help'));
 return list.filter(x=>x.name);
}
let dialog,lastTrigger,items=[];
function render(){const query=dialog.querySelector('input').value.trim().toLocaleLowerCase(),host=dialog.querySelector('.ux21-results');items=actions(query).filter(x=>query.split(/\s+/).every(t=>(x.name+' '+x.group).toLocaleLowerCase().includes(t)));host.replaceChildren();for(const item of items){const b=document.createElement('button');b.type='button';const name=document.createElement('span'),g=document.createElement('small');name.textContent=item.name;g.textContent=item.group;b.append(name,g);b.addEventListener('click',()=>{dialog.close();item.go();});host.append(b);}if(!items.length){const p=document.createElement('p');p.textContent='No matching navigation items. Try a different word.';host.append(p);}dialog.querySelector('[data-ux21-count]').textContent=items.length+' navigation item'+(items.length===1?'':'s')+'.';}
function open(trigger){if(!dialog)return;lastTrigger=trigger||document.activeElement;dialog.querySelector('input').value='';render();if(!dialog.open)dialog.showModal();dialog.querySelector('input').focus();}
if(home||cpc||catalog){
 dialog=document.createElement('dialog');dialog.className='ux21-dialog';dialog.setAttribute('aria-labelledby','ux21-nav-title');dialog.innerHTML='<div class="ux21-dialog-head"><h2 id="ux21-nav-title">Quick navigation</h2><button type="button" data-ux21-close aria-label="Close quick navigation">Close</button></div><div class="ux21-dialog-body"><label for="ux21-nav-search">Find a section, workspace or current-cycle report</label><input id="ux21-nav-search" type="search" placeholder="Search: report name, project, pending, audit…"><p data-ux21-count role="status" aria-live="polite"></p><div class="ux21-results"></div><p>Press Enter to open the first match, or Tab to choose a result.</p></div>';body.append(dialog);
 dialog.querySelector('[data-ux21-close]').onclick=()=>dialog.close();dialog.querySelector('input').addEventListener('input',render);dialog.querySelector('input').addEventListener('keydown',e=>{if(e.key==='Enter'&&items.length){e.preventDefault();dialog.querySelector('.ux21-results button')?.click();}});
 dialog.addEventListener('close',()=>{if(lastTrigger?.isConnected&&isAvailable(lastTrigger))lastTrigger.focus();});
 for(const b of all('[data-ux21-launch]'))b.addEventListener('click',()=>open(b));
 // Handle Escape before the search field or other workspace shortcuts consume it.
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&dialog.open){e.preventDefault();e.stopImmediatePropagation();dialog.close();return;}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!e.altKey&&!e.shiftKey&&!dialog.open){e.preventDefault();open();}
 },true);
}
if(home){const b=$('[data-ux21-wide]');if(b)b.addEventListener('click',()=>{const wide=body.classList.toggle('ux21-wide');b.setAttribute('aria-pressed',String(wide));b.textContent=wide?'Show sidebar':'Hide sidebar';});}
if(cpc){
 const app=$('#app'),tabs=$('#tabs'),hero=app?.querySelector('.hero');
 if(app&&tabs&&hero){const eyebrow=hero.querySelector('.eyebrow'),heading=hero.querySelector('h2'),intro=hero.querySelector('p');const original=[eyebrow?.textContent,heading?.textContent,intro?.textContent];const sync=()=>{const project=tabs.querySelector('[data-tab="projects"]')?.classList.contains('active');app.classList.toggle('ux21-project-context',!!project);if(eyebrow)eyebrow.textContent=project?'Integrated reporting management':original[0];if(heading)heading.textContent=project?'ADG(B) Information Management Centre':original[1];if(intro)intro.textContent=project?'Project design · Data collection · Reporting operations · MIS · Audit & recovery':original[2];};new MutationObserver(sync).observe(tabs,{attributes:true,attributeFilter:['class'],subtree:true});sync();}
}
})();