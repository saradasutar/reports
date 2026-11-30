/* V18.1 — numeric matrix entry, no network or persistent data storage. */
(function(){
'use strict';
const selector='table.n-grid,table.annexure-P,table.annexure-Q';
const history=new WeakMap();
function parseBlock(raw){
 const text=String(raw).replace(/\r\n?/g,'\n').replace(/\n$/,'');
 const rows=text.split('\n').map(line=>line.split('\t'));
 if(rows.length>100||rows.some(r=>r.length>50)||rows.reduce((n,r)=>n+r.length,0)>1000)throw Error('Paste at most 1,000 cells at a time.');
 const width=rows[0]?.length||0;
 if(!width||rows.some(r=>r.length!==width))throw Error('Copy a rectangular range of cells from Excel.');
 return rows.map(r=>r.map(v=>{const x=v.trim();if(x==='')return '';if(!/^\d+$/.test(x)||!Number.isSafeInteger(Number(x)))throw Error('Only blank cells and non-negative whole numbers are accepted. Remove headings, commas and formulas.');return String(Number(x));}));
}
function planBlock(grid,r,c,values){
 const out=[];for(let i=0;i<values.length;i++)for(let j=0;j<values[i].length;j++){
  const target=grid[r+i]?.[c+j];
  if(!target||!target.editable)throw Error('The pasted range extends outside editable cells or includes a locked / calculated cell.');
  out.push({target,value:values[i][j]});
 }
 return out;
}
if(typeof module!=='undefined'&&module.exports){module.exports={parseBlock,planBlock};return;}
function inputIn(cell){return cell?.querySelector('input[type="number"],input[data-q-total]')||null;}
function editable(el){return !!el&&!el.disabled&&!el.readOnly&&el.type==='number'&&el.isConnected;}
function matrix(table){return Array.from(table.tBodies[0]?.rows||[],row=>Array.from(row.cells).filter(cell=>cell.tagName==='TD').map(cell=>{const el=inputIn(cell);return {el,editable:editable(el)};}));}
function locate(table,el){const grid=matrix(table);for(let r=0;r<grid.length;r++){const c=grid[r].findIndex(x=>x.el===el);if(c>=0)return {grid,r,c};}return null;}
function relevant(el){return el instanceof HTMLInputElement&&el.type==='number'&&el.closest('[data-shared-annexure],[data-annexure-card]')&&el.closest(selector);}
function paint(el){if(!el)return;el.classList.toggle('v181-empty',el.value==='');el.classList.toggle('v181-zero',el.value!==''&&Number(el.value)===0);el.classList.toggle('v181-filled',el.value!==''&&Number(el.value)!==0);}
function notify(table,msg,error=false){const bar=table.closest('.n-grid-scroll,.p-matrix-wrap,.q-matrix-wrap')?.previousElementSibling;const note=bar?.classList.contains('v181-tools')?bar.querySelector('[role="status"]'):null;if(note){note.textContent=msg;note.classList.toggle('v181-error',error);}else if(error)alert(msg);}
function emit(table,items){
 // Shared entry collects the entire matrix on each input; one event suffices.
 // Authenticated entry uses per-cell listeners, so dispatch each changed field.
 items.forEach(x=>paint(x.el));
 const shared=table.closest('[data-shared-annexure]');
 const targets=shared?items.slice(0,1):items;
 targets.forEach(x=>x.el.dispatchEvent(new Event('input',{bubbles:true})));
}
function apply(table,plan){
 const changes=plan.filter(x=>x.target.el.value!==x.value).map(x=>({el:x.target.el,before:x.target.el.value,after:x.value}));
 if(!changes.length){notify(table,'No values changed.');return;}
 const overwrite=changes.filter(x=>x.before!=='').length,clears=changes.filter(x=>x.after===''&&x.before!=='').length;
 if(overwrite&&!confirm('Paste '+changes.length+' changed cell(s)? '+overwrite+' existing value(s) will be replaced'+(clears?', including '+clears+' cleared cell(s)':'')+'. Changes auto-save.'))return;
 changes.forEach(x=>x.el.value=x.after);history.set(table,changes);emit(table,changes);notify(table,changes.length+' cells updated. Check figures and saving status.');
 const bar=table.closest('.n-grid-scroll,.p-matrix-wrap,.q-matrix-wrap')?.previousElementSibling;const undo=bar?.querySelector('[data-v181-undo]');if(undo)undo.disabled=false;
}
function undo(table,button){
 const changes=history.get(table);
 if(!changes?.length||changes.some(x=>!editable(x.el)||x.el.value!==x.after)){history.delete(table);button.disabled=true;notify(table,'Undo unavailable: cells changed, were reloaded or are locked.',true);return;}
 if(!confirm('Restore the values before the last paste? Restored values will be auto-saved where the existing form allows.'))return;
 changes.forEach(x=>x.el.value=x.before);history.delete(table);button.disabled=true;emit(table,changes);notify(table,'Last paste reversed on screen. Check saving status; use the existing Reset form if a fully blank return must be cleared.');
}
document.addEventListener('paste',e=>{
 const el=e.target,table=relevant(el);if(!table||!editable(el)||!e.clipboardData)return;
 const raw=e.clipboardData.getData('text/plain');if(!/[\t\r\n]/.test(raw))return;
 e.preventDefault();try{const pos=locate(table,el);if(!pos)throw Error('Select the first editable data cell.');apply(table,planBlock(pos.grid,pos.r,pos.c,parseBlock(raw)));}catch(err){notify(table,err.message,true);}
});
document.addEventListener('keydown',e=>{
 const el=e.target,table=relevant(el);if(!table||!editable(el)||e.isComposing||e.ctrlKey||e.metaKey||e.shiftKey)return;
 const delta=e.key==='Enter'||e.key==='ArrowDown'?[1,0]:e.key==='ArrowUp'?[-1,0]:e.altKey&&e.key==='ArrowLeft'?[0,-1]:e.altKey&&e.key==='ArrowRight'?[0,1]:null;
 if(!delta)return;e.preventDefault();const pos=locate(table,el);if(!pos)return;const next=pos.grid[pos.r+delta[0]]?.[pos.c+delta[1]];if(next?.editable){next.el.focus();next.el.select();}
});
document.addEventListener('input',e=>{if(relevant(e.target))paint(e.target);});
function enhance(){
 document.querySelectorAll(selector).forEach(table=>{
  if(!table.closest('[data-shared-annexure],[data-annexure-card]')||!table.querySelector('tbody input[type="number"]'))return;
  table.querySelectorAll('tbody input[type="number"]').forEach(el=>{paint(el);if(!el.getAttribute('aria-label')){const cell=el.closest('td'),row=cell?.closest('tr'),key=el.dataset.key||el.dataset.field||el.dataset.pField||el.dataset.qLocation||'';const label=row?.querySelector('th')?.textContent?.trim()||'Reporting row';el.setAttribute('aria-label',label+' — '+(key||'Column '+((cell?.cellIndex||0)+1)));}});
  const wrap=table.closest('.n-grid-scroll,.p-matrix-wrap,.q-matrix-wrap');if(!wrap)return;
  if(wrap.previousElementSibling?.classList.contains('v181-tools'))return;
  const bar=document.createElement('div');bar.className='v181-tools';
  const hint=document.createElement('span');hint.textContent='Excel paste: select first cell · Enter / ↑ ↓ move rows · Alt + ← → move columns · Blank ≠ 0';
  const button=document.createElement('button');button.type='button';button.className='btn secondary small';button.dataset.v181Undo='1';button.textContent='Undo last paste';button.disabled=true;button.onclick=()=>undo(table,button);
  const note=document.createElement('span');note.setAttribute('role','status');note.setAttribute('aria-live','polite');bar.append(hint,button,note);wrap.before(bar);
 });
}
let queued=false;function boot(){enhance();const app=document.getElementById('app');if(app)new MutationObserver(records=>{if(!records.some(r=>r.type==='childList'&&Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches?.(selector)||n.querySelector?.(selector)))))return;if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;enhance();});}}).observe(app,{childList:true,subtree:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();