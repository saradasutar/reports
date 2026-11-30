
(function(global){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function groups(fields){const map=new Map();for(const f of fields||[]){const name=String(f.group||'General information').trim()||'General information';if(!map.has(name))map.set(name,[]);map.get(name).push(f);}return [...map.entries()];}
function render(fields,attribute,prefix,preview=false){
 if(!['data-key','data-dyn'].includes(attribute))throw Error('Invalid field attribute');
 return groups(fields).map(([name,fs])=>'<section class="v192-group"><h4>'+esc(name)+'</h4><div class="v192-fields">'+fs.map((f,i)=>{const id=prefix+'-'+f.key,attr=' id="'+esc(id)+'" '+attribute+'="'+esc(f.key)+'"'+(preview?' disabled':'')+(f.help?' aria-describedby="'+esc(id+'-help')+'"':'');let input=f.type==='select'?'<select'+attr+'><option value="">Select…</option>'+(f.options||[]).map(o=>'<option value="'+esc(o)+'">'+esc(o)+'</option>').join('')+'</select>':f.type==='textarea'?'<textarea'+attr+' rows="3"></textarea>':'<input'+attr+' type="'+(f.type==='number'?'number':f.type==='date'?'date':'text')+'" '+(f.type==='number'?'min="0" step="any"':'')+'>';return '<div class="v192-field"><label for="'+esc(id)+'">'+esc(f.label)+(f.required?' *':'')+'</label>'+input+(f.help?'<small id="'+esc(id+'-help')+'">'+esc(f.help)+'</small>':'')+'</div>';}).join('')+'</div></section>').join('');
}
const field=(key,label,type,group,required=true,options=[],help='')=>({key,label,type,group,required,options,help});
const templates=[
 {id:'establishment',title:'Staff strength and vacancies',fields:[field('cadre','Cadre / designation','text','Post details'),field('pay_level','Pay level','text','Post details'),field('sanctioned','Sanctioned posts','number','Strength'),field('in_position','Persons in position','number','Strength'),field('vacant','Vacancies','number','Strength'),field('as_on','Position as on','date','Reporting period'),field('remarks','Remarks','textarea','Reporting period',false)]},
 {id:'works',title:'Works progress report',fields:[field('work_name','Name of work','text','Work details'),field('work_id','Work reference','text','Work details',false),field('estimated_cost','Estimated cost (₹)','number','Financial progress'),field('expenditure','Expenditure to date (₹)','number','Financial progress'),field('physical_progress','Physical progress (%)','number','Physical progress',true,[],'Enter a percentage from 0 to 100.'),field('target_date','Target completion date','date','Physical progress',false),field('stage','Current stage','select','Physical progress',true,['Not started','In progress','Completed','On hold']),field('remarks','Remarks','textarea','Physical progress',false)]},
 {id:'budget',title:'Budget and expenditure return',fields:[field('head','Head of account','text','Budget head'),field('period','Reporting period','text','Budget head'),field('allocation','Allocation (₹)','number','Financial figures'),field('expenditure','Expenditure (₹)','number','Financial figures'),field('balance','Balance (₹)','number','Financial figures'),field('remarks','Remarks','textarea','Financial figures',false)]},
 {id:'assets',title:'Assets and inventory register',fields:[field('asset_name','Asset / equipment name','text','Identification'),field('asset_ref','Asset reference','text','Identification',false),field('quantity','Quantity','number','Inventory'),field('location','Location','text','Inventory'),field('condition','Condition','select','Inventory',true,['Good','Needs repair','Unserviceable']),field('remarks','Remarks','textarea','Inventory',false)]},
 {id:'custom',title:'Custom information return',fields:[field('subject','Subject / item','text','General information'),field('details','Information required','textarea','General information')]}
];

function projectRulesSchema_(fields){
 const by=new Map(fields.map(f=>[f.key,f]));for(const f of fields){const source=(k,n)=>{const x=by.get(k);if(!x||x===f||x.calc||x.visibleWhen||(n&&x.type!=='number'))throw Error('Invalid rule source '+k+' for '+f.label+'. Use an unconditional input field.');return x;};
 if(f.calc){if(f.type!=='number'||!['+','-','*','/'].includes(f.calc.op)||f.visibleWhen)throw Error('Invalid calculation for '+f.label);source(f.calc.left,true);source(f.calc.right,true);}
 if(f.visibleWhen){const v=f.visibleWhen;if(!v.equals.trim())throw Error('Visibility requires a nonblank matching value.');const x=source(v.key,false);if(x.type==='select'&&!(x.options||[]).includes(v.equals))throw Error('Visibility value is not a dropdown option.');}
 if(f.compare){if(f.type!=='number'||!['<=','>=','==','<','>'].includes(f.compare.op))throw Error('Invalid comparison for '+f.label);source(f.compare.key,true);}
 }return fields;
}
function projectRulesApply_(fields,data,submit){
 const clean=Object.create(null),hidden=Object.create(null),errors=[];
 fields.forEach(f=>clean[f.key]=f.calc?'':String(data[f.key]??'').trim());
 fields.forEach(f=>{if(f.visibleWhen&&clean[f.visibleWhen.key]!==f.visibleWhen.equals){hidden[f.key]=true;clean[f.key]='';}});
 fields.forEach(f=>{if(!f.calc)return;const c=f.calc,a=clean[c.left],b=clean[c.right];if(a===''||b==='')return;const x=Number(a),y=Number(b),z=c.op==='+'?x+y:c.op==='-'?x-y:c.op==='*'?x*y:y===0?NaN:x/y;if(!Number.isFinite(z)||z<0){errors.push('Calculation invalid for '+f.label+' (negative, non-finite or division by zero).');return;}clean[f.key]=String(Number(z.toPrecision(12)));});
 fields.forEach(f=>{if(hidden[f.key])return;const value=clean[f.key];if(submit&&f.required&&!value)errors.push('Complete required field: '+f.label);if(f.type==='number'&&value!==''&&(!Number.isFinite(Number(value))||Number(value)<0))errors.push('Enter a valid non-negative number for '+f.label+'.');if(f.type==='select'&&value&&!(f.options||[]).includes(value))errors.push('Select a valid option for '+f.label+'.');if(submit&&f.compare&&value!==''&&clean[f.compare.key]!==''){const a=Number(value),b=Number(clean[f.compare.key]),op=f.compare.op,ok=op==='<='?a<=b:op==='>='?a>=b:op==='=='?a===b:op==='<'?a<b:a>b;if(!ok)errors.push(f.label+' must satisfy '+op+' '+f.compare.key+'.');}});
 return {data:clean,hidden,errors};
}
function bindRules(host,fields,attribute){if(host._rulesListener){host.removeEventListener('input',host._rulesListener);host.removeEventListener('change',host._rulesListener);}
 const els=[...host.querySelectorAll('['+attribute+']')];const update=submit=>{const data=Object.create(null);els.forEach(el=>data[el.getAttribute(attribute)]=el.value);const r=projectRulesApply_(fields,data,submit);for(const f of fields){const el=els.find(e=>e.getAttribute(attribute)===f.key);if(!el)continue;el.closest('.v192-field').hidden=!!r.hidden[f.key];if(f.calc){el.readOnly=true;el.value=r.data[f.key];}else if(r.hidden[f.key])el.value='';}return r;};host._rulesListener=()=>update(false);host.addEventListener('input',host._rulesListener);host.addEventListener('change',host._rulesListener);update(false);return update;
}

global.ADGBProjectDesigner={groups,render,templates,validateRules:projectRulesSchema_,applyRules:projectRulesApply_,bindRules};
})(typeof window!=='undefined'?window:globalThis);
