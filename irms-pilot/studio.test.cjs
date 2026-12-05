const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const f=new Function(fs.readFileSync(path.join(__dirname,'Code.gs'),'utf8')+'\nreturn {irmsFields_,irmsValidateValues_,irmsCalculate_,irmsMonthlyRollup_};')();
const fields=f.irmsFields_([{key:'sanction',label:'Sanctioned',type:'number',required:true,periodRule:'latest',min:0,serial:'1',section:'Staff'},{key:'staff',label:'Staff',type:'number',periodRule:'latest'},{key:'vacancy',label:'Vacancy',type:'formula',formula:{op:'subtract',left:'sanction',right:'staff'}},{key:'date',label:'Date',type:'date'},{key:'group',label:'Group',type:'select',options:['A','B']},{key:'rows',label:'Records',type:'grid',columns:[{key:'amount',label:'Amount',type:'number',periodRule:'sum',required:true}],maxRows:2}]);
test('typed schema and server calculations preserve headings and ignore forged formula values',()=>{
 const v=f.irmsValidateValues_(fields,{sanction:100,staff:80,vacancy:999,date:'2028-02-29',group:'A',rows:[{amount:12}]},true);
 assert.equal(v.vacancy,20);assert.equal(v.rows[0].amount,12);assert.equal(v.date,'2028-02-29');assert.equal(fields[0].serial,'1');assert.equal(fields[0].section,'Staff');
});
test('reject invalid ranges, dates, options, row counts and required data',()=>{
 assert.throws(()=>f.irmsValidateValues_(fields,{sanction:-1},false));
 assert.throws(()=>f.irmsValidateValues_(fields,{sanction:1,date:'2026-02-29'},false));
 assert.throws(()=>f.irmsValidateValues_(fields,{sanction:1,group:'X'},false));
 assert.throws(()=>f.irmsValidateValues_(fields,{sanction:1,rows:[{},{},{}]},false));
 assert.throws(()=>f.irmsValidateValues_(fields,{sanction:1,rows:[{}]},true));
 assert.equal(f.irmsValidateValues_(fields,{sanction:1},false).vacancy,null);
});
test('formula references are ordered and safe, zero denominator stays blank',()=>{
 assert.throws(()=>f.irmsFields_([{key:'x',label:'X',type:'formula',formula:{op:'add',left:'x',right:'x'}}]));
 const schema=f.irmsFields_([{key:'a',label:'A',type:'number',periodRule:'sum'},{key:'b',label:'B',type:'number',periodRule:'sum'},{key:'pct',label:'Percent',type:'formula',formula:{op:'percent',left:'a',right:'b'}}]);
 assert.equal(f.irmsValidateValues_(schema,{a:1,b:0},false).pct,null);
 assert.equal(f.irmsValidateValues_(schema,{a:1,b:4},true).pct,25);
});
test('period and office totals recalculate formulas from aggregated base fields',()=>{
 const numeric=fields.slice(0,3),months=['2026-04','2026-05','2026-06'],assignments=[{id:'a',office:'A'},{id:'b',office:'B'}];
 const rs=assignments.flatMap((a,j)=>months.map((m,i)=>({assignment:a.id,status:'submitted',period:m,values:{sanction:100+j*100,staff:80+i+j*10,vacancy:999}})));
 const x=f.irmsMonthlyRollup_(numeric,months,assignments,rs);
 assert.equal(x.totals.sanction,300);assert.equal(x.totals.staff,174);assert.equal(x.totals.vacancy,126);
 assert.equal(f.irmsCalculate_(fields,{sanction:200,staff:160}).vacancy,40);
});
test('legacy number and text definitions remain valid',()=>{
 const schema=f.irmsFields_([{key:'old',label:'Old',type:'number',periodRule:'sum'},{key:'note',label:'Note',type:'text',periodRule:'none'}]);
 assert.equal(schema[0].officeRule,'sum');assert.equal(f.irmsValidateValues_(schema,{old:2,note:'Test'},true).note,'Test');
});
