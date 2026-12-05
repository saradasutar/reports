/* CPC two-stage submission UI; no polling, no external dependencies. */
(function(global){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ids=['L','N','O','P','Q','R'];
const date=v=>v?new Date(v).toLocaleString('en-IN'):'—';
const tag=s=>'<span style="display:inline-block;padding:3px 7px;border-radius:5px;font-weight:700;color:'+(['SUBMITTED','NIL'].includes(s)?'#076749':['CONFLICT','REOPENED'].includes(s)?'#a32626':s==='DRAFT'?'#9a5700':'#536779')+';background:'+(['SUBMITTED','NIL'].includes(s)?'#e6f5ed':['CONFLICT','REOPENED'].includes(s)?'#fdeaea':s==='DRAFT'?'#fff0d8':'#eef2f5')+'">'+esc(s==='NIL'?'Nil':s==='SUBMITTED'?'Submitted':s==='DRAFT'?'Draft':s==='REOPENED'?'Reopened':s==='CONFLICT'?'Conflict':'Pending')+'</span>';
const css='<style>.cpc-wf{border:1px solid #b7ccdf;border-radius:12px;background:#fff;padding:14px;margin:10px 0;color:#17365d}.cpc-wf h3{margin:0 0 6px}.cpc-wf p{margin:6px 0 10px;font-size:13px}.cpc-wf .wf-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.cpc-wf .wf-counts{display:flex;flex-wrap:wrap;gap:8px;margin:9px 0}.cpc-wf .wf-count{flex:1;min-width:100px;border:1px solid #d6e3ef;border-radius:8px;padding:8px;background:#f5f9fd}.cpc-wf .wf-count b{display:block;font-size:21px}.cpc-wf .wf-office{border-top:1px solid #d6e3ef;padding-top:10px;margin-top:12px}.cpc-wf .wf-table{overflow:auto}.cpc-wf table{border-collapse:collapse;width:100%;font-size:12px;white-space:nowrap}.cpc-wf th,.cpc-wf td{padding:7px;border-bottom:1px solid #dce7ef;text-align:left}.cpc-wf th{background:#eaf2f8}.cpc-wf .wf-nil{display:flex;gap:8px;flex-wrap:wrap}.cpc-wf .wf-nil label{display:flex;align-items:center;gap:5px;padding:6px 9px;border:1px solid #d5e3ee;border-radius:6px}.cpc-wf .wf-nil input{width:auto!important;min-width:0!important}.cpc-wf .wf-message{font-size:13px;color:#a32626;white-space:pre-wrap}.cpc-wf .btn{min-height:35px}.cpc-wf .wf-primary{background:#087c78;color:white;border:1px solid #087c78;padding:9px 13px;border-radius:7px;font-weight:750}.cpc-wf .wf-primary:disabled{opacity:.5;cursor:not-allowed}.cpc-wf .wf-search{max-width:220px}</style>';
function timeFor(u){const dates=(u.annexures||[]).map(a=>a.updatedAt||'').filter(Boolean);return dates.sort((a,b)=>new Date(b)-new Date(a))[0]||'';}

/* V18.2 — counts are derived from formal workflow records, never inferred from nonzero figures. */
function progressKind(u){
 const status=String(u?.status||'PENDING').toUpperCase(),forms=Array.isArray(u?.annexures)?u.annexures:[];
 if(status==='SUBMITTED')return 'SUBMITTED';
 if(['CONFLICT','REOPENED','RETURNED'].includes(status)||forms.some(a=>['CONFLICT','REOPENED','RETURNED'].includes(a.status)))return 'REVISION';
 if(status==='DRAFT'||forms.some(a=>['DRAFT','LIVE','SAVED','NIL','SUBMITTED','VERIFIED'].includes(a.status)))return 'DRAFT';
 return 'PENDING';
}
function missingAnnexures(u){return ids.filter(id=>{const a=(u?.annexures||[]).find(f=>f.id===id);return !a||['PENDING','NOT STARTED','NOT SAVED','EMPTY','CONFLICT','REOPENED','RETURNED'].includes(String(a.status||'PENDING').toUpperCase());});}
function progressSummary(parents){
 const units=parents.flatMap(p=>p.units||[]),counts={SUBMITTED:0,REVISION:0,DRAFT:0,PENDING:0};units.forEach(u=>counts[progressKind(u)]++);
 return {total:units.length,...counts,mainTotal:parents.length,mainSubmitted:parents.filter(p=>p.status==='SUBMITTED').length,mainAwaiting:parents.filter(p=>p.status!=='SUBMITTED'&&parentReady(p)).length,mainConflicts:parents.filter(p=>p.orphans?.length||p.status==='CONFLICT').length,percent:units.length?Math.round(100*counts.SUBMITTED/units.length):0};
}
function progressRowAttrs(p,u){return 'data-wf-unit data-name="'+esc(p.name+' '+u.name)+'" data-kind="'+progressKind(u)+'" data-status="'+esc(u.status)+'" data-missing="'+missingAnnexures(u).join(' ')+'"';}
function progressOverview(parents,generatedAt){
 const m=progressSummary(parents);
 return '<div class="v182-overview"><div class="v182-completion"><div><strong>'+m.SUBMITTED+' / '+m.total+' units formally submitted</strong><b>'+m.percent+'%</b></div><progress class="v18-bar" aria-label="Formal unit submission completion" max="'+Math.max(1,m.total)+'" value="'+m.SUBMITTED+'"></progress><small>'+m.mainSubmitted+' / '+m.mainTotal+' main offices submitted to ADG(B)'+(m.mainAwaiting?' · '+m.mainAwaiting+' ready for final review':'')+(m.mainConflicts?' · '+m.mainConflicts+' with directory / status conflicts':'')+'</small></div><div class="wf-counts v182-counts">'+[['All units',m.total,'ALL'],['Submitted',m.SUBMITTED,'SUBMITTED'],['Draft / in progress',m.DRAFT,'DRAFT'],['Not started / pending',m.PENDING,'PENDING'],['Revision / conflict',m.REVISION,'REVISION']].map(([l,v,k])=>'<button type="button" class="wf-count v182-metric" data-progress-filter="'+k+'" aria-pressed="'+(k==='ALL')+'"><b>'+esc(v)+'</b>'+esc(l)+'</button>').join('')+'</div><p class="v182-meta">Status as of '+esc(date(generatedAt))+' · Scope totals are unchanged by search filters. Saved drafts are not certified complete.</p></div>';
}
function progressFilters(){return '<div class="wf-tools v182-filters"><label>Search office<input class="wf-search" type="search" placeholder="Office or reporting unit" aria-label="Search office"></label><label>Return status<select class="v182-status"><option value="ALL">All units</option><option value="NOT_SUBMITTED">All not submitted</option><option value="SUBMITTED">Submitted</option><option value="DRAFT">Draft / in progress</option><option value="PENDING">Not started / pending</option><option value="REVISION">Revision / conflict</option></select></label><label>Annexure needs attention<select class="v182-annexure"><option value="">All annexures</option>'+ids.map(a=>'<option value="'+a+'">Annexure '+a+'</option>').join('')+'</select></label><button type="button" class="btn secondary v182-clear">Clear filters</button></div><p class="v182-results" role="status" aria-live="polite"></p>';}
function bindProgressFilters(root){
 const search=root.querySelector('.wf-search'),status=root.querySelector('.v182-status'),annexure=root.querySelector('.v182-annexure'),results=root.querySelector('.v182-results');if(!search||!status||!annexure||!results)return;
 const filter=()=>{const q=search.value.trim().toLowerCase(),k=status.value,a=annexure.value;let shown=0;const rows=[...root.querySelectorAll('[data-wf-unit]')];
 rows.forEach(row=>{const kind=row.dataset.kind;row.hidden=!(row.dataset.name.toLowerCase().includes(q)&&(k==='ALL'||(k==='NOT_SUBMITTED'?kind!=='SUBMITTED':kind===k))&&(!a||row.dataset.missing.split(' ').includes(a)));if(!row.hidden)shown++;});
 root.querySelectorAll('[data-wf-office]').forEach(sec=>{sec.hidden=![...sec.querySelectorAll('[data-wf-unit]')].some(r=>!r.hidden)&&!!(q||k!=='ALL'||a);});
 root.querySelectorAll('[data-progress-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.progressFilter===k)));
 results.textContent='Showing '+shown+' of '+rows.length+' reporting units'+(!shown?' — no matching returns.':'')+(a?' · Annexure '+a+' missing, pending or requiring revision.':'');
 };
 search.oninput=filter;status.onchange=filter;annexure.onchange=filter;root.querySelector('.v182-clear').onclick=()=>{search.value='';status.value='ALL';annexure.value='';filter();};
 root.querySelectorAll('[data-progress-filter]').forEach(b=>b.onclick=()=>{status.value=b.dataset.progressFilter;filter();});filter();
}

function progress(root,data,cfg){
 if(!root)return;root.classList.add('cpc-wf');if(!data?.enabled){root.innerHTML=css+'<h3>Two-stage submission</h3><p>Awaiting administrator activation. Saved returns remain in the existing working mode.</p>';return;}
 const parents=data.offices||[];
 const canAct=!!cfg.mutate;
 root.innerHTML=css+'<h3>Office Progress &amp; Submission Register</h3><p>Draft figures do not enter official compilation. Only formally submitted units are included at main-office level; only formally submitted main offices are included in the ADG(B) final return.</p>'+progressOverview(parents,data.generatedAt)+'<div class="wf-tools"><button class="btn secondary" data-wf="refresh">↻ Refresh</button><button class="btn secondary" data-wf="pending">Copy all unsubmitted units</button><button class="btn secondary" data-wf="print">Print progress</button></div>'+progressFilters()+'<div class="wf-message" role="status" aria-live="polite"></div>'+parents.map((p,pi)=>'<section class="wf-office" data-wf-office><div class="wf-tools"><h3>'+esc(p.name)+'</h3>'+tag(p.status)+'<strong>'+p.submitted+'/'+p.total+' units submitted</strong>'+(p.submittedAt?'<small>Submitted '+esc(date(p.submittedAt))+'</small>':'')+'</div><progress class="v18-bar" aria-label="'+esc(p.name)+' submission progress" max="'+Math.max(1,p.total)+'" value="'+p.submitted+'"></progress>'+(p.reason?'<p>Reopening reason: '+esc(p.reason)+'</p>':'')+(p.orphans?.length?'<p style="color:#a32626"><strong>Directory reconciliation required:</strong> '+esc(p.orphans.map(x=>x.unit+' / '+x.annexure).join(', '))+'</p>':'')+'<div class="wf-table"><table><thead><tr><th>Reporting unit</th>'+ids.map(a=>'<th>'+a+'</th>').join('')+'<th>Return status</th><th>Last saved</th><th>Submitted</th><th>Recorded by</th>'+ (canAct?'<th>Action</th>':'')+'</tr></thead><tbody>'+p.units.map((u,ui)=>'<tr '+progressRowAttrs(p,u)+'><td><b>'+esc(u.name)+'</b>'+(u.reason?'<div title="'+esc(u.reason)+'">Revision requested</div>':'')+'</td>'+ids.map(a=>{const x=(u.annexures||[]).find(f=>f.id===a);return '<td title="'+esc((x?.rowCount||0)+' source records; version '+(x?.version||0))+'">'+(cfg.openUnit&&(!cfg.canOpenUnit||cfg.canOpenUnit(p,u))?'<button type="button" class="v18-cell-link" data-wf="openUnit" data-p="'+pi+'" data-u="'+ui+'" data-a="'+a+'" aria-label="'+esc('Open '+p.name+' '+u.name+' Annexure '+a)+'">'+tag(x?.status||'PENDING')+'</button>':tag(x?.status||'PENDING'))+'</td>';}).join('')+'<td>'+tag(u.status)+'</td><td>'+esc(date(timeFor(u)))+'</td><td>'+esc(date(u.submittedAt))+'</td><td>'+esc(u.submittedBy||'—')+'</td>'+(canAct?'<td>'+(u.locked&&!p.locked&&cfg.canReopenUnit?'<button class="btn secondary" data-wf="reopenUnit" data-p="'+pi+'" data-u="'+ui+'">Reopen</button>':'—')+'</td>':'')+'</tr>').join('')+'</tbody></table></div><div class="wf-tools">'+(cfg.viewOfficial?'<button class="btn secondary" data-wf="viewOfficial" data-p="'+pi+'">View official compilation</button>':'')+(cfg.viewLive?'<button class="btn secondary" data-wf="viewLive" data-p="'+pi+'">View live drafts</button>':'')+(canAct&&cfg.canSubmitParent&&!cfg.submitAfterCompilation?'<button class="wf-primary" data-wf="submitParent" data-p="'+pi+'" '+(p.total>0&&p.submitted===p.total&&!p.locked&&!p.orphans?.length?'':'disabled')+'>Submit consolidated return to ADG(B)</button>':'')+(canAct&&cfg.canReopenParent&&p.locked?'<button class="btn secondary" data-wf="reopenParent" data-p="'+pi+'">Reopen main office</button>':'')+'</div></section>').join('');
 if(data.history?.length){const history=document.createElement('details');history.className='wf-office';history.innerHTML='<summary><b>Submission and reopening history (latest 100 events)</b></summary><div class="wf-table"><table><thead><tr><th>Date</th><th>Main office</th><th>Unit</th><th>Action</th><th>Actor</th><th>Reason</th></tr></thead><tbody>'+data.history.map(e=>'<tr><td>'+esc(date(e.at))+'</td><td>'+esc(parents.find(p=>p.id===e.parentOfficeId)?.name||e.parentOfficeId)+'</td><td>'+esc(e.subOffice||'Main office')+'</td><td>'+esc(e.action)+'</td><td>'+esc(e.actor)+'</td><td>'+esc(e.reason||'—')+'</td></tr>').join('')+'</tbody></table></div>';root.append(history);}
 const msg=root.querySelector('.wf-message');bindProgressFilters(root);
 root.querySelectorAll('button[data-wf]').forEach(b=>b.onclick=async()=>{
  const op=b.dataset.wf,p=parents[Number(b.dataset.p)],u=p?.units?.[Number(b.dataset.u)];
  if(op==='pending'){const pending=parents.flatMap(p=>p.units.filter(u=>u.status!=='SUBMITTED').map(u=>p.name+' — '+u.name+' ('+u.status+')')).join('\n');try{await navigator.clipboard.writeText(pending||'All reporting units submitted.');msg.textContent='Pending list copied.';}catch(e){msg.textContent=pending||'All reporting units submitted.';}return;}
  if(op==='print'){const printable=root.cloneNode(true);printable.querySelectorAll('.v18-cell-link,.v182-metric').forEach(b=>{const span=document.createElement('span');span.innerHTML=b.innerHTML;b.replaceWith(span);});printable.querySelectorAll('.v182-filters,.v182-results,.v182-clear').forEach(e=>e.remove());printable.querySelectorAll('[data-wf-unit],[data-wf-office]').forEach(e=>e.hidden=false);const w=window.open('','_blank');if(!w){msg.textContent='Allow pop-ups to print progress.';return;}w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>8th CPC submission progress</title><style>@page{size:A4 landscape;margin:9mm}body{font:12px Arial;color:#17365d}button,input,.wf-tools,.wf-message{display:none}table{width:100%;border-collapse:collapse}td,th{padding:5px;border:1px solid #9aaaba;text-align:left}section{break-inside:avoid}</style></head><body><h2>8th CPC — Office submission progress</h2><p>Generated '+esc(date(data.generatedAt))+'</p>'+printable.innerHTML+'</body></html>');w.document.close();return;}
  if(op==='viewOfficial'||op==='viewLive'){cfg[op](p);return;}
  if(op==='openUnit'){try{await cfg.openUnit(p,u,b.dataset.a);}catch(e){msg.textContent=e.message;}return;}
  b.disabled=true;msg.textContent='';
  try{if(op==='refresh'){await cfg.refresh();return;}if(op==='submitParent'){if(!confirm('Confirm all six annexures have been reviewed and the main-office consolidated return is ready for formal submission to ADG(B). This locks all reporting units.'))return;await cfg.mutate(op,{parentOfficeId:p.id,confirmed:true,unitEvents:Object.fromEntries(p.units.map(u=>[u.name,u.eventId]))});}else{const reason=prompt('Reason for reopening this return:');if(!reason?.trim())return;await cfg.mutate(op,{parentOfficeId:p.id,subOffice:u?.name||'',reason:reason.trim()});}}catch(e){msg.textContent=e.message;}finally{b.disabled=false;}
 });
}
function unit(root,info,cfg){
 if(!root)return;root.className='cpc-wf';if(!info){root.innerHTML='';root.className='';return;}
 const locked=!!info.locked;root.innerHTML=css+'<h3>Formal submission — '+esc(info.name)+'</h3><p>'+ (locked?'Return locked: '+esc(info.status)+'. Contact the authorised main office for reopening.':'Save all entries, declare any wholly empty annexure as Nil, and submit the complete six-annexure return. P and Q must be fully completed (including zero cells) unless the whole annexure is Nil.')+'</p>'+(info.reason?'<p>Reopening reason: '+esc(info.reason)+'</p>':'')+'<div class="wf-nil">'+ids.map(a=>'<label><input type="checkbox" data-wf-nil="'+a+'" '+(info.annexures.find(x=>x.id===a)?.status==='NIL'?'checked ':'')+(locked?'disabled':'')+'> Annexure '+a+' Nil</label>').join('')+'</div><div class="wf-tools"><button class="wf-primary" data-wf-unit-submit '+(locked?'disabled':'')+'>Submit all six annexures to Main Office</button><span class="wf-message" role="status"></span></div>';
 const b=root.querySelector('[data-wf-unit-submit]');let unitInFlight=false,unitComplete=false;b.onclick=async()=>{if(b.disabled||unitInFlight||unitComplete)return;const msg=root.querySelector('.wf-message');msg.textContent='';if(!confirm('Confirm you have reviewed all six annexures, including Nil declarations. Submitted figures will be locked and included in the main-office official compilation.'))return;unitInFlight=true;b.disabled=true;msg.textContent='Submitting final return. Do not close or reload this page…';try{const nil=[...root.querySelectorAll('[data-wf-nil]:checked')].map(x=>x.dataset.wfNil);await cfg.submit(nil);unitComplete=true;msg.textContent='Final return submitted to Main Office.';}catch(e){msg.textContent=(e.message||'Submission could not be confirmed.')+' Verify the current submission status before retrying.';}finally{unitInFlight=false;if(b.isConnected)b.disabled=locked||unitComplete;}};
}
function waiting(root,message,kind='unit',retry){
 if(!root)return;root.classList.add('cpc-wf');
 root.innerHTML=css+'<h3>Formal submission</h3><p role="status">'+esc(message)+'</p><div class="wf-tools"><button type="button" class="wf-primary" disabled>'+ (kind==='parent'?'Submit consolidated return to ADG(B)':'Submit all six annexures to Main Office')+'</button>'+(retry?'<button type="button" class="btn secondary" data-wf-retry>↻ Reload submission status</button>':'')+'</div>';
 if(retry)root.querySelector('[data-wf-retry]').onclick=retry;
}
function parentSnapshot(p){
 return JSON.stringify([p?.id,p?.status,!!p?.locked,p?.total,p?.submitted,(p?.orphans||[]).length,(p?.units||[]).map(u=>[u.name,u.status,u.eventId||'']).sort((a,b)=>a[0].localeCompare(b[0]))]);
}
function parentReady(p){return !!p&&p.total>0&&p.submitted===p.total&&!p.locked&&!p.orphans?.length&&p.units?.length===p.total&&p.units.every(u=>u.status==='SUBMITTED'&&u.eventId);}
function parent(root,p,cfg){
 if(!root)return;root.classList.add('cpc-wf');
 const ready=parentReady(p)&&cfg.reviewed===true;
 const message=p?.locked?'Main-office return already submitted / locked.':!p?'Reload the official compilation to retrieve submission status.':p.orphans?.length?'Resolve the office-directory conflicts before submission.':p.submitted!==p.total?'Awaiting '+(p.total-p.submitted)+' reporting unit(s).':!ready?'Refresh and review the complete official compilation before submission.':'All reporting units submitted. Review the consolidated figures above before submitting to ADG(B).';
 root.innerHTML=css+'<h3>Final main-office submission</h3><p>'+esc(message)+'</p><div class="wf-tools"><button type="button" class="wf-primary" data-wf-parent-submit '+(ready?'':'disabled')+'>Submit consolidated return to ADG(B)</button><span class="wf-message" role="status"></span></div>';
 if(!ready)return;
 const b=root.querySelector('[data-wf-parent-submit]'),msg=root.querySelector('.wf-message');
 let parentInFlight=false,parentComplete=false;b.onclick=async()=>{if(b.disabled||parentInFlight||parentComplete)return;if(!confirm('Confirm that all six consolidated annexures above have been reviewed and are ready for submission to ADG(B).'))return;parentInFlight=true;b.disabled=true;msg.textContent='Submitting final consolidated return. Do not close or reload this page…';try{await cfg.submit({parentOfficeId:p.id,confirmed:true,unitEvents:Object.fromEntries(p.units.map(u=>[u.name,u.eventId]))});parentComplete=true;msg.textContent='Submitted to ADG(B).';}catch(e){msg.textContent=(e.message||'Submission could not be confirmed.')+' Refresh and verify the submission status before retrying.';}finally{parentInFlight=false;}};
}
// The existing backend retains only one-way token hashes. Never manufacture a URL.
const validLinkToken=t=>/^[a-f0-9]{50,80}$/i.test(String(t||''));
function extractLinkToken(value){
 try{const url=new URL(String(value||'').trim());if(url.protocol!=='https:'||url.hostname!=='saradasutar.github.io')return '';if(['/reports/c/','/reports/c','/reports/c/index.html'].includes(url.pathname)){const compact=url.hash.slice(1);if(!/^[A-Za-z0-9_-]{43}$/.test(compact))return '';const bytes=atob(compact.replace(/-/g,'+').replace(/_/g,'/')+'=');const token=Array.from(bytes,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');return bytes.length===32&&linkUrl(token).endsWith('#'+compact)?token:'';}if(!url.pathname.endsWith('/8cpc-shared.html'))return '';const token=url.searchParams.get('t');return validLinkToken(token)?token:'';}catch(e){return '';}
}
function readLinkToken(id){try{const t=localStorage.getItem('adgb8cpcLink_'+id);return validLinkToken(t)?t:'';}catch(e){return '';}}
function rememberLinkToken(id,token){if(!id||!validLinkToken(token))throw Error('Invalid link token.');try{localStorage.setItem('adgb8cpcLink_'+id,token);}catch(e){throw Error('This browser blocked local storage. Keep a secure copy of the original link.');}}
function forgetLinkToken(id){try{localStorage.removeItem('adgb8cpcLink_'+id);}catch(e){}}
function linkUrl(token){if(!validLinkToken(token))throw Error('The original link token is not available.');if(/^[a-f0-9]{64}$/.test(token)){const bytes=token.match(/../g).map(x=>String.fromCharCode(parseInt(x,16))).join('');return 'https://saradasutar.github.io/reports/c/#'+btoa(bytes).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}return 'https://saradasutar.github.io/reports/cpwd/adgb/8cpc-shared.html?t='+encodeURIComponent(token);}
function linkMatches(row,reply){const expected=new Date(row?.expiresAt).getTime(),actual=new Date(reply?.linkExpiresAt).getTime();return row?.status==='ACTIVE'&&reply?.ok===true&&row.parentOfficeId===reply.parentOffice?.id&&row.type===reply.kind&&Number.isFinite(expected)&&expected>Date.now()&&expected===actual;}
async function restoreLinkToken(row,verify){
 if(row?.status!=='ACTIVE')throw Error('Only an active link can be restored.');
 const value=prompt('Paste the original previously issued shared link. This does not generate or revoke any link.');if(value===null)return false;
 const token=extractLinkToken(value);if(!token)throw Error('Paste the complete original ADG(B) shared link.');
 const reply=await verify(token);
 if(!linkMatches(row,reply))throw Error('This URL does not match the active office, link type and expiry in the register. No change was made.');
 rememberLinkToken(row.linkId,token);return true;
}

/* V18.3 — source explorer works on the already loaded, authorised compilation snapshot. */
function compilationSources(directory,workspaces,annexures){
 const valid=new Set(annexures),map=new Map();
 const add=(parentId,parentName,unit)=>{
  if(!parentId||!unit)return null;const key=JSON.stringify([String(parentId),String(unit)]);
  if(!map.has(key))map.set(key,{parentId:String(parentId),parentName:String(parentName||parentId),unit:String(unit),rows:{}});
  return map.get(key);
 };
 for(const p of directory||[])for(const u of p.subOffices||[])add(p.id,p.name,typeof u==='string'?u:u.name);
 for(const w of workspaces||[]){if(!valid.has(w.annexure))continue;const key=JSON.stringify([String(w.parentOfficeId||''),String(w.subOffice||'')]);const source=map.get(key);if(!source)continue;
  (source.rows[w.annexure]??=[]).push(...(Array.isArray(w.rows)?w.rows:[]));
 }
 return [...map.values()];
}
function renderCompilationExplorer(host,cfg){
 if(!host)return;const annexures=cfg.annexures||ids,sources=compilationSources(cfg.directory,cfg.workspaces,annexures);
 host.innerHTML='<section class="v183-explorer"><h3>Source office explorer</h3><p class="v183-muted">Review the records included in this loaded compilation. Editing opens the current source return; calculated totals are never edited here.</p><div class="v183-tools"><label>Search office<input type="search" data-v183-search placeholder="Main office or reporting unit"></label><label>Annexure<select data-v183-annexure>'+annexures.map(a=>'<option value="'+esc(a)+'">Annexure '+esc(a)+'</option>').join('')+'</select></label><label>Included records<select data-v183-filter><option value="ALL">All reporting units</option><option value="HAS">With source records</option><option value="NONE">No source records included</option></select></label></div><p data-v183-result role="status" aria-live="polite" class="v183-muted"></p><div class="table-wrap v183-table"><table><thead><tr><th>Main office</th><th>Reporting unit</th><th>Records included</th><th>Action</th></tr></thead><tbody data-v183-body></tbody></table></div><div data-v183-preview></div></section>';
 const find=sel=>host.querySelector(sel),a= find('[data-v183-annexure]'),search=find('[data-v183-search]'),filter=find('[data-v183-filter]'),body=find('[data-v183-body]'),preview=find('[data-v183-preview]'),result=find('[data-v183-result]');
 if(annexures.includes(cfg.initialAnnexure))a.value=cfg.initialAnnexure;
 const render=()=>{const id=a.value,q=search.value.trim().toLowerCase(),mode=filter.value;preview.innerHTML='';
  const shown=sources.map((x,i)=>({x,i,count:(x.rows[id]||[]).length})).filter(({x,count})=>(x.parentName+' '+x.unit).toLowerCase().includes(q)&&(mode==='ALL'||(mode==='HAS'?count>0:count===0)));
  result.textContent='Showing '+shown.length+' of '+sources.length+' reporting units · Annexure '+id+' · Counts refer only to this compilation snapshot.';
  body.innerHTML=shown.map(({x,i,count})=>'<tr><td>'+esc(x.parentName)+'</td><td><strong>'+esc(x.unit)+'</strong></td><td>'+count+'</td><td><div class="v183-actions"><button type="button" class="btn secondary small" data-v183-view="'+i+'">View source</button>'+(cfg.openUnit&&(!cfg.canOpen||cfg.canOpen(x))?'<button type="button" class="btn secondary small" data-v183-open="'+i+'">Open / Edit return</button>':'')+(cfg.openParent?'<button type="button" class="btn secondary small" data-v183-parent="'+i+'">Main-office report</button>':'')+'</div></td></tr>').join('');
  if(!shown.length)body.innerHTML='<tr><td colspan="4">No matching reporting units.</td></tr>';
 };
 const onClick=async e=>{const b=e.target.closest('button[data-v183-view],button[data-v183-open],button[data-v183-parent]');if(!b||!host.contains(b))return;
  const idx=b.dataset.v183View??b.dataset.v183Open??b.dataset.v183Parent,x=sources[Number(idx)],id=a.value;if(!x)return;
  if(b.dataset.v183View!==undefined){const rows=x.rows[id]||[];preview.innerHTML='<div class="v183-preview"><h4>'+esc(x.parentName)+' — '+esc(x.unit)+' · Annexure '+esc(id)+'</h4><p class="v183-muted">Read-only snapshot · '+rows.length+' source records included. Zero included records does not prove a Nil return.</p>'+(rows.length?cfg.renderTable(id,rows):'<p>No source records included for this office and annexure in the selected compilation.</p>')+'<button type="button" class="btn secondary small" data-v183-close>Close preview</button></div>';preview.querySelector('[data-v183-close]').onclick=()=>{preview.innerHTML='';};preview.scrollIntoView({block:'nearest'});return;}
  b.disabled=true;try{if(b.dataset.v183Open!==undefined)await cfg.openUnit(x,id);else await cfg.openParent(x,id);}catch(err){result.textContent=err.message||'Could not open the selected return.';}finally{if(b.isConnected)b.disabled=false;}
 };
 body.onclick=onClick;search.oninput=render;a.onchange=render;filter.onchange=render;render();
}
function compilationShortcuts(host,sections){
 if(!host||!sections.length)return;const nav=document.createElement('nav');nav.className='v183-shortcuts';nav.setAttribute('aria-label','Compiled annexure navigation');
 for(const [id,section] of sections){const b=document.createElement('button');b.type='button';b.className='btn secondary small';b.textContent='Annexure '+id;b.onclick=()=>{section.open=true;section.scrollIntoView({block:'start'});};nav.append(b);}
 const all=document.createElement('button');all.type='button';all.className='btn secondary small';all.textContent='Collapse all';all.onclick=()=>{const open=all.textContent==='Expand all';sections.forEach(([,s])=>s.open=open);all.textContent=open?'Collapse all':'Expand all';};nav.append(all);host.prepend(nav);
}


/* V18.4 — exact source identity and read-only data-quality checks. */
function sourceKey(row){return JSON.stringify([String(row.parentOfficeId||''),String(row.subOffice||'')]);}
function sourceOptions(records){const map=new Map();for(const r of records||[]){if(!r.parentOfficeId||!r.subOffice)continue;const key=sourceKey(r);if(!map.has(key))map.set(key,{key,label:String(r.parentOffice||r.parentOfficeId)+' — '+String(r.subOffice),parentId:String(r.parentOfficeId),unit:String(r.subOffice)});}return [...map.values()].sort((a,b)=>a.label.localeCompare(b.label,'en-IN'));}
function filterSource(records,key){return key==='ALL'?(records||[]):(records||[]).filter(r=>sourceKey(r)===key);}
function signature(office){return '<div class="signature-block"><div class="signature-line"></div><strong>Signature</strong><div>Designation: <span class="designation-blank"></span></div><div>Office: '+esc(office||'')+'</div></div>';}
function qualityIssues(results){
 const issues=[];
 for(const r of results||[]){const a=r.annexure,fields=(r.fields||[]).filter(f=>!['reportingOfficer','contactEmail','remarks'].includes(f.key)&&(a!=='P'||['payLevel','city5_position','city5_hra'].includes(f.key))),seen=new Set();
 (r.records||[]).forEach((row,i)=>{
  const add=(field,message)=>issues.push({annexure:a,parentId:String(row.parentOfficeId||''),parent:String(row.parentOffice||row.parentOfficeId||''),unit:String(row.subOffice||''),row:i+1,field,message});
  for(const f of fields){const v=row[f.key],blank=v==null||String(v).trim()==='';
   if(blank&&f.required)add(f.label||f.key,'Required field blank');
   else if(!blank&&f.type==='number'&&(!Number.isFinite(Number(v))||Number(v)<0))add(f.label||f.key,'Invalid or negative number');
  }
  if(a==='P'){const x=row.city5_position,y=row.city5_hra;if(x!=null&&y!=null&&String(x).trim()!==''&&String(y).trim()!==''&&Number.isFinite(Number(x))&&Number.isFinite(Number(y))&&Number(y)>Number(x))add('Bengaluru HRA (12)','HRA count exceeds persons in position (11); review source.');}
  if(['N','O','P','Q','R'].includes(a)&&String(row.payLevel||'').trim()&&row.parentOfficeId&&row.subOffice){const key=JSON.stringify([row.parentOfficeId,row.subOffice,row.payLevel,a==='Q'?row.location:'']);if(seen.has(key))add('Pay level / location','Repeated reporting key; check for duplicate records.');seen.add(key);}
 });
 }
 return issues;
}
function renderQuality(host,results,openUnit){
 if(!host)return;const issues=qualityIssues(results);host.innerHTML='<details class="v184-quality"><summary><strong>Data quality review</strong> · '+issues.length+' potential issue(s)</summary><p>Checks apply only to loaded source records, not missing returns or Nil declarations. Warnings require review; they do not change data or block submission.</p>'+(issues.length?'<div class="table-wrap"><table><thead><tr><th>Annexure</th><th>Office</th><th>Source row</th><th>Field</th><th>Review finding</th>'+(openUnit?'<th>Action</th>':'')+'</tr></thead><tbody>'+issues.slice(0,500).map((x,i)=>'<tr><td>'+esc(x.annexure)+'</td><td>'+esc(x.parent+' — '+x.unit)+'</td><td>'+x.row+'</td><td>'+esc(x.field)+'</td><td>'+esc(x.message)+'</td>'+(openUnit?'<td><button type="button" class="btn secondary small" data-quality-open="'+i+'">Review source</button></td>':'')+'</tr>').join('')+'</tbody></table></div>'+(issues.length>500?'<p>Showing first 500 findings. Narrow the compilation scope for review.</p>':''):'<p>No issues detected by these limited checks. This is not certification of accuracy.</p>')+'<p data-quality-message role="status"></p></details>';
 host.querySelectorAll('[data-quality-open]').forEach(b=>b.onclick=async()=>{const x=issues[Number(b.dataset.qualityOpen)];try{await openUnit(x);}catch(e){host.querySelector('[data-quality-message]').textContent=e.message;}});
}

global.CPCWorkflowUI={sourceKey,sourceOptions,filterSource,signature,qualityIssues,renderQuality,compilationSources,renderCompilationExplorer,compilationShortcuts,progress,progressKind,missingAnnexures,progressSummary,progressOverview,progressFilters,progressRowAttrs,bindProgressFilters,unit,waiting,parent,parentSnapshot,parentReady,extractLinkToken,readLinkToken,rememberLinkToken,forgetLinkToken,linkUrl,linkMatches,restoreLinkToken};
})(window);
