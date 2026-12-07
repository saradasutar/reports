/* Browser integration tests. All backend traffic is intercepted, never production. */
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'..'),type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{const file=path.resolve(base,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}res.setHeader('Content-Type',type[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
// V38 pending statement classification: exercise the actual presentation helper.
{
 const source=fs.readFileSync(path.join(base,'portal-intelligent-v23.js'),'utf8');
 const dateFn=source.slice(source.indexOf('function validDate('),source.indexOf('function deadlineItems('));
 const rowsFn=source.slice(source.indexOf('function pendingRows('),source.indexOf('function pendingStatement('));
 assert(dateFn.includes('function validDate(')&&rowsFn.includes('function pendingRows('));
 const vm=require('node:vm'), sandbox={};vm.createContext(sandbox);vm.runInContext(dateFn+'\n'+rowsFn,sandbox);
 const offices=[{id:'A',name:'Office A',submitted:false},{id:'B',name:'Office B',submitted:true}];
 const item=(name,date,opts={})=>({name,date,kind:'MONTHLY',review:false,closed:false,statuses:offices,...opts});
 const m={today:'2026-12-04',items:[item('Late','2026-12-01'),item('Today','2026-12-04'),item('Future','2026-12-05'),item('Invalid','2026-02-30'),item('Uncertain','2026-12-01',{review:true}),item('Undated',''),item('Closed','2026-12-01',{closed:true}),item('Other type','2026-12-06',{kind:'ANNUAL'})]};
 const read=(o='',k='ALL',d='all')=>JSON.parse(JSON.stringify(sandbox.pendingRows(m,o,k,d)));
 assert.equal(read().length,7);
 assert.deepEqual(read().map(x=>x.key),['overdue','today','upcoming','upcoming','review','review','undated']);
 assert.equal(read('B').length,0);
 assert.equal(read('A','MONTHLY').length,6);
 assert.equal(read('A','ANNUAL').length,1);
 assert.equal(read('A','ALL','overdue').length,1);
 assert.equal(read('A','ALL','review').length,2);
 assert.equal(read('A','ALL','undated').length,1);
 assert(read().every(x=>x.office==='Office A'&&x.subject!=='Closed'));
 const reminder=sandbox.pendingReminderText({m:{cycle:'November 2026',today:m.today},office:'All offices',rows:[...read('A','ALL','overdue'),{...read('A','ALL','today')[0],officeId:'B',office:'Office B'},...read('A','ALL','review')]},'All types','All pending');
 assert.match(reminder,/4 open pending position\(s\) across 2 office\(s\)/);
 assert.equal(reminder.split('Office A (3 pending)').length,2);
 assert.equal(reminder.split('Office B (1 pending)').length,2);
 assert(reminder.includes('Verify date')&&!reminder.includes('Closed'));
 console.log('V46 grouped reminder checks passed.');
 const printed={head:{children:[],append(x){this.children.push(x);}},body:{children:[],append(x){this.children.push(x);}},documentElement:{},createElement(tag){return {tag,children:[],style:{},append(x){this.children.push(x);}};}};
 const sample={m:{cycle:'November 2026',today:m.today},office:'All offices',rows:[...read('A','ALL','overdue'),{...read('A','ALL','today')[0],officeId:'B',office:'Office B'}]};
 const control=sandbox.pendingPrintDocument(printed,sample,'All types','All pending');
 const flatten=n=>[n,...(n.children||[]).flatMap(flatten)];
 const nodes=flatten(printed.body),texts=nodes.map(n=>n.textContent||'');
 assert.equal(printed.title,'Pending Report Statement');
 assert.equal(printed.documentElement.lang,'en');
 assert.equal(control.textContent,'Print / Save PDF');
 assert.equal(nodes.filter(n=>n.className==='office-heading').length,2);
 assert(texts.includes('Office A — 1 pending')&&texts.includes('Office B — 1 pending'));
 assert(texts.includes('Signature: __________________')&&texts.includes('Designation: __________________')&&texts.includes('Office: __________________'));
 assert(printed.head.children[0].textContent.includes('size:A4 portrait'));
 console.log('V47 A4 statement structure checks passed.');

 assert.equal(nodes.filter(n=>n.className==='report-office').length,sample.rows.length);
 assert.deepEqual(nodes.filter(n=>n.className==='report-office').map(n=>n.textContent),['Office A','Office B']);
 assert.equal(nodes.filter(n=>n.className==='report-status').length,sample.rows.length);
 const printCss=printed.head.children[0].textContent;
 for(const rule of ['counter(page)','counter(pages)','thead{display:table-header-group}','page-break-inside:avoid','page-break-after:avoid','break-inside:avoid'])assert(printCss.includes(rule),'V69 missing print rule: '+rule);
 console.log('V69 repeated office context, monochrome A4 structure and page numbering rules passed.');

 const csv=sandbox.pendingCsvText(sample,'All types','All pending');
 assert(csv.startsWith('\uFEFF"Sl.","Office","Report subject"'));
 assert.equal(csv.trimEnd().split('\r\n').length,3);
 assert(csv.includes('"1","Office A","Late"')&&csv.includes('"2","Office B","Today"'));
 assert.equal(sandbox.pendingCsvCell('=1+1'),'"\'=1+1"');
 assert.equal(sandbox.pendingCsvCell('  @SUM(A1)'),'"\'  @SUM(A1)"');
 assert.equal(sandbox.pendingCsvCell('a,"b"'),'"a,""b"""');
 assert.equal(sandbox.pendingCsvCell('Normal report'),'"Normal report"');
 console.log('V48 CSV export checks passed.');
 const progress=JSON.parse(JSON.stringify(sandbox.officeProgressRows({...m,offices:[...offices,{id:'C',name:'Office C'}]})));
 assert.deepEqual(progress.map(x=>x.id),['A','B','C']);
 assert.deepEqual([progress[0].submitted,progress[0].pending,progress[0].closed,progress[0].overdue,progress[0].dueToday,progress[0].verify,progress[0].percent],[0,7,1,1,1,2,0]);
 assert.equal(progress[1].submitted,8);
 assert.equal(progress[1].percent,100);
 assert.equal(progress[2].percent,null);
 assert.equal(sandbox.officeProgressRows({...m,offices:[offices[0]]}).length,1);
 console.log('V49 verified office progress checks passed.');
 assert.equal(sandbox.activeReportFilters({status:'all',kind:'ALL'},'',''),0);
 assert.equal(sandbox.activeReportFilters({status:'pending',kind:'ANNUAL'},'A','Progress'),4);
 assert.equal(sandbox.activeReportFilters({status:'all',kind:'QUARTERLY'},'','  '),1);
 assert.equal(sandbox.activeReportFilters({status:'all',kind:'ALL'},'B','Monthly'),2);
 console.log('V52 active mobile filter counts passed.');




 console.log('V38 pending statement classification and scope checks passed.');
}
// V39 archive helper checks: actual frontend helpers, synthetic records only.
{
 const source=fs.readFileSync(path.join(base,'index.html'),'utf8');
 const start=source.indexOf('function adgbArchiveShiftMonth_('),end=source.indexOf('function adgbArchiveClearLink_(',start);
 assert(start>=0&&end>start);
 const vm=require('node:vm'),sandbox={};vm.createContext(sandbox);vm.runInContext(source.slice(start,end),sandbox);
 assert.equal(sandbox.adgbArchiveShiftMonth_('2026-01',-1),'2025-12');
 assert.equal(sandbox.adgbArchiveShiftMonth_('2026-12',1),'2027-01');
 assert.equal(sandbox.adgbArchiveShiftMonth_('2000-01',-1),'');
 assert.equal(sandbox.adgbArchiveShiftMonth_('2026-13',1),'');
 const rows=[{subjectName:'Return B',officeName:'Office B',officeId:'B',reportKind:'ANNUAL',status:'REMOVED',submittedAt:'2026-10-01T10:00:00Z'},{subjectName:'Return A',officeName:'Office A',officeId:'A',reportKind:'MONTHLY',status:'SUBMITTED',submittedAt:'2026-11-01T10:00:00Z'}];
 const get=f=>JSON.parse(JSON.stringify(sandbox.adgbArchiveFiltered_(rows,f)));
 assert.equal(get({office:'A',kind:'MONTHLY',status:'SUBMITTED'}).length,1);
 assert.equal(get({office:'B',kind:'MONTHLY'}).length,0);
 assert.equal(get({q:'return b'}).length,1);
 assert.equal(get({sort:'latest'})[0].officeId,'A');
 assert.equal(get({sort:'office'})[0].officeId,'A');
 assert.equal(sandbox.adgbArchiveCsvCell_('=1+1'),'"\'=1+1"');
 assert.equal(sandbox.adgbArchiveCsvCell_('A"B'),'"A""B"');
 assert.equal(rows[0].officeId,'B');
 console.log('V39 archive helper checks passed.');
}
// V40 background refresh checks: actual helpers in a synthetic browser context.
{
 const source=fs.readFileSync(path.join(base,'index.html'),'utf8');
 const start=source.indexOf('function adgbV40BackgroundAllowed_('),end=source.indexOf('function loadPortal(',start);
 const autoStart=source.indexOf('function autoRefreshIfDue('),autoEnd=source.indexOf('function initialiseAutomaticSelfHeal(',autoStart);
 assert(start>=0&&end>start&&autoStart>=0&&autoEnd>autoStart);
 const vm=require('node:vm'),sandbox={document:{visibilityState:'visible',querySelector:()=>null,documentElement:{classList:{contains:()=>false}}},navigator:{onLine:true},window:{ADGB_AUTH:{token:'synthetic-a'}},lastAutoRefreshAt:0,adgbBootstrapTask_:null,calls:0,Date:{now:()=>100000}};
 sandbox.loadPortal=()=>sandbox.calls++;
 vm.createContext(sandbox);vm.runInContext(source.slice(start,end)+'\n'+source.slice(autoStart,autoEnd),sandbox);
 assert.equal(sandbox.adgbV40Scope_(),'synthetic-a');
 assert.equal(sandbox.adgbV40BackgroundAllowed_(),true);
 sandbox.autoRefreshIfDue(30000);assert.equal(sandbox.calls,1);
 sandbox.autoRefreshIfDue(30000);assert.equal(sandbox.calls,1);
 sandbox.lastAutoRefreshAt=0;sandbox.document.visibilityState='hidden';sandbox.autoRefreshIfDue(30000);assert.equal(sandbox.calls,1);
 sandbox.document.visibilityState='visible';sandbox.navigator.onLine=false;sandbox.autoRefreshIfDue(30000);assert.equal(sandbox.calls,1);
 sandbox.navigator.onLine=true;sandbox.document.documentElement.classList.contains=()=>true;sandbox.autoRefreshIfDue(30000);assert.equal(sandbox.calls,1);
 sandbox.document.documentElement.classList.contains=()=>false;sandbox.adgbBootstrapTask_={};sandbox.autoRefreshIfDue(30000);assert.equal(sandbox.calls,1);
 sandbox.adgbBootstrapTask_=null;sandbox.autoRefreshIfDue(30000);assert.equal(sandbox.calls,2);

 sandbox.lastAutoRefreshAt=0;sandbox.document.querySelector=()=>({});sandbox.autoRefreshIfDue(30000);assert.equal(sandbox.calls,2);
 sandbox.document.querySelector=()=>null;sandbox.autoRefreshIfDue(90000);assert.equal(sandbox.calls,3);
 assert(source.includes("autoRefreshIfDue(90000)"));
 console.log('V54 refresh deferral checks passed.');
 console.log('V40 background refresh checks passed.');
}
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
 case 'sessionCheck':return p.sessionToken==='synthetic-session'?ok({user:{role,username:'synthetic-operator',displayName:'Synthetic operator',userId:'test-user',officeId:'A'},access:{mode:'LOGIN_REQUIRED'}}):{ok:false,message:'Invalid synthetic session'};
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
 await ctx.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin===origin)return route.continue();if(url.hostname==='script.google.com'&&req.method()==='GET'&&url.searchParams.get('action')==='portalAccess'){const callback=url.searchParams.get('callback');assert(/^[a-zA-Z_$][\w$]*$/.test(callback||''));return route.fulfill({status:200,contentType:'text/javascript',body:callback+'('+JSON.stringify({ok:true,access:{mode:'LOGIN_REQUIRED'}})+');'});}if(url.hostname==='script.google.com'&&req.method()==='POST'){const payload=JSON.parse(new URLSearchParams(req.postData()||'').get('payload'));const result={...respond(payload),nonce:payload.nonce};return route.fulfill({status:200,contentType:'text/html',body:'<script>parent.postMessage('+JSON.stringify({source:'ADGB_PORTAL',data:result}).replace(/</g,'\\u003c')+', "*")</script>'});}return route.abort();});
 return {ctx,page,errors,requests,records,revoke:()=>revoked=true};
}
(async()=>{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true});try{
 const a=await fixture(browser,origin,'STAFF');
 await a.page.goto(origin+'/8cpc.html?view=projects');await a.page.locator('#pfProjectSelect option[value="test-project"]').waitFor({state:'attached'});
 assert.equal(await a.page.locator('#app .hero h2').textContent(),'ADG(B) Information Management Centre');assert(!(await a.page.locator('#stats').isVisible()));
 await a.page.locator('[data-ux21-launch]').click();await a.page.locator('#ux21-nav-search').fill('audit history');assert.equal(await a.page.locator('.ux21-results button').count(),1);await a.page.locator('#ux21-nav-search').press('Enter');assert(await a.page.locator('[data-v198-view="audit"]').isVisible());assert(!(await a.page.locator('.ux21-dialog').isVisible()));
 await a.page.locator('[data-v198-tab="overview"]').click();assert(await a.page.locator('[data-v198-view="overview"]').isVisible());
 await a.page.locator('#pfProjectSelect').selectOption('test-project');await a.page.locator('[data-v198-tab="entry"]').click();
 await a.page.locator('#pfForm [data-dyn="sanctioned"]').fill('20');await a.page.locator('#pfForm [data-dyn="position"]').fill('12');assert.equal(await a.page.locator('#pfForm [data-dyn="vacancy"]').inputValue(),'8');
 await a.page.locator('[data-v198-tab="records"]').click();assert(await a.page.locator('[data-v198-view="records"]').isVisible());await a.page.locator('[data-v198-tab="entry"]').click();assert.equal(await a.page.locator('#pfForm [data-dyn="position"]').inputValue(),'12');
 assert.equal(await a.page.locator('#projectsPanel [data-v198-tab]:visible').count(),9);await a.page.locator('[data-v198-tab="operations"]').click();await a.page.locator('[data-calendar]').click();await a.page.locator('[data-calendar-table]').getByText('Synthetic establishment return').waitFor();await a.page.locator('[data-op="bulk"]').click();await a.page.locator('[data-parent]').selectOption('A');await a.page.locator('[data-unit]').selectOption('HQ');await a.page.locator('[data-paste]').fill('sanctioned,position\n20,12');await a.page.locator('[data-preview]').click();await a.page.locator('[data-import]').click();await a.page.locator('[data-bulk-result]').getByText('synthetic-bulk').waitFor();assert.deepEqual(a.errors,[]);await a.ctx.close();
 const o=await fixture(browser,origin,'MAIN','OFFICE',true);await o.page.goto(origin+'/8cpc.html?view=projects');await o.page.locator('#pfProjectSelect option[value="test-project"]').waitFor({state:'attached'});await o.page.locator('[data-v198-tab="entry"]').waitFor({state:'visible'});assert.equal(await o.page.locator('#projectsPanel [data-v198-tab]:visible').count(),4);assert(!(await o.page.locator('[data-v198-tab="system"]').isVisible()));await o.page.locator('[data-ux21-launch]').click();await o.page.locator('#ux21-nav-search').fill('audit history');assert.equal(await o.page.locator('.ux21-results button').count(),0);await o.page.keyboard.press('Escape');assert(!(await o.page.locator('.ux21-dialog').isVisible()));assert.deepEqual(o.errors,[]);await o.ctx.close();
 const token='a'.repeat(32)+'.'+'b'.repeat(64);
 for(const kind of ['MAIN','STAFF']){
 const t=await fixture(browser,origin,kind,'ADMIN',true),p=t.page;
 await p.goto(origin+'/project-shared.html#'+token);await p.locator('#workspace').waitFor({state:'visible'});
 await p.locator('[data-tab="records"]').click();assert(!(await p.locator('#projectMIS').isVisible()));await p.locator('.ux21-report-details summary').click();assert(await p.locator('#projectMIS').isVisible());await p.locator('.ux21-report-details summary').click();await p.locator('[data-edit="test-r1"]').click();assert.equal(await p.locator('[data-key="vacancy"]').inputValue(),'2');
 await p.locator('[data-key="position"]').fill('9');assert.equal(await p.locator('[data-key="vacancy"]').inputValue(),'1');
 await p.locator('#save').click();await p.waitForFunction(()=>document.getElementById('message').textContent==='Project loaded.');assert.equal(t.records[0].data.vacancy,'1');assert.equal(t.records.length,2);
 await p.locator('[data-tab="records"]').click();assert.equal(await p.locator('[data-verify]').count(),kind==='MAIN'?1:0);
 await p.locator('[data-tab="compile"]').click();await p.locator('#download').waitFor({state:'visible'});await p.waitForFunction(()=>!document.getElementById('download').disabled);
 t.revoke();await p.locator('#refresh').click();await p.locator('#workspace').waitFor({state:'hidden'});await p.waitForFunction(()=>document.getElementById('message').textContent.includes('revoked'));assert.equal(await p.locator('#recordTable').textContent(),'');assert.equal(await p.locator('#compileTable').textContent(),'');assert.deepEqual(t.errors,[]);assert(t.requests.every(r=>r.projectToken===token));await t.ctx.close();
 }
 const h=await fixture(browser,origin,'STAFF','ADMIN');await h.page.goto(origin+'/index.html');await h.page.locator('[data-ux21-launch]').waitFor({state:'visible'});await h.page.locator('[data-ux21-wide]').click();assert(await h.page.locator('body').evaluate(el=>el.classList.contains('ux21-wide')));assert(!(await h.page.locator('.adgb-sidebar').isVisible()));await h.page.locator('[data-ux21-launch]').click();await h.page.locator('#ux21-nav-search').fill('project centre');assert(await h.page.locator('.ux21-results button').count()>=1);await h.page.keyboard.press('Escape');await h.page.locator('[data-ux21-wide]').click();assert(!(await h.page.locator('body').evaluate(el=>el.classList.contains('ux21-wide'))));
 // V42 rendered notice checks: actual page renderer and computed styles, synthetic data only.
 const noticeResult=await h.page.evaluate(()=>{
  const previous={connected:state.connected,feature:adgbFeatureEffective_,feed:adgbNoticeFeed_,token:adgbNoticeFeedToken_,links:adgbImportantLinks_.links,paused:adgbNoticePaused_.slice()};
  const strip=document.getElementById('adgbNoticeStrip'),a=document.getElementById('adgbNoticeTrack1'),b=document.getElementById('adgbNoticeTrack2');
  try{
   state.connected=true;adgbFeatureEffective_={notices:true};adgbNoticeFeedToken_=String(window.ADGB_AUTH?.token||'');adgbImportantLinks_.links=[];
   adgbNoticePaused_=[false,false];
   adgbNoticeFeed_={notices:[{lane:1,text:'Synthetic notice one'},{lane:2,text:'Synthetic notice two'}],lane1Mode:'moving',lane2Mode:'static',fontSize:19};
   adgbNoticeRenderStrip_();
   const two=!strip.hidden&&!a.parentElement.hidden&&!b.parentElement.hidden&&a.textContent.includes('Synthetic notice one')&&b.textContent.includes('Synthetic notice two');
   const moving=getComputedStyle(a).animationName==='adgbNoticeContinuous'&&parseFloat(getComputedStyle(a).animationDuration)>0;
   const stationary=getComputedStyle(b).animationName==='none';
   const font=getComputedStyle(a).fontSize==='19px';
   adgbNoticePaused_[0]=true;adgbNoticeRenderStrip_();const pause=getComputedStyle(a).animationPlayState==='paused';
   adgbNoticeFeed_.notices=[];adgbImportantLinks_.links=[{id:'test-link',title:'Synthetic website',url:'https://example.invalid/',noticeLane:2}];adgbNoticeRenderStrip_();
   const linkOnly=!strip.hidden&&a.parentElement.hidden&&!b.parentElement.hidden&&b.querySelector('a')?.textContent==='Synthetic website';
   adgbFeatureEffective_={notices:false};adgbNoticeRenderStrip_();const denied=strip.hidden&&!a.textContent&&!b.textContent;
   return {two,moving,stationary,font,pause,linkOnly,denied};
  }finally{
   state.connected=previous.connected;adgbFeatureEffective_=previous.feature;adgbNoticeFeed_=previous.feed;adgbNoticeFeedToken_=previous.token;adgbImportantLinks_.links=previous.links;adgbNoticePaused_=previous.paused;adgbNoticeLastRenderedKey_='';adgbNoticeRenderStrip_();
  }
 });
 assert.deepEqual(noticeResult,{two:true,moving:true,stationary:true,font:true,pause:true,linkOnly:true,denied:true});
 console.log('V42 rendered notice checks passed.');

 // V66: use the real renderer to verify notice sizing and pause controls.
 const noticeLayout=await h.page.evaluate(()=>{
  const prev={connected:state.connected,feature:adgbFeatureEffective_,feed:adgbNoticeFeed_,token:adgbNoticeFeedToken_,links:adgbImportantLinks_.links,paused:adgbNoticePaused_.slice()};
  const strip=document.getElementById('adgbNoticeStrip'),a=document.getElementById('adgbNoticeTrack1'),b=document.getElementById('adgbNoticeTrack2');
  try{
   state.connected=true;adgbFeatureEffective_={notices:true};adgbNoticeFeedToken_=String(window.ADGB_AUTH?.token||'');adgbImportantLinks_.links=[];adgbNoticePaused_=[false,false];
   adgbNoticeFeed_={notices:[{lane:1,text:'Large moving notice'},{lane:2,text:'A stationary notice with enough words to wrap when available space becomes limited.'}],lane1Mode:'moving',lane2Mode:'static',fontSize:24};
   adgbNoticeRenderStrip_();
   const moving=getComputedStyle(a).animationName==='adgbNoticeContinuous';
   const largeText=a.parentElement.getBoundingClientRect().height>=a.getBoundingClientRect().height;
   const stationary=getComputedStyle(b).animationName==='none';
   const staticPauseHidden=getComputedStyle(document.getElementById('adgbNoticePause2')).display==='none';
   const clones=[...a.querySelectorAll('[data-adgb-notice-copy]')];
   const decorativeCopies=clones.length>0&&clones.every(el=>el.getAttribute('aria-hidden')==='true');
   adgbNoticeFeed_.notices=[{lane:2,text:'Second lane only'}];adgbNoticeRenderStrip_();
   const single=!strip.hidden&&a.parentElement.hidden&&!b.parentElement.hidden;
   return {moving,largeText,stationary,staticPauseHidden,decorativeCopies,single};
  }finally{
   state.connected=prev.connected;adgbFeatureEffective_=prev.feature;adgbNoticeFeed_=prev.feed;adgbNoticeFeedToken_=prev.token;adgbImportantLinks_.links=prev.links;adgbNoticePaused_=prev.paused;adgbNoticeLastRenderedKey_='';adgbNoticeRenderStrip_();
  }
 });
 assert.deepEqual(noticeLayout,{moving:true,largeText:true,stationary:true,staticPauseHidden:true,decorativeCopies:true,single:true});
 console.log('V66 notice sizing, movement, static controls and accessible copies checks passed.');
 const designer=await h.page.evaluate(()=>{
  const source=document.getElementById('adgbNoticeText'),lane=document.getElementById('adgbNoticeLane'),old=source.value,oldLane=lane.value;
  try{
   source.value='First';lane.value='1';adgbRichRenderEditor_(true);
   const rows=[...document.querySelectorAll('#adgbRichNoticeLines .adgb-rich-line')];
   rows[0].querySelector('[data-rich-fg]').value='#003366';rows[0].querySelector('[data-rich-bg]').value='#fff7cc';
   rows[1].querySelector('input[type=text]').value='Second';rows[1].querySelector('[data-rich-fg]').value='#06634d';rows[1].querySelector('[data-rich-bg]').value='#e8f2ff';
   adgbRichCompile_();
   const saved=source.value==='[#003366/#fff7cc]First\n[#06634d/#e8f2ff]Second';
   const labels=rows.map(r=>r.querySelector('[data-rich-lane]').textContent).join('|');
   rows[0].querySelector('[data-rich-bg]').value='';adgbRichCompile_();
   const removed=source.value.startsWith('[#003366/-]First');
   source.value='Replacement';adgbRichRenderEditor_();
   const reload=document.querySelector('#adgbRichNoticeLines input[type=text]').value==='Replacement';
   const readable=adgbRichTextNode_({text:'Test',color:'#ffffff',bg:'none'},'#ffffff','#ffffff').style.color!=='rgb(255, 255, 255)';
   return {saved,labels,removed,reload,readable};
  }finally{source.value=old;lane.value=oldLane;adgbRichRenderEditor_();}
 });
 assert.deepEqual(designer,{saved:true,labels:'Message 1 · Line 1|Message 2 · Line 2',removed:true,reload:true,readable:true});
 console.log('V80 independent notice colour and highlight designer checks passed.');
 const laneAppearance=await h.page.evaluate(()=>{
  const style={backgroundColor:'#fff7cc',textColor:'#bd1726',laneStyles:[{backgroundColor:'#123653',textColor:'#ffffff'},{backgroundColor:'#e8f2ff',textColor:'#003366'}]};
  const rows=[0,1].map(i=>adgbNoticeLaneResolved_(style,i));
  const inherited=adgbNoticeLaneResolved_({backgroundColor:'#ffffff',textColor:'#003366'},0);
  const readable=adgbNoticeLaneResolved_({backgroundColor:'#ffffff',textColor:'#ffffff'},0);
  return {rows,inherited,readable};
 });
 assert.deepEqual(laneAppearance.rows,[{backgroundColor:'#123653',textColor:'#ffffff'},{backgroundColor:'#e8f2ff',textColor:'#003366'}]);
 assert.equal(laneAppearance.inherited.textColor,'#003366');assert.equal(laneAppearance.readable.textColor,'#111827');
 console.log('V81 independent row colours and legacy inheritance checks passed.');
 const noticeStudio=await h.page.evaluate(()=>{
  const root=document.getElementById('adgbNoticeAdmin'),oldPane=adgbNoticeStudioPane_;
  const visible=()=>[...root.querySelectorAll('[data-notice-studio-pane]')].filter(x=>!x.hidden).map(x=>x.dataset.noticeStudioPane);
  try{
   adgbNoticeStudioShow_('list');const list=visible();
   adgbNoticeStudioShow_('compose');const compose=visible();
   adgbNoticeStudioShow_('appearance');const appearance=visible();
   return {list,compose,appearance,oneNew:root.querySelectorAll('#adgbNoticeNew').length===1,noDuplicateNew:root.querySelectorAll('[data-notice-new-lane]').length===0,oneEditor:root.querySelectorAll('#adgbRichNoticeLines').length===1,rawHidden:root.querySelector('#adgbNoticeText').hidden,uniqueSettings:root.querySelectorAll('#adgbNoticeSaveSettings').length===1};
  }finally{adgbNoticeStudioShow_(oldPane);}
 });
 assert.deepEqual(noticeStudio,{list:['list'],compose:['compose'],appearance:['appearance'],oneNew:true,noDuplicateNew:true,oneEditor:true,rawHidden:true,uniqueSettings:true});
 console.log('V82 notice studio single editor and exclusive panes checks passed.');
 const noticeLocation=await h.page.evaluate(()=>{
  const workspace=document.getElementById('adgbNoticeAdmin'),control=document.getElementById('adgbControlPanel'),entry=document.querySelector('.adgb-side-nav [data-adgb-nav="notices"]');
  return {standalone:!control.contains(workspace)&&workspace.classList.contains('adgb-insights-panel'),oneEntry:document.querySelectorAll('.adgb-side-nav [data-adgb-nav="notices"]').length===1,initialHidden:workspace.hidden,adminOnlyMarkup:entry.hasAttribute('data-adgb-notice-entry'),oldToggleGone:!document.getElementById('adgbNoticePanelToggle'),singleEditor:document.querySelectorAll('#adgbNoticeText').length===1};
 });
 assert.deepEqual(noticeLocation,{standalone:true,oneEntry:true,initialHidden:true,adminOnlyMarkup:true,oldToggleGone:true,singleEditor:true});
 console.log('Dedicated Noticeboard sidebar workspace checks passed.');
 const dedicated=await h.page.evaluate(()=>{
  const root=document.getElementById('adgbControlPanel');
  const original=document.body.dataset.adgbWorkspace;
  const notice=document.getElementById('adgbNoticeAdmin'),control=document.getElementById('adgbControlPanel');
  const oldFeature=adgbFeatureEffective_,oldView=adgbInsightsView;
  adgbFeatureEffective_={...oldFeature,notices:false};
  const denied=!adgbMasterWorkspace_('notices');
  adgbNoticeAdminShow_();const hidden=notice.hidden;
  adgbFeatureEffective_={...oldFeature,notices:true};
  const allowed=adgbMasterWorkspace_('notices');
  adgbInsightsView='notices';adgbNoticeAdminShow_();
  const matrixHidden=document.getElementById('matrixTitle').getClientRects().length===0;
  const visibleNotice=!notice.hidden&&notice.getClientRects().length>0;
  adgbFeatureEffective_=oldFeature;adgbInsightsView=oldView;notice.hidden=true;
  const visible=()=>[...root.querySelectorAll('[data-master-settings-pane]')].filter(x=>!x.hidden).map(x=>x.dataset.masterSettingsPane);
  adgbMasterSettingsTab_('configuration');const config=visible();adgbMasterSettingsTab_('permissions');const permissions=visible();adgbMasterSettingsTab_('overview');const overview=visible();adgbMasterSettingsTab_('configuration');
  const siblings=notice.parentElement===control.parentElement&&control.parentElement.matches('main.page');
  if(original)document.body.dataset.adgbWorkspace=original;else delete document.body.dataset.adgbWorkspace;
  return {denied,hidden,allowed,matrixHidden,visibleNotice,config,permissions,overview,siblings};
 });
 assert.deepEqual(dedicated,{denied:true,hidden:true,allowed:true,matrixHidden:true,visibleNotice:true,config:['configuration'],permissions:['permissions'],overview:['overview'],siblings:true});
 console.log('Master workspace isolation, unauthorised access and settings tabs checks passed.');
 const master=require('../master-reporting-v1.js');
 const rows=[{office:'A',officeId:'A',subject:'Audit',kind:'MONTHLY',dueDate:'2026-12-06',submitted:false},{office:'A',officeId:'A',subject:'Pension',kind:'MONTHLY',dueDate:'2026-12-07',submitted:false},{office:'B',officeId:'B',subject:'Future',kind:'ANNUAL',dueDate:'2026-12-09',submitted:false},{office:'B',officeId:'B',subject:'Wrong',kind:'ANNUAL',dueDate:'2026-02-30',submitted:false},{office:'B',officeId:'B',subject:'Undated',kind:'ANNUAL',submitted:false},{office:'B',officeId:'B',subject:'Closed',kind:'MONTHLY',submissionClosed:true,submitted:false},{office:'A',officeId:'A',subject:'Done',kind:'MONTHLY',submitted:true,submittedAt:'2026-12-07T05:00:00Z'}];
 const mm=master.model(rows,'2026-12-07');
 assert.deepEqual([mm.total,mm.submitted,mm.open,mm.closed,mm.overdue,mm.today,mm.upcoming,mm.verify,mm.undated],[7,1,5,1,1,1,1,1,1]);
 assert.equal(mm.calendar.length,3);assert.equal(mm.exceptions.length,2);assert.equal(mm.offices.find(x=>x.id==='A').byKind.MONTHLY,2);
 assert(master.reminder(mm,'A','December','2026-12-07').includes('Audit'));assert(!master.reminder(mm,'A','December','2026-12-07').includes('Future'));
 assert(master.brief(mm,'December','2026-12-07').includes('Closed without submission: 1'));
 assert.equal(master.model(rows,'2026-02-30').total,0);
 console.log('Master reporting intelligence: closed positions, valid dates, metadata and draft scope verified.');
 const compatibility=await h.page.evaluate(()=>{
   const transparent=adgbNoticeLaneResolved_({backgroundColor:'#fff7cc',textColor:'#003366',laneStyles:[{backgroundColor:'transparent',textColor:'#003366'}]},0);
   return {transparent:transparent.backgroundColor,capabilityButton:document.querySelectorAll('#adgbMasterBackendCheck').length,modeSupport:document.querySelectorAll('#adgbNoticeModeSupport').length};
 });
 assert.deepEqual(compatibility,{transparent:'transparent',capabilityButton:1,modeSupport:1});
 console.log('Master backend compatibility control and transparent row checks passed.');
 const workspacePrefs=await h.page.evaluate(()=>{
  const api=window.ADGBDisplayPreferences,old=api.get();
  const panels=['v22CpcDetails','v22OfficeProgress','v22Activity'],oldOpen=panels.map(id=>document.getElementById(id).open);
  try{
   api.set({...old,sidebar:'icons',rememberPanels:true,panels:['v22OfficeProgress','invalid-id']});
   const p=api.get(),labels=[...document.querySelectorAll('.adgb-side-nav .adgb-nav-item')].every(x=>!!x.getAttribute('aria-label'));
   const icons=document.body.classList.contains('adgb-sidebar-icons')&&!document.body.classList.contains('ux21-wide');
   const sections=panels.filter(id=>document.getElementById(id).open);
   api.set({...old,sidebar:'collapsed'});const hidden=document.body.classList.contains('ux21-wide')&&!document.body.classList.contains('adgb-sidebar-icons');
   return {icons,hidden,labels,sections,validated:p.panels};
  }finally{api.set(old);panels.forEach((id,i)=>{document.getElementById(id).open=oldOpen[i];});}
 });
 assert.deepEqual(workspacePrefs,{icons:true,hidden:true,labels:true,sections:['v22OfficeProgress'],validated:['v22OfficeProgress']});
 console.log('Master sidebar modes, accessible labels and remembered dashboard sections checks passed.');
 const scrutiny=require('../master-review-v1.js');
 const reviewRows=[{key:'a',status:'RECEIVED',reviewable:true},{key:'b',status:'ACCEPTED',reviewable:true},{key:'c',status:'RECEIVED',reviewable:false}];
 assert(scrutiny.eligible(reviewRows,['a'],'ACCEPTED'));
 assert(scrutiny.eligible(reviewRows,['a','b'],'UNDER_SCRUTINY'));
 assert(!scrutiny.eligible(reviewRows,['a','b'],'COMPILED'));
 assert(!scrutiny.eligible(reviewRows,['c'],'ACCEPTED'));
 assert(!scrutiny.eligible(reviewRows,['missing'],'ACCEPTED'));
 assert(!scrutiny.eligible(reviewRows,[],'ACCEPTED'));
 assert.equal(await h.page.locator('#adgbRegisterPanel #adgbMasterScrutiny').count(),1);
 console.log('Master scrutiny selection, transition and workspace placement tests passed.');
 const masterTC=require('../master-templates-calendar-v1.js');
 const combined=masterTC.combine([{date:'2026-12-06',count:3,subjects:2}],[{title:'Project A',dueDate:'2026-12-06',status:'ACTIVE'},{title:'Invalid date',dueDate:'2026-02-30',status:'DRAFT'},{title:'Unset',dueDate:'',status:'ACTIVE'}],'2026-12-07');
 assert.equal(combined.length,4);
 assert(combined.some(x=>x.source==='Regular reports'&&x.state==='Overdue'));
 assert(combined.some(x=>x.source==='Collection project'&&x.state==='ACTIVE · Date passed'));
 assert(combined.some(x=>x.state==='DRAFT · Verify date'&&!x.date));
 const source={schema:{name:'Old',orgId:'O1',frequency:'MONTHLY',officeIds:['A'],sections:[{key:'s',title:'Return',fields:[{key:'n',label:'Total',type:'INTEGER',required:true,aggregation:'SUM'}]}]},records:['never copy']};
 const scopes=[{id:'O2',kind:'ORG'},{id:'B',kind:'OFFICE',orgId:'O2'},{id:'C',kind:'OFFICE',orgId:'O1'}];
 const clone=masterTC.cloneSchema(source,'New','O2',['B'],'ANNUAL',scopes);
 assert.deepEqual(Object.keys(clone),['name','orgId','frequency','officeIds','sections']);
 assert.deepEqual(clone.sections,source.schema.sections);assert.notEqual(clone.sections,source.schema.sections);
 assert.throws(()=>masterTC.cloneSchema(source,'New','O2',['C'],'ANNUAL',scopes));
 assert.equal(await h.page.locator('#adgbControlPanel [data-master-settings-tab="templates"]').count(),1);
 console.log('Master unified deadline classification and scoped template copying checks passed.');
 const themes=await h.page.evaluate(()=>{
   const original={backgroundColor:'#ffffff',textColor:'#111827',lane1Speed:3,lane2Speed:7,lane2Delay:12,showPending:true,pendingOfficeIds:['A'],fontSize:19,fontWeight:700};
   const both=adgbNoticeThemeSettings_(original,'classic',true),shared=adgbNoticeThemeSettings_(original,'classic',false);
   return {count:document.querySelectorAll('#adgbNoticeThemes button').length,unchanged:original.backgroundColor==='#ffffff',preserved:both.lane1Speed===3&&both.lane2Speed===7&&both.lane2Delay===12&&both.showPending&&both.pendingOfficeIds[0]==='A'&&both.fontSize===19&&both.fontWeight===700,paired:adgbNoticeLaneResolved_(both,1).backgroundColor==='#e8f2ff',shared:adgbNoticeLaneResolved_(shared,1).backgroundColor==='#fff7cc'&&!('laneStyles' in shared),contrast:adgbNoticeThemes_.every(x=>[0,1].every(i=>{const style=adgbNoticeLaneResolved_(adgbNoticeThemeSettings_(original,x.id,true),i);return adgbNoticeContrast_(style.textColor,style.backgroundColor)>=4.5;})),unknown:adgbNoticeThemeSettings_(original,'not-a-theme',true)===null};
 });
 assert.deepEqual(themes,{count:6,unchanged:true,preserved:true,paired:true,shared:true,contrast:true,unknown:true});
 console.log('V83 colour themes, legacy compatibility and settings preservation checks passed.');
 const finalNotice=await h.page.evaluate(()=>{
  const now='2026-12-07T10:00',item={id:'synthetic',text:'Message',lane:2,target:'ALL',start:'2026-12-01T00:00',end:'2026-12-08T10:00',enabled:true,updatedAt:'old'};
  const disabled=adgbNoticeQuickPayload_(item,'toggle',now),extended=adgbNoticeQuickPayload_(item,'extend',now);
  const expired={...item,end:'2026-12-07T10:00'},bad={...item,end:'2026-02-30T10:00'};
  let rejected=false;try{adgbNoticeQuickPayload_({...expired,enabled:false},'toggle',now);}catch{rejected=true;}
  return {disabled:disabled.enabled===false,extended:extended.end==='2026-12-15T10:00',preserved:extended.id===item.id&&extended.text===item.text&&extended.lane===2&&extended.target==='ALL'&&extended.start===item.start&&item.enabled===true,expired:adgbNoticeCleanupEligible_(expired,now),activeExcluded:!adgbNoticeCleanupEligible_(item,now),invalidExcluded:!adgbNoticeCleanupEligible_(bad,now),rejected,both:adgbNoticeLaneMatches_(item,'all')&&!adgbNoticeLaneMatches_(item,'1'),changed:adgbNoticeRecordKey_(item)!==adgbNoticeRecordKey_({...item,updatedAt:'new'}),singleCleanup:document.querySelectorAll('#adgbNoticeCleanup').length===1};
 });
 assert.deepEqual(finalNotice,{disabled:true,extended:true,preserved:true,expired:true,activeExcluded:true,invalidExcluded:true,rejected:true,both:true,changed:true,singleCleanup:true});
 console.log('Consolidated notice studio: safe quick actions, expired-only cleanup and stale-record checks passed.');

 // V67: exercise actual office filtering and pending aggregation without live writes.
 const optimisation=await h.page.evaluate(()=>{
  const saved={offices:state.offices,officeFilter:state.officeFilter,connected:state.connected,feature:adgbFeatureEffective_,feed:adgbNoticeFeed_,token:adgbNoticeFeedToken_,links:adgbImportantLinks_.links,register:adgbRegisterData};
  const select=document.getElementById('officeFilter');
  try{
   state.offices=[{id:'test-a',name:'Test Office A'},{id:'test-b',name:'Test Office B'}];state.officeFilter='test-a';
   populateOfficeFilter();const first=select.options[1];populateOfficeFilter();
   const stable=first===select.options[1]&&select.value==='test-a';
   state.offices=[{id:'test-b',name:'Renamed Office B'}];populateOfficeFilter();
   const changed=select.options.length===2&&select.options[1].text==='Renamed Office B'&&select.value===''&&state.officeFilter==='';
   state.connected=true;adgbFeatureEffective_={notices:true};adgbNoticeFeedToken_=String(window.ADGB_AUTH?.token||'');adgbImportantLinks_.links=[];
   let calls=0;
   adgbRegisterData=()=>{calls++;return [{officeId:'test-b',submitted:false,dueDate:'2000-01-01'},{officeId:'test-b',submitted:true,dueDate:'2000-01-01'},{officeId:'test-b',submitted:false,dueDate:''},{officeId:'other',submitted:false,dueDate:'2000-01-01'}];};
   adgbNoticeFeed_={notices:[{lane:2,text:'Test'}],pendingOfficeIds:[],lane1Mode:'static',lane2Mode:'static'};
   adgbNoticeRenderStrip_();const emptySkipped=calls===0;
   adgbNoticeFeed_.pendingOfficeIds=['test-b','missing'];adgbNoticeRenderStrip_();
   const counts=calls===1&&document.getElementById('adgbNoticeTrack1').textContent.includes('Renamed Office B: 2 pending reports (1 overdue).');
   return {stable,changed,emptySkipped,counts};
  }finally{
   state.offices=saved.offices;state.officeFilter=saved.officeFilter;state.connected=saved.connected;adgbFeatureEffective_=saved.feature;adgbNoticeFeed_=saved.feed;adgbNoticeFeedToken_=saved.token;adgbImportantLinks_.links=saved.links;adgbRegisterData=saved.register;populateOfficeFilter();adgbNoticeLastRenderedKey_='';adgbNoticeRenderStrip_();
  }
 });
 assert.deepEqual(optimisation,{stable:true,changed:true,emptySkipped:true,counts:true});
 console.log('V67 unchanged office controls and single-pass notice aggregation checks passed.');

 const priorities=await h.page.evaluate(()=>{
  const saved={connected:state.connected,offices:state.offices,view:adgbInsightsView,register:adgbRegisterData};
  const office=document.getElementById('adgbActionOffice'),priority=document.getElementById('adgbActionPriority'),search=document.getElementById('adgbActionSearch'),sort=document.getElementById('adgbActionSort');
  const controls=[office.value,priority.value,search.value,sort.value];
  try{
   state.connected=true;state.offices=[{id:'a',name:'Office A'},{id:'b',name:'Office B'}];adgbInsightsView='actions';
   office.value='';priority.value='all';search.value='';sort.value='urgent';
   const today=adgbTodayIST();
   const row=(id,subject,extra)=>({officeId:id,office:id==='a'?'Office A':'Office B',subject,kind:'MONTHLY',dueDate:'',deadlineReview:false,submitted:false,...extra});
   adgbRegisterData=()=>[row('a','Today',{dueDate:today}),row('b','Late',{dueDate:'2000-01-01'}),row('b','Closed',{submissionClosed:true,dueDate:'2000-01-01'}),row('a','Submitted',{submitted:true}),row('a','Review',{deadlineReview:true}),row('a','Undated',{}),row('a','Upcoming',{dueDate:'2099-01-01'})];
   adgbRenderActions_();
   const groups=[...document.querySelectorAll('#adgbActionSummary [data-priority]')];
   const counts=groups.map(x=>[x.dataset.priority,Number(x.querySelector('strong').textContent)]);
   const ranked=document.querySelector('#adgbActionOfficeBreakdown button')?.dataset.actionOffice==='b';
   const excluded=adgbActionVisible_.length===5&&!adgbActionVisible_.some(x=>x.subject==='Closed'||x.subject==='Submitted');
   const invalid=adgbDeadlineForSubject({urgent:true,urgentDueDate:'2026-02-30'}).review===true&&adgbV68ValidDate_('2024-02-29')&&!adgbV68ValidDate_('2026-02-29');
   priority.value='review';adgbRenderActions_();const review=adgbActionVisible_.length===1&&adgbActionVisible_[0].subject==='Review';
   state.connected=false;adgbRenderActions_();const disconnected=adgbActionVisible_.length===0&&document.getElementById('adgbActionCount').textContent.includes('unavailable');
   return {counts,ranked,excluded,invalid,review,disconnected};
  }finally{
   state.connected=saved.connected;state.offices=saved.offices;adgbRegisterData=saved.register;adgbInsightsView=saved.view;
   [office,priority,search,sort].forEach((el,i)=>el.value=controls[i]);adgbRefreshInsights();
  }
 });
 assert.deepEqual(priorities,{counts:[['all',5],['overdue',1],['today',1],['upcoming',1],['review',1],['undated',1]],ranked:true,excluded:true,invalid:true,review:true,disconnected:true});
 console.log('V68 actionable priority counts, office ranking, date validation and offline guards passed.');

 // V70: verified vs retained snapshots must not be confused with fresh exports.
 const verification=await h.page.evaluate(()=>{
  const saved={connected:state.connected,verified:adgbV70SnapshotVerified_,scope:adgbV75SnapshotScope_,feature:adgbFeatureEffective_,view:adgbInsightsView,register:adgbRegisterData};
  try{
   state.connected=true;adgbV70SnapshotVerified_=true;adgbV75SnapshotScope_=adgbV40Scope_();adgbFeatureEffective_={reportsPrint:true};
   const verified=adgbV70ExportReady_();
   adgbV75SnapshotScope_='different-test-session';const scopeBlocked=!adgbV70ExportReady_();adgbV75SnapshotScope_=adgbV40Scope_();
   adgbFeatureEffective_={reportsPrint:false};const policyBlocked=!adgbV70ExportReady_();adgbFeatureEffective_={reportsPrint:true};
   adgbV70SnapshotVerified_=false;const retainedBlocked=!adgbV70ExportReady_();
   adgbInsightsView='actions';adgbRegisterData=()=>[];
   adgbRenderActions_();
   const retainedWarning=document.getElementById('adgbActionCount').textContent.includes('Last confirmed snapshot');
   const controlsHidden=['adgbActionPrint','adgbActionCsv'].every(id=>document.getElementById(id).classList.contains('hidden'));
   state.connected=false;adgbRenderActions_();
   const unknown=[...document.querySelectorAll('#adgbActionSummary strong')].every(el=>el.textContent==='—')&&document.getElementById('adgbActionOfficeBreakdown').children.length===0;
   const offlineMessage=document.getElementById('adgbActionRows').textContent.includes('not been verified');
   return {verified,scopeBlocked,policyBlocked,retainedBlocked,retainedWarning,controlsHidden,unknown,offlineMessage};
  }finally{state.connected=saved.connected;adgbV70SnapshotVerified_=saved.verified;adgbV75SnapshotScope_=saved.scope;adgbFeatureEffective_=saved.feature;adgbInsightsView=saved.view;adgbRegisterData=saved.register;adgbRefreshInsights();}
 });
 assert.deepEqual(verification,{verified:true,scopeBlocked:true,policyBlocked:true,retainedBlocked:true,retainedWarning:true,controlsHidden:true,unknown:true,offlineMessage:true});
 console.log('V70 verified export gate and unverified display checks passed.');

 const management=await h.page.evaluate(()=>{
  const control=document.querySelector('[data-adgb-control-entry]'),advanced=document.getElementById('adgbAdvancedNav'),more=document.getElementById('adgbMoreTools');
  const previous=more.getAttribute('aria-expanded')==='true';
  try{
   adgbSetMoreTools_(false);adgbAdminNavRefresh_();
   return {settingsOutside:!advanced.contains(control),remainsCollapsed:advanced.hidden&&more.getAttribute('aria-expanded')==='false',officeLink:!!document.querySelector('#adgbV72ManagementLinks a[href="./office-directory.html"]'),projectLink:!!document.querySelector('#adgbV72ManagementLinks a[href="./information-projects.html"]'),changedOnly:!!document.getElementById('adgbControlChangedOnly'),uniqueSettings:document.querySelectorAll('[data-adgb-control-entry]').length===1};
  }finally{adgbSetMoreTools_(previous);}
 });
 assert.deepEqual(management,{settingsOutside:true,remainsCollapsed:true,officeLink:true,projectLink:true,changedOnly:true,uniqueSettings:true});
 console.log('V71–V75 settings navigation, office/project shortcuts, session export guards and controls checked.');

 const health=await h.page.evaluate(()=>{
   const ids=['adgbHealthSummary','adgbHealthOffices','adgbHealthChecks','adgbHealthMessage'];
   const nodes=ids.map(id=>document.getElementById(id)),old=nodes.map(el=>el.innerHTML);
   const button=document.getElementById('adgbHealthRefresh'),disabled=button.disabled;
   try{
     nodes.forEach(el=>el.textContent='Synthetic previous session information');
     button.disabled=true;const previous=adgbV77HealthRequest_;
     adgbV77ResetHealth_();
     return {cleared:nodes.slice(0,3).every(el=>!el.textContent),invalidated:adgbV77HealthRequest_===previous+1,ready:!button.disabled,placeholder:nodes[3].textContent.includes('Check live status'),recovery:!!document.querySelector('#adgbHealthPanel a[href="./reporting-guide-v20.html"]')};
   }finally{nodes.forEach((el,i)=>el.innerHTML=old[i]);button.disabled=disabled;}
 });
 assert.deepEqual(health,{cleared:true,invalidated:true,ready:true,placeholder:true,recovery:true});
 console.log('V77 health snapshot reset and recovery navigation checks passed.');






 // V51: isolated responsive control and spacing checks; no real data.
 const compact=await browser.newPage({viewport:{width:390,height:844}});
 try{
  await compact.setContent('<body class="v22-home v25-ready"><div class="adgb-heading-tools"><button class="v38-launch">Desktop pending</button></div><div class="v25-report-tools"><button class="v38-launch">Mobile pending</button></div><div class="v22-page-title"><h1>Regular reports</h1><p>Intro</p></div><div class="stats-grid"><div class="stat-card">Count</div></div></body>');
  await compact.addStyleTag({content:fs.readFileSync(path.join(base,'workspace-v26.css'),'utf8')});
  const desktop=compact.locator('.adgb-heading-tools .v38-launch'),mobile=compact.locator('.v25-report-tools .v38-launch');
  assert(!(await desktop.isVisible()));assert(await mobile.isVisible());
  await mobile.evaluate(el=>el.hidden=true);assert(await desktop.isVisible());assert(!(await mobile.isVisible()));
  await mobile.evaluate(el=>el.hidden=false);
  await compact.setViewportSize({width:1440,height:900});
  assert(await desktop.isVisible());assert(!(await compact.locator('.v22-page-title p').isVisible()));
  assert.equal(await compact.locator('.stat-card').evaluate(el=>getComputedStyle(el).minHeight),'62px');
  await compact.locator('body').evaluate(el=>el.classList.add('v22-comfortable'));
  assert(await compact.locator('.v22-page-title p').isVisible());
  assert.notEqual(await compact.locator('.stat-card').evaluate(el=>getComputedStyle(el).minHeight),'62px');
 }finally{await compact.close();}
 console.log('V51 compact responsive controls passed.');
 const v60=await browser.newPage({viewport:{width:1440,height:900}});
 try{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const css=html.match(/<style id="adgb-matrix-refinement-v60">([\s\S]*?)<\/style>/)?.[1];assert(css);
  await v60.setContent('<body class="v22-home"><div class="adgb-shell"><aside class="adgb-sidebar"><nav class="adgb-side-nav"><a class="v22-workspace-label">ADG Bengaluru<small>Organisation directory</small></a><div class="v22-bottom-links"><a>Help</a></div></nav></aside><main class="adgb-primary-column"><div id="matrixContent"><div class="table-wrap" style="width:1000px"><table class="adgb-matrix-public" style="border-collapse:collapse"><thead><tr><th>Subject</th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th></tr></thead><tbody><tr class="time-bound-subject-row"><th><span class="subject-title-main">Report subject</span><span class="time-bound-chip review-date">Verify date</span></th><td class="pending-cell" style="box-shadow:inset 4px 0 0 purple!important"><button class="upload-button">Upload</button></td><td></td><td></td><td></td><td></td></tr></tbody></table></div></div></main></div></body>');
  await v60.addStyleTag({content:css});
  const metrics=await v60.evaluate(()=>{const table=document.querySelector('table'),th=table.querySelector('th'),cell=table.querySelector('.pending-cell'),button=cell.querySelector('button');return {ratio:th.getBoundingClientRect().width/table.getBoundingClientRect().width,button:getComputedStyle(button).color,bg:getComputedStyle(cell).backgroundColor,weight:getComputedStyle(document.querySelector('.subject-title-main')).fontWeight};});
  assert(metrics.ratio>=0.39&&metrics.ratio<=0.41);assert.equal(metrics.button,'rgb(39, 87, 123)');assert.equal(metrics.bg,'rgb(255, 255, 255)');assert.equal(metrics.weight,'600');
  await v60.emulateMedia({media:'print'});assert.notEqual(await v60.locator('.upload-button').evaluate(el=>getComputedStyle(el).color),'rgb(39, 87, 123)');
 }finally{await v60.close();}
 console.log('V60 matrix visual refinement checks passed.');
 const widthPage=await browser.newPage({viewport:{width:1440,height:900}});
 try{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const script=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes("adgb.subjectWidth.v61"));assert(script);
  await widthPage.route('https://width-test.invalid/',route=>route.fulfill({contentType:'text/html',body:'<html><body><select id="adgbSubjectWidth"><option value="32">Compact</option><option value="40">Balanced</option><option value="48">Wide</option></select></body></html>'}));
  await widthPage.goto('https://width-test.invalid/');
  await widthPage.addScriptTag({content:script});
  const width=()=>widthPage.evaluate(()=>document.documentElement.style.getPropertyValue('--adgb-subject-width'));
  assert.equal(await width(),'40%');
  await widthPage.selectOption('#adgbSubjectWidth','48');assert.equal(await width(),'48%');
  await widthPage.reload();await widthPage.addScriptTag({content:script});assert.equal(await width(),'48%');
  await widthPage.evaluate(()=>localStorage.setItem('adgb.subjectWidth.v61','invalid'));
  await widthPage.reload();await widthPage.addScriptTag({content:script});assert.equal(await width(),'40%');
  await widthPage.selectOption('#adgbSubjectWidth','32');assert.equal(await width(),'32%');
 }finally{await widthPage.close();}
 console.log('V61 subject width preference checks passed.');
 const toolbarPage=await browser.newPage({viewport:{width:1440,height:900}});
 try{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const css=html.match(/<style id="adgb-v62-toolbar-layout">([\s\S]*?)<\/style>/)?.[1];assert(css);
  assert.equal((html.match(/id="v22ClearFilters"/g)||[]).length,1);
  const start=html.indexOf('id="v25FilterArea"'),end=html.indexOf('id="resultCount"',start);
  assert(html.slice(start,end).includes('id="v22ClearFilters"'));
  await toolbarPage.setContent('<body class="v22-home"><div class="adgb-shell"><section class="matrix-section"><div id="v25FilterArea"><div class="filter-buttons">Status</div><div class="adgb-kind-filter">Type</div><div class="tool-fields"><label class="tool-field"><input id="subjectSearch"></label><button id="v22ClearFilters">Clear filters</button></div></div></section></div></body>');
  await toolbarPage.addStyleTag({content:css});
  const grid=toolbarPage.locator('#v25FilterArea');
  assert.equal(await grid.evaluate(el=>getComputedStyle(el).display),'grid');
  assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
  await toolbarPage.setViewportSize({width:900,height:800});
  assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
  await toolbarPage.setViewportSize({width:390,height:844});
  assert.equal(await toolbarPage.locator('#v22ClearFilters').evaluate(el=>getComputedStyle(el).minHeight),'40px');
 }finally{await toolbarPage.close();}
 console.log('V62 responsive toolbar checks passed.');

 const responsivePage=await browser.newPage({viewport:{width:1440,height:900}});
 try{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const css62=html.match(/<style id="adgb-v62-toolbar-layout">([\s\S]*?)<\/style>/)?.[1];
  const css63=html.match(/<style id="adgb-v63-responsive">([\s\S]*?)<\/style>/)?.[1];assert(css62&&css63);
  await responsivePage.setContent('<body class="v22-home"><div class="adgb-shell"><div class="adgb-dashboard-grid" style="display:grid;grid-template-columns:1fr 225px"><section class="matrix-section" style="width:700px"><div id="v25FilterArea"><div class="filter-buttons"><button class="filter-button">All</button></div><div class="adgb-kind-filter"><button>Monthly</button></div><div class="tool-fields"><label class="tool-field"><input id="subjectSearch"></label><button id="v22ClearFilters">Clear filters</button></div></div></section><aside class="adgb-right-panel"></aside></div></div></body>');
  await responsivePage.addStyleTag({content:css62+'\n'+css63});
  const toolbar=responsivePage.locator('#v25FilterArea');
  const columns=()=>toolbar.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert.equal(await columns(),1,'narrow matrix uses stacked filters even on wide desktop');
  await responsivePage.locator('.matrix-section').evaluate(el=>el.style.width='920px');
  assert.equal(await columns(),2,'wide matrix uses two columns');
  await responsivePage.setViewportSize({width:1280,height:800});
  const dashboard=responsivePage.locator('.adgb-dashboard-grid');
  assert.equal(await dashboard.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1,'laptop prioritises matrix');
  await responsivePage.locator('.adgb-shell').evaluate(el=>el.classList.add('matrix-expanded'));
  assert.equal(await dashboard.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2,'V63 does not override existing expanded-mode rules');
  await responsivePage.setViewportSize({width:390,height:844});
  await responsivePage.locator('.matrix-section').evaluate(el=>el.style.width='360px');
  assert.equal(await responsivePage.locator('#subjectSearch').evaluate(el=>getComputedStyle(el).fontSize),'16px');
  assert.equal(await responsivePage.locator('#v22ClearFilters').evaluate(el=>getComputedStyle(el).minHeight),'44px');
  await responsivePage.emulateMedia({media:'print'});
  assert.notEqual(await responsivePage.locator('#v22ClearFilters').evaluate(el=>getComputedStyle(el).minHeight),'44px');
 }finally{await responsivePage.close();}
 console.log('V63 container-width, laptop layout, mobile touch and print isolation checks passed.');
 const compactMatrix=await browser.newPage({viewport:{width:1440,height:900}});
 try{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const css=html.match(/<style id="adgb-compact-report-toolbar">([\s\S]*?)<\/style>/)?.[1];assert(css);
  const section=html.slice(html.indexOf('<section class="matrix-section"'),html.indexOf('id="matrixContent"'));
  await compactMatrix.setContent('<body class="v22-home"><div class="adgb-shell">'+section+'</div></section></div></body>');
  await compactMatrix.addStyleTag({content:'.matrix-section{container-type:inline-size;container-name:adgb-report-area;width:980px}.adgb-kind-filter,.filter-buttons{display:flex}.hidden{display:none!important}'+css});
  const grid=compactMatrix.locator('#v25FilterArea'),types=compactMatrix.locator('.adgb-kind-filter'),status=compactMatrix.locator('.filter-buttons');
  assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateAreas),'"types status" "fields fields"');
  assert(Math.abs((await types.boundingBox()).y-(await status.boundingBox()).y)<10);
  assert.equal(await compactMatrix.locator('#adgbMatrixExportMenu').isVisible(),false);
  await compactMatrix.locator('#adgbMatrixExportMenu').evaluate(el=>{el.classList.remove('hidden');el.querySelectorAll('.hidden').forEach(x=>x.classList.remove('hidden'));});
  await compactMatrix.locator('#adgbMatrixExportMenu summary').click();
  assert.equal(await compactMatrix.locator('#printPendingButton').isVisible(),true);
  assert.equal(await compactMatrix.locator('#includeOneTimeCheckbox').evaluate(el=>getComputedStyle(el).width),'16px');
  await compactMatrix.locator('#adgbMatrixExportMenu summary').click();
  assert.equal(await compactMatrix.locator('#printPendingButton').isVisible(),false);
  await compactMatrix.locator('.matrix-section').evaluate(el=>el.style.width='600px');
  assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateAreas),'"types" "status" "fields"');
  await compactMatrix.setViewportSize({width:390,height:844});await compactMatrix.locator('.matrix-section').evaluate(el=>el.style.width='360px');
  assert.equal(await compactMatrix.locator('#adgbMatrixExportMenu summary').evaluate(el=>getComputedStyle(el).minHeight),'44px');
 }finally{await compactMatrix.close();}
 console.log('Compact report toolbar: horizontal filters, export disclosure and mobile touch checks passed.');

 const palettePage=await browser.newPage({viewport:{width:1440,height:900}});
 try{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const css60=html.match(/<style id="adgb-matrix-refinement-v60">([\s\S]*?)<\/style>/)?.[1];
  const css65=html.match(/<style id="adgb-v65-status-palette">([\s\S]*?)<\/style>/)?.[1];assert(css60&&css65);
  const states=[['pending','', 'Upload','rgb(255, 241, 242)','rgb(255, 228, 230)'],['submitted','submitted','Submitted','rgb(237, 249, 241)','rgb(23, 114, 69)'],['received','submitted received-physically','Physically received','rgb(237, 245, 255)','rgb(24, 91, 150)'],['closed','closed','Closed','rgb(241, 243, 245)','rgb(223, 227, 232)']];
  const cells=states.map(([kind,cls,label])=>'<td class="'+kind+'-cell"><button class="upload-button '+cls+'">'+label+'</button></td>').join('');
  const offices=states.map(([kind,cls,label])=>'<div class="'+kind+'-office"><button class="'+cls+'">'+label+'</button></div>').join('');
  await palettePage.setContent('<body class="v22-home"><div class="adgb-shell"><div class="adgb-primary-column"><div id="matrixContent"><div class="table-wrap"><table><tbody><tr>'+cells+'</tr><tr>'+cells+'</tr></tbody></table></div><div class="office-list">'+offices+'</div></div></div></div></body>');
  await palettePage.addStyleTag({content:css60+'\n'+css65});
  const background=loc=>loc.evaluate(el=>getComputedStyle(el).backgroundColor);
  for(const [kind,cls,label,cellColor,buttonColor] of states){
   for(const row of [0,1]){
    const cell=palettePage.locator('.'+kind+'-cell').nth(row);
    assert.equal(await background(cell),cellColor,kind+' desktop cell');
    assert.equal(await background(cell.locator('button')),buttonColor,kind+' desktop button');
   }
  }
  await palettePage.locator('.adgb-shell').evaluate(el=>el.classList.add('matrix-expanded'));
  assert.equal(await background(palettePage.locator('.pending-cell').first()),states[0][3]);
  await palettePage.setViewportSize({width:390,height:844});
  for(const [kind,cls,label,cellColor,buttonColor] of states){
   const office=palettePage.locator('.'+kind+'-office');
   assert.equal(await background(office),cellColor,kind+' mobile row');
   assert.equal(await background(office.locator('button')),buttonColor,kind+' mobile button');
  }
  await palettePage.emulateMedia({media:'print'});
  assert.notEqual(await background(palettePage.locator('.pending-cell').first()),states[0][3]);
 }finally{await palettePage.close();}
 console.log('V65 desktop, expanded and mobile status colour checks passed.');






 await h.ctx.close();
 console.log('Browser smoke: desktop admin, mobile office, main/staff shared links, calculations, draft update, compilation, revoked-refresh isolation, V20 operations and V20.1 navigation passed.');
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
