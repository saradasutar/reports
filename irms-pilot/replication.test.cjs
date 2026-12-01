const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'Code.gs'),'utf8');
const {irmsReplicationPlan_:plan}=new Function(code+'\nreturn {irmsReplicationPlan_};')();
const offices=[{id:'s',workspace:'w',name:'Source'},{id:'a',workspace:'w',name:'A'},{id:'b',workspace:'v',name:'B'},{id:'c',workspace:'v',name:'C'}];
const templates=[{id:'t',workspace:'w',name:'Establishment',fields:[{key:'v',type:'number',label:'Value',periodRule:'sum'}],version:1,family:'f'}];
const assignments=[{id:'x',office:'s',workspace:'w',template:'t',frequency:'monthly',startPeriod:'2026-01',dueDays:8}];
const p={sourceOffice:'s',sourceAssignments:['x'],destinations:['a','b','c'],startMode:'current'},periods={monthly:'2026-12'};
test('same workspace shares template, new workspace copies only once',()=>{
 const x=plan(offices,templates,assignments,p,periods);
 assert.deepEqual(x.summary,{create:3,skip:0,conflict:0,templates:1});
 assert.equal(x.rows[0].targetTemplate,'t');assert.ok(x.rows.every(r=>r.startPeriod==='2026-12'&&r.dueDays===8));assert.ok(!('fields' in x.rows[0]));
});
test('existing assignment is skipped without schedule changes',()=>{
 const x=plan(offices,templates,[...assignments,{...assignments[0],id:'existing',office:'a'}],p,periods);
 assert.equal(x.summary.skip,1);assert.equal(x.summary.create,2);
});
test('exact cross-workspace copy is reused',()=>{
 const copy={...templates[0],id:'copy',workspace:'v',family:'new',replicationSource:'t'};
 const x=plan(offices,[...templates,copy],assignments,p,periods);
 assert.equal(x.summary.templates,0);assert.ok(x.rows.filter(r=>r.workspace==='v').every(r=>r.targetTemplate==='copy'));
});
test('unrelated same-name template is blocked',()=>{
 const copy={...templates[0],id:'copy',workspace:'v',family:'new',replicationSource:'other'};
 assert.equal(plan(offices,[...templates,copy],assignments,p,periods).summary.conflict,2);
});
test('retain original period, reject source office and deduplicate selections',()=>{
 assert.ok(plan(offices,templates,assignments,{...p,startMode:'retain'},periods).rows.every(r=>r.startPeriod==='2026-01'));
 assert.throws(()=>plan(offices,templates,assignments,{...p,destinations:['s']},periods));
 assert.equal(plan(offices,templates,assignments,{...p,destinations:['b','b']},periods).summary.create,1);
});
test('reject assignment from another source office',()=>{
 assert.throws(()=>plan(offices,templates,[{...assignments[0],office:'a'}],p,periods));
});
test('same report with several frequencies retains schedules',()=>{
 const quarterly={...assignments[0],id:'q',frequency:'quarterly',startPeriod:'2026-FY-Q1',dueDays:12};
 const x=plan(offices,templates,[...assignments,quarterly],{...p,sourceAssignments:['x','q']},{...periods,quarterly:'2026-FY-Q3'});
 assert.equal(x.summary.create,6);assert.equal(x.summary.templates,1);
 assert.ok(x.rows.filter(r=>r.frequency==='quarterly').every(r=>r.dueDays===12&&r.startPeriod==='2026-FY-Q3'));
});
