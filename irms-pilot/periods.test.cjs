const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'Code.gs'),'utf8');
const f=new Function('Utilities',code+'\nreturn {irmsMonths_,irmsDeadline_,irmsRecentPeriods_,irmsMonthlyRollup_,irmsDueDays_,irmsCan_,irmsWithin_};')({});
test('financial year period ranges and rollover',()=>{
 assert.deepEqual(f.irmsMonths_('2026-FY-Q4'),['2027-01','2027-02','2027-03']);
 assert.equal(f.irmsMonths_('2026-FY').length,12);
 assert.equal(f.irmsMonths_('2026-FY-H2')[0],'2026-10');
 assert.throws(()=>f.irmsMonths_('2026-FY-Q5'));
 assert.deepEqual(f.irmsRecentPeriods_('quarterly','2027-01-01'),['2026-FY-Q4','2026-FY-Q3','2026-FY-Q2']);
});
test('deadlines use calendar days and cross years',()=>{
 assert.equal(f.irmsDeadline_('2026-12',5),'2027-01-05');
 assert.equal(f.irmsDeadline_('2026-FY-Q4',5),'2027-04-05');
 assert.equal(f.irmsDueDays_(undefined),5);
 assert.throws(()=>f.irmsDueDays_(0));
 assert.equal(f.irmsDeadline_('once',5),null);
});
test('submitted monthly data sums expense but uses latest strength',()=>{
 const fields=[{key:'expense',type:'number',periodRule:'sum'},{key:'strength',type:'number',periodRule:'latest'}],months=f.irmsMonths_('2026-FY-Q1'),assignments=[{id:'a',office:'A'},{id:'b',office:'B'}];
 const returns=assignments.flatMap((a,j)=>months.map((m,i)=>({assignment:a.id,period:m,status:'submitted',values:{expense:10*(i+1),strength:20+i+j}})));
 returns.push({assignment:'quarterly',period:'2026-FY-Q1',status:'submitted',values:{expense:999,strength:999}});
 let x=f.irmsMonthlyRollup_(fields,months,assignments,returns);
 assert.equal(x.totals.expense,120);assert.equal(x.totals.strength,45);assert.equal(x.submitted,6);
 returns[0].status='draft';x=f.irmsMonthlyRollup_(fields,months,assignments,returns);
 assert.equal(x.totals.expense,null);assert.equal(x.totals.strength,45);assert.equal(x.submitted,5);assert.deepEqual(x.rows[0].missing,['2026-04']);
 returns[2].status='draft';x=f.irmsMonthlyRollup_(fields,months,assignments,returns);
 assert.equal(x.totals.strength,null);
});
test('start period excludes months before assignment',()=>{
 const x=f.irmsMonthlyRollup_([{key:'v',type:'number',periodRule:'sum'}],['2026-04','2026-05','2026-06'],[{id:'a',office:'A',startPeriod:'2026-06'}],[{assignment:'a',period:'2026-06',status:'submitted',values:{v:4}}]);
 assert.equal(x.expected,1);assert.equal(x.totals.v,4);
});
test('role scopes prevent cross-workspace access and viewer writes',()=>{
 const offices=[{id:'a',workspace:'w',parent:''},{id:'b',workspace:'w',parent:'a'},{id:'c',workspace:'other',parent:''}];
 const admin={master:false,roles:[{workspace:'w',role:'officeAdmin',office:'a'}]},viewer={master:false,roles:[{workspace:'w',role:'viewer',office:'b'}]};
 assert.equal(f.irmsCan_(admin,offices,'w','b','write'),true);assert.equal(f.irmsCan_(admin,offices,'other','c','read'),false);assert.equal(f.irmsCan_(viewer,offices,'w','b','write'),false);
});
