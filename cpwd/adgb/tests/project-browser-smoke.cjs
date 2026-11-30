/* Browser integration tests. All backend traffic is intercepted, never production. */
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'..'),type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{const file=path.resolve(base,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}res.setHeader('Content-Type',type[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
const project={projectId:'test-project',title:'Synthetic establishment return',description:'Browser test only',status:'ACTIVE',storageMode:'SHARED',schedule:{dueDate:'2027-01-15',instructions:'Test only',updatedAt:1},fields:[{key:'sanctioned',label:'Sanctioned',type:'number',group:'Strength',required:true},{key:'position',label:'In position',type:'number',group:'Strength',required:true,compare:{key:'sanctioned',op:'<='}},{key:'vacancy',label:'Vacancies',type:'number',group:'Strength',calc:{left:'sanctioned',op:'-',right:'position'}}]};
const offices=[{id:'A',name:'Office A',subOffices:['HQ','D1']},{id:'B',name:'Office B',subOffices:['HQ']}];
const initial=()=>[{recordId:'test-r1',parentOfficeId:'A',parentOffice:'Office A',subOffice:'HQ',status:'DRAFT',data:{sanctioned:'10',position:'8',vacancy:'2'},updatedAt:'2026-11-30T10:00:00Z'},{recordId:'test-r2',parentOfficeId:'A',parentOffice:'Office A',subOffice:'D1',status:'SUBMITTED',data:{sanctioned:'5',position:'4',vacancy:'1'},updatedAt:'2026-11-30T10:00:00Z'}];
const progress=(os,rs)=>({today:'2026-11-30',dueDate:project.schedule.dueDate,instructions:'Test only',units:os.flatMap(o=>o.subOffices.map(u=>{const r=rs.filter(x=>x.parentOfficeId===o.id&&x.subOffice===u),status=r.some(x=>x.status==='DRAFT')?'DRAFT':r.some(x=>x.status==='SUBMITTED'||x.status==='VERIFIED')?'RECEIVED':'NOT_STARTED';return {parentId:o.id,parentName:o.name,unit:u,status,received:r.filter(x=>['SUBMITTED','VERIFIED'].includes(x.status)).length,overdue:false};}))});
const features={dedicatedStorage:true,archive:true,allSavedExport:true,editableRecords:true,projectLinks:true,groupedFields:true,intelligentRules:true,scheduling:true,recordAudit:true,privateBackup:true,operationsV20:true,approvedRemindersV20:true};
async function fixture(browser,origin,kind,role='ADMIN',mobile=false){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});const page=await ctx.newPage(),errors=[],requests=[],records=initial();let revoked=false;
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await ctx.addInitScript(({role})=>{sessionStorage.setItem('adgbPortalSessionTokenV1512','synthetic-session');},{role});
 const scope=role==='ADMIN'&&kind!=='MAIN'?offices:offices.slice(0,1);
 const respond=p=>{requests.push(p);const ok=x=>({ok:true,...x});switch(p.action){
 case 'cpcBootstrap':return ok({user:{role,displayName:'Synthetic operator',userId:'test-user',officeId:'A'},offices,schemas:{},access:role==='ADMIN'?[]:[{parentOfficeId:'A',parentOffice:'Office A',subOffice:'HQ',accessRole:'ENTRY'}],submissions:[],users:[],workflowEnabled:false});
 case 'ipDirectoryBootstrap':return ok({parents:offices.map(o=>({id:o.id,name:o.name})),offices:offices.flatMap(o=>o.subOffices.map(officeName=>({parentOfficeId:o.id,officeName,status:'ACTIVE'}))),directoryVersion:'TEST'});
 case 'projectFormBootstrap':return ok({projects:[project],features});
 case 'projectFormListRecords':return ok({records});
 case 'projectScheduleProgress':return ok({schedule:project.schedule,progress:progress(scope,records)});
 case 'projectLinkAdminList':return ok({links:[],offices});
 case 'projectLinkWorkspace':return revoked?{ok:false,message:'Project link revoked'}:ok({project,kind,offices:scope,records,scheduleProgress:progress(scope,records),expiresAt:Date.now()+86400000});
 case 'projectLinkSave':{assert.equal(p.projectId,project.projectId);assert.equal(p.data.vacancy,String(Number(p.data.sanctioned)-Number(p.data.position)));if(p.recordId){const r=records.find(x=>x.recordId===p.recordId);assert(r);Object.assign(r,{status:p.status,data:p.data,updatedAt:'2026-11-30T11:00:00Z'});}else records.push({recordId:'test-r3',parentOfficeId:p.parentOfficeId,parentOffice:'Office A',subOffice:p.subOffice,status:p.status,data:p.data,updatedAt:'2026-11-30T11:00:00Z'});return ok({message:'Test saved'});}
 case 'projectLinkCompilation':return ok({mode:p.allSaved?'ALL_SAVED':'VERIFIED_ONLY',records:records.filter(r=>p.allSaved||r.status==='VERIFIED')});
 case 'v20Calendar':return ok({items:[{projectId:project.projectId,title:project.title,status:project.status,dueDate:project.schedule.dueDate,periodStart:'',periodEnd:''}],series:[],today:'2026-11-30'});
 case 'v20Bulk':{assert.equal(p.rows.length,1);assert.equal(p.rows[0].sanctioned,'20');return ok({total:1,results:[{row:1,recordId:'synthetic-bulk',status:'SAVED'}]});}
 case 'projectAuditList':return ok({events:[],total:0,nextOffset:null});
 default:return {ok:false,message:'Unmocked test action: '+p.action};
 }};
 await ctx.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin===origin)return route.continue();if(url.hostname==='script.google.com'&&req.method()==='POST'){const payload=JSON.parse(new URLSearchParams(req.postData()||'').get('payload'));const result={...respond(payload),nonce:payload.nonce};return route.fulfill({status:200,contentType:'text/html',body:'<script>parent.postMessage('+JSON.stringify({source:'ADGB_PORTAL',data:result}).replace(/</g,'\\u003c')+', "*")</script>'});}return route.abort();});
 return {ctx,page,errors,requests,records,revoke:()=>revoked=true};
}
(async()=>{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true});try{
 const a=await fixture(browser,origin,'STAFF');
 await a.page.goto(origin+'/8cpc.html?view=projects');await a.page.locator('#pfProjectSelect option[value="test-project"]').waitFor({state:'attached'});
 await a.page.locator('[data-v198-tab="overview"]').click();assert(await a.page.locator('[data-v198-view="overview"]').isVisible());
 await a.page.locator('#pfProjectSelect').selectOption('test-project');await a.page.locator('[data-v198-tab="entry"]').click();
 await a.page.locator('#pfForm [data-dyn="sanctioned"]').fill('20');await a.page.locator('#pfForm [data-dyn="position"]').fill('12');assert.equal(await a.page.locator('#pfForm [data-dyn="vacancy"]').inputValue(),'8');
 await a.page.locator('[data-v198-tab="records"]').click();assert(await a.page.locator('[data-v198-view="records"]').isVisible());await a.page.locator('[data-v198-tab="entry"]').click();assert.equal(await a.page.locator('#pfForm [data-dyn="position"]').inputValue(),'12');
 assert.equal(await a.page.locator('#projectsPanel [data-v198-tab]:visible').count(),9);await a.page.locator('[data-v198-tab="operations"]').click();await a.page.locator('[data-calendar]').click();await a.page.locator('[data-calendar-table]').getByText('Synthetic establishment return').waitFor();await a.page.locator('[data-op="bulk"]').click();await a.page.locator('[data-parent]').selectOption('A');await a.page.locator('[data-unit]').selectOption('HQ');await a.page.locator('[data-paste]').fill('sanctioned,position\n20,12');await a.page.locator('[data-preview]').click();await a.page.locator('[data-import]').click();await a.page.locator('[data-bulk-result]').getByText('synthetic-bulk').waitFor();assert.deepEqual(a.errors,[]);await a.ctx.close();
 const o=await fixture(browser,origin,'MAIN','OFFICE',true);await o.page.goto(origin+'/8cpc.html?view=projects');await o.page.locator('#pfProjectSelect option[value="test-project"]').waitFor({state:'attached'});await o.page.locator('[data-v198-tab="entry"]').waitFor({state:'visible'});assert.equal(await o.page.locator('#projectsPanel [data-v198-tab]:visible').count(),4);assert(!(await o.page.locator('[data-v198-tab="system"]').isVisible()));assert.deepEqual(o.errors,[]);await o.ctx.close();
 const token='a'.repeat(32)+'.'+'b'.repeat(64);
 for(const kind of ['MAIN','STAFF']){
 const t=await fixture(browser,origin,kind,'ADMIN',true),p=t.page;
 await p.goto(origin+'/project-shared.html#'+token);await p.locator('#workspace').waitFor({state:'visible'});
 await p.locator('[data-tab="records"]').click();await p.locator('[data-edit="test-r1"]').click();assert.equal(await p.locator('[data-key="vacancy"]').inputValue(),'2');
 await p.locator('[data-key="position"]').fill('9');assert.equal(await p.locator('[data-key="vacancy"]').inputValue(),'1');
 await p.locator('#save').click();await p.waitForFunction(()=>document.getElementById('message').textContent==='Project loaded.');assert.equal(t.records[0].data.vacancy,'1');assert.equal(t.records.length,2);
 await p.locator('[data-tab="records"]').click();assert.equal(await p.locator('[data-verify]').count(),kind==='MAIN'?1:0);
 await p.locator('[data-tab="compile"]').click();await p.locator('#download').waitFor({state:'visible'});await p.waitForFunction(()=>!document.getElementById('download').disabled);
 t.revoke();await p.locator('#refresh').click();await p.locator('#workspace').waitFor({state:'hidden'});await p.waitForFunction(()=>document.getElementById('message').textContent.includes('revoked'));assert.equal(await p.locator('#recordTable').textContent(),'');assert.equal(await p.locator('#compileTable').textContent(),'');assert.deepEqual(t.errors,[]);assert(t.requests.every(r=>r.projectToken===token));await t.ctx.close();
 }
 console.log('Browser smoke: desktop admin, mobile office, main/staff shared links, calculations, draft update, compilation and revoked-refresh isolation passed.');
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
