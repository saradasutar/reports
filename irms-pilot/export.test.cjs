const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'Code.gs'),'utf8');
const f=new Function(code+'\nreturn {irmsCsvParse_,irmsImportPlan_,irmsXlsxParts_,irmsExportCompilationSheets_,irmsPrintOptions_,irmsFields_,irmsCol_};')();
const csv='report,key,label,type,period_rule,grid_parent,group\nTest,n,Number,number,sum,,\nTest,g,Rows,grid,,,\nTest,v,Value,number,sum,g,Financial';
test('CSV supports BOM, escaped quotes, commas and line breaks',()=>{
 assert.deepEqual(f.irmsCsvParse_('\uFEFFa,b\r\n"x,y","a""b"\r\n'),[['a','b'],['x,y','a"b']]);assert.equal(f.irmsCsvParse_('a,b\n"x\ny",z')[1][0],'x\ny');assert.throws(()=>f.irmsCsvParse_('a,b\n"x'));
});
test('template import validates nested definitions and rejects name conflicts',()=>{
 const p=f.irmsImportPlan_(csv,[],'w');assert.equal(p[0].fields[1].columns[0].group,'Financial');assert.equal(f.irmsImportPlan_(csv,[{workspace:'w',name:'test'}],'w')[0].status,'conflict');
 assert.throws(()=>f.irmsImportPlan_('report,key,label,type\nX,a,A,formula',[],'w'));
 assert.throws(()=>f.irmsImportPlan_('report,key,label,type,grid_parent\nX,a,A,text,missing',[],'w'));
});
test('XLSX packages preserve numeric types and escape strings without formulas',()=>{
 const parts=f.irmsXlsxParts_([{name:'A',rows:[['Head'],['=1+1'],[123],['<tag>']]}]);assert.equal(parts.length,6);const xml=parts.find(x=>x.name.includes('sheet1')).xml;
 assert.ok(xml.includes('t="inlineStr"'));assert.ok(xml.includes('=1+1')&&!xml.includes('<f>'));assert.ok(xml.includes('<v>123</v>'));assert.ok(xml.includes('&lt;tag&gt;'));assert.equal(f.irmsCol_(26),'AA');
});
test('unique sheet names and print defaults validation',()=>{
 const parts=f.irmsXlsxParts_([{name:'Same',rows:[['a']]},{name:'same',rows:[['b']]}]);assert.ok(parts.find(x=>x.name==='xl/workbook.xml').xml.includes('name="same_1"'));
 assert.equal(f.irmsPrintOptions_({layout:'A3 landscape',font:11,margin:8}).font,11);assert.throws(()=>f.irmsPrintOptions_({layout:'bad',font:10,margin:12}));
});
test('submitted-only compilation includes pending offices but excludes drafts and marks incomplete totals blank',()=>{
 const fields=f.irmsImportPlan_(csv,[],'w')[0].fields,t={name:'Test',version:1,fields},off=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}],assignments=off.map(o=>({id:o.id,office:o.id}));
 const rs=[{assignment:'a',period:'2026-12',status:'submitted',values:{n:5,g:[{v:3}]}},{assignment:'b',period:'2026-12',status:'draft',values:{n:999,g:[{v:999}]}}];
 const s=f.irmsExportCompilationSheets_(t,off[0],'2026-12',assignments,rs,off,true);
 assert.equal(s[0].rows.find(r=>r[0]==='Number')[1],null);assert.equal(s[1].rows[2][2],null);assert.equal(s[1].rows[3][1],'pending');assert.equal(s[2].rows.length,2);assert.equal(s[2].rows[1][3],3);
});
