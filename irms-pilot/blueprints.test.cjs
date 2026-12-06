const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {irmsBlueprintSnapshot_:snapshot,irmsBlueprintPlan_:plan}=new Function(fs.readFileSync(path.join(__dirname,'Code.gs'),'utf8')+'\nreturn {irmsBlueprintSnapshot_,irmsBlueprintPlan_};')();
const O=[{id:'s',workspace:'w',name:'HQ',parent:''},{id:'a',workspace:'w',name:'Division',parent:'s'},{id:'b',workspace:'v',name:'Other',parent:''}],T=[{id:'t',workspace:'w',name:'Establishment',fields:[{key:'v',type:'number',label:'Value',periodRule:'sum'}],version:1,family:'f'}],A=[{id:'x',office:'a',workspace:'w',template:'t',frequency:'monthly',startPeriod:'2026-01',dueDays:8}],W=[{id:'w',name:'Source'},{id:'v',name:'Target'}],periods={monthly:'2026-12'};
const blueprint=(root='')=>({id:'blue',workspace:'w',kind:root?'office':'organisation',snapshot:snapshot(O,T,A,'w',root)});
test('whole organisation captures hierarchy and report schedules only',()=>{
 const b=blueprint();assert.equal(b.snapshot.offices.length,2);assert.equal(b.snapshot.offices[1].parent,'s');assert.equal(b.snapshot.assignments.length,1);assert.equal(b.snapshot.templates.length,1);assert.ok(!('workspace' in b.snapshot.templates[0]));assert.deepEqual(Object.keys(b.snapshot),['offices','templates','assignments']);
});
test('new workspace independent copy begins current period',()=>{
 const x=plan(blueprint(),{mode:'new',name:'New',startMode:'current'},W,O,T,periods);assert.equal(x.offices.length,2);assert.equal(x.assignments[0].startPeriod,'2026-12');assert.equal(x.templates[0].reuse,'');assert.equal(x.assignments[0].dueDays,8);
});
test('office subtree detaches original parent and reuses exact template',()=>{
 const b=blueprint('a');assert.equal(b.snapshot.offices[0].parent,'');
 const x=plan(b,{mode:'existing',name:'Renamed',destination:'w',parent:'s',startMode:'retain'},W,O,T,periods);assert.equal(x.offices[0].name,'Renamed');assert.equal(x.templates[0].reuse,'t');assert.equal(x.assignments[0].startPeriod,'2026-01');
});
test('reject name conflicts and invalid hierarchy',()=>{
 assert.throws(()=>plan(blueprint(),{mode:'new',name:'target',startMode:'current'},W,O,T,periods));
 assert.throws(()=>plan(blueprint(),{mode:'existing',name:'New',destination:'v',startMode:'current'},W,O,T,periods));
 assert.throws(()=>plan(blueprint('a'),{mode:'existing',name:'Division',destination:'w',parent:'s',startMode:'retain'},W,O,T,periods));
 assert.throws(()=>snapshot([{id:'z',workspace:'w',parent:'z',name:'Cycle'}],[],[],'w',''));
});
