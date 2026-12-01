const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const f=new Function(fs.readFileSync(path.join(__dirname,'Code.gs'),'utf8')+'\nreturn {irmsFields_,irmsBankPrefill_,irmsSourceMatch_,irmsPriorPeriod_,irmsBankAsOf_,irmsBankCurrent_,irmsBankValue_,irmsBankManager_,irmsSaveSources_};')();
const x={id:'a',workspace:'w',office:'o',template:'t',frequency:'monthly',startPeriod:'2026-01'};
const fields=f.irmsFields_([{key:'strength',label:'Strength',type:'number',periodRule:'latest',prefill:'bank',bankKey:'sanctioned'},{key:'note',label:'Note',type:'text',prefill:'previous'}]);
const base={workspace:'w',office:'o',key:'sanctioned',type:'number',effective:'2026-10-01',version:1,value:100,id:'b1'};
const bank=[base,{...base,id:'b2',value:110,version:2,effective:'2026-11-01'},{...base,id:'future',value:999,effective:'2027-01-01',version:3},{...base,id:'wrong',office:'other',value:900,version:99},{...base,id:'wrongWorkspace',workspace:'other',value:800,version:99}];
const returns=[{id:'r',assignment:'a',workspace:'w',office:'o',template:'t',period:'2026-11',status:'submitted',values:{note:'carry'},rev:2}];
test('master data selects eligible historical revision and stays office-scoped',()=>{
 const p=f.irmsBankPrefill_(fields,x,'2026-12',bank,returns,'2026-12-01');assert.equal(p.values.strength,110);assert.equal(p.sources.strength.id,'b2');assert.equal(p.asOf,'2026-12-01');
 assert.equal(f.irmsBankPrefill_(fields,x,'2026-10',bank,returns,'2026-12-01').values.strength,100);
 assert.equal(f.irmsBankCurrent_(bank,x,'sanctioned','2026-10-31').id,'b1');
});
test('carry-forward is limited to immediately preceding submitted return',()=>{
 const p=f.irmsBankPrefill_(fields,x,'2026-12',bank,returns,'2026-12-01');assert.equal(p.values.note,'carry');assert.equal(p.prior,'2026-11');
 assert.ok(!('note' in f.irmsBankPrefill_(fields,x,'2026-12',bank,[{...returns[0],status:'draft'}],'2026-12-01').values));
 assert.ok(!('note' in f.irmsBankPrefill_(fields,x,'2026-12',bank,[{...returns[0],period:'2026-10'}],'2026-12-01').values));
 assert.ok(!('note' in f.irmsBankPrefill_(fields,x,'2026-12',bank,[{...returns[0],office:'other'}],'2026-12-01').values));
});
test('period boundaries handle financial years and one-time reports',()=>{
 assert.equal(f.irmsPriorPeriod_('quarterly','2026-FY-Q1'),'2025-FY-Q4');assert.equal(f.irmsPriorPeriod_('annual','2026-FY'),'2025-FY');
 assert.equal(f.irmsPriorPeriod_('halfyearly','2026-FY-H1'),'2025-FY-H2');assert.equal(f.irmsPriorPeriod_('once','once'),null);
 assert.equal(f.irmsBankAsOf_('monthly','2026-10','2026-12-01'),'2026-10-31');
});
test('source references are validated against actual values and scope',()=>{
 const p=f.irmsBankPrefill_(fields,x,'2026-12',bank,returns,'2026-12-01');
 assert.equal(f.irmsSourceMatch_(fields[0],p.sources.strength,110,x,'2026-12',bank,returns,'2026-12-01').id,'b2');
 assert.equal(f.irmsSourceMatch_(fields[0],{kind:'bank',id:'wrong'},900,x,'2026-12',bank,returns,'2026-12-01'),null);
 assert.equal(f.irmsSourceMatch_(fields[0],p.sources.strength,99,x,'2026-12',bank,returns,'2026-12-01'),null);
 assert.equal(f.irmsSourceMatch_(fields[1],p.sources.note,'carry',x,'2026-12',bank,returns,'2026-12-01').id,'r');
});
test('mapping rejects unsafe keys and invalid field types',()=>{
 assert.throws(()=>f.irmsFields_([{key:'x',label:'X',type:'text',prefill:'bank',bankKey:'constructor'}]));
 assert.throws(()=>f.irmsBankValue_('number','1'));
 assert.throws(()=>f.irmsFields_([{key:'a',label:'A',type:'number',periodRule:'sum',prefill:'bank',bankKey:'a'}],true));
 const zero={...base,value:0};assert.equal(f.irmsBankPrefill_(fields,x,'2026-12',[zero],returns,'2026-12-01').values.strength,0);
});
test('bank maintenance is restricted to authorised managers',()=>{
 const off=[{id:'p',workspace:'w',parent:''},{id:'o',workspace:'w',parent:'p'},{id:'z',workspace:'v',parent:''}],a={master:false,roles:[{role:'officeAdmin',workspace:'w',office:'p',active:true}]};
 assert.equal(f.irmsBankManager_(a,off,'w','o'),true);assert.equal(f.irmsBankManager_(a,off,'v','z'),false);
 assert.equal(f.irmsBankManager_({master:false,roles:[{role:'operator',workspace:'w',office:'o'}]},off,'w','o'),false);
});
