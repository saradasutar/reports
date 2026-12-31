/* Validate the actual staged Pages release, with all external traffic blocked. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'../../_site'),prefix='/reports/';
const required=['index.html','cpwd/index.html','c/index.html','cpwd/adgb/index.html','cpwd/adgb/pendency/index.html','cpwd/adgb/8cpc.html','cpwd/adgb/8cpc-shared.html','cpwd/adgb/information-projects.html','cpwd/adgb/project-shared.html','cpwd/adgb/office-directory.html','cpwd/adgb/source-revision.txt'];
for(const file of required)assert(fs.statSync(path.join(root,file)).size>0,'Missing staged file: '+file);
const directoryHtml=fs.readFileSync(path.join(root,'cpwd/adgb/office-directory.html'),'utf8');
const directoryScriptStart=directoryHtml.indexOf('<script>');
const directoryScriptEnd=directoryHtml.indexOf('</script>',directoryScriptStart);
assert.ok(directoryScriptStart>=0&&directoryScriptEnd>directoryScriptStart,'Office directory must include its application script');
assert.doesNotThrow(()=>new Function(directoryHtml.slice(directoryScriptStart+8,directoryScriptEnd)),'Office directory inline script must parse');

const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon','.png':'image/png','.txt':'text/plain; charset=utf-8'};
const pages=fs.readdirSync(path.join(root,'cpwd/adgb')).filter(name=>name.endsWith('.html'));
for(const page of pages){
 const file='cpwd/adgb/'+page,html=fs.readFileSync(path.join(root,file),'utf8');
 for(const m of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)){
  const url=new URL(m[1],'https://example.invalid/reports/'+file);
  if(url.origin!=='https://example.invalid')continue;
  assert(url.pathname.startsWith(prefix),'Asset outside project path: '+m[1]);
  assert(fs.existsSync(path.join(root,url.pathname.slice(prefix.length))),'Missing local asset: '+file+' → '+m[1]);
 }
}
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(!url.pathname.startsWith(prefix))return res.writeHead(404).end();let relative=url.pathname.slice(prefix.length);if(!relative||relative.endsWith('/'))relative+='index.html';const file=path.resolve(root,relative);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
(async()=>{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port,base=origin+prefix;
 const browser=await chromium.launch({headless:true});try{
 const context=await browser.newContext(),page=await context.newPage();
 const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
 let external=0;
 await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==origin){external++;return route.abort();}return route.continue();});
 /* Intercept only the final destination, never an actual backend call. */
 await context.route('**/8cpc-shared.html*',route=>route.fulfill({status:200,contentType:'text/html',body:'<h1>Isolated redirect target</h1>'}));
 const bytes=Buffer.from(Array.from({length:32},(_,i)=>i)),token=bytes.toString('hex'),compact=bytes.toString('base64url');
 assert.equal(compact.length,43);
 await page.goto(base+'c/#'+compact);await page.waitForURL(base+'cpwd/adgb/8cpc-shared.html?t='+token);assert.equal(page.url(),base+'cpwd/adgb/8cpc-shared.html?t='+token);
 await page.goto(base+'c/#s'+compact);await page.waitForURL(base+'cpwd/adgb/8cpc-shared.html?staff=1#'+token);assert.equal(page.url(),base+'cpwd/adgb/8cpc-shared.html?staff=1#'+token);
 for(const [i,hash] of ['','invalid-link',compact.slice(0,-1)+'x'].entries()){
  await page.goto(base+'c/?case='+i+'#'+hash);await page.locator('#status').waitFor({state:'visible'});assert.match(await page.locator('#status').textContent(),/incomplete or invalid/);
 }
 assert.equal(external,0,'Compact router must not contact external services');
 console.log('Staged release verified: required pages, local assets, compact office/staff redirects and invalid-link rejection.');

 /* V64: open the actual packaged dashboard, not a synthetic markup fixture.
    External traffic remains blocked; this must never submit live office data. */
 const localFailures=[];
 page.on('response',response=>{
  if(new URL(response.url()).origin===origin&&response.status()>=400&&['document','script','stylesheet'].includes(response.request().resourceType()))localFailures.push(response.status()+' '+new URL(response.url()).pathname);
 });
 await page.setViewportSize({width:1440,height:900});
 await page.goto(base+'cpwd/adgb/',{waitUntil:'load'});
 for(const id of ['matrixTitle','matrixContent','officeFilter','subjectSearch','v22ClearFilters','adgbSubjectWidth','adgbExpandMatrix','v25FilterToggle']){
  assert.equal(await page.locator('#'+id).count(),1,'Missing or duplicate staged dashboard control: '+id);
 }
 assert.equal(await page.locator('[data-status-filter]').count(),3);
 assert.equal(await page.locator('[data-adgb-kind]').count(),7);
 for(const id of ['adgb-v62-toolbar-layout','adgb-v63-responsive'])assert.equal(await page.locator('style#'+id).count(),1);
 await page.locator('#adgbSubjectWidth').evaluate(el=>{el.value='48';el.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--adgb-subject-width')),'48%');
 await page.reload({waitUntil:'load'});
 assert.equal(await page.locator('#adgbSubjectWidth').inputValue(),'48');
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.locator('#subjectSearch').evaluate(el=>getComputedStyle(el).fontSize),'16px');
 assert.equal(await page.locator('#v22ClearFilters').evaluate(el=>getComputedStyle(el).minHeight),'44px');

 /* V75 stabilisation: validate the packaged release, including settings routes and print module revision. */
 for(const id of ['adgb-v65-status-palette','adgb-v66-notice-layout','adgb-v68-action-priorities','adgb-v75-final-polish']){
  assert.equal(await page.locator('style#'+id).count(),1,'Missing release stylesheet: '+id);
 }
 assert.equal(await page.locator('[data-adgb-control-entry]').count(),1);
 assert.equal(await page.locator('#adgbAdvancedNav [data-adgb-control-entry]').count(),0);
 assert.equal(await page.locator('#adgbControlChangedOnly').count(),1);
 for(const route of ['office-directory.html','information-projects.html']){
  assert.equal(await page.locator('#adgbV72ManagementLinks a[href="./'+route+'"]').count(),1,'Missing settings route: '+route);
 }
 assert.equal(await page.locator('script[src="portal-intelligent-v23.js?v=69.2.0"]').count(),1,'Incorrect print module revision');
 assert.equal(await page.locator('style#adgb-master-workspaces').count(),1);
 assert.equal(await page.locator('main.page>#adgbNoticeAdmin').count(),1);
 assert.equal(await page.locator('main.page>#adgbControlPanel').count(),1);
 assert.equal(await page.locator('[data-adgb-notice-entry]').count(),1);
 assert.equal(await page.locator('#adgbNoticeAdmin').isVisible(),false);
 assert.equal(await page.locator('[data-master-settings-tab]').count(),4);
 assert.equal(await page.locator('#adgbMasterTemplates').count(),1);
 assert.equal(await page.locator('script[src="master-templates-calendar-v1.js?v=1.0.0"]').count(),1);
 assert.equal(await page.locator('#adgbMasterScrutiny').count(),1);
 assert.equal(await page.locator('script[src="master-review-v1.js?v=1.0.0"]').count(),1);
 const moduleText=fs.readFileSync(path.join(root,'cpwd/adgb/portal-intelligent-v23.js'),'utf8');
 assert(moduleText.includes('counter(page)')&&moduleText.includes('report-office'),'Packaged print module lacks V69 layout');
 assert.match(await page.locator('#footerBuild').textContent(),/Portal file build: 77\.0\.0/);
 console.log('V75 staged release identity, settings links, status styling and print asset checks passed.');

 assert.deepEqual(localFailures,[],'Staged dashboard local assets failed to load');
 console.log('V64 staged dashboard checked: unique controls, status/type filters, local assets, width persistence and mobile layout; external services blocked.');

 assert.equal(await page.locator('.adgb-side-nav a[href="./office-directory.html"]').count(),1,'Main portal must expose the portal-wide office directory in navigation');
 /* RTI & PG route: smoke-test the packaged page without signing in or contacting live services. */
 pageErrors.length=0; // Ignore intentional errors from earlier compact-link rejection checks.
 await page.goto(base+'cpwd/adgb/pendency/#entry',{waitUntil:'load'});
 await page.locator('#tabs button').first().waitFor({timeout:10000});
 await page.locator('#panel section').first().waitFor({timeout:10000});
 assert.deepEqual(pageErrors,[],'RTI & PG page must start without browser JavaScript errors');
 console.log('RTI & PG route verified: staged page renders its sample entry state without JavaScript errors.');
 const directoryLink=page.locator('#tabs a[href="../office-directory.html"]');
 assert.equal(await directoryLink.count(),1,'RTI & PG must link to the common portal-wide office directory');
 assert.equal(await page.locator('#tabs button').filter({hasText:'Office & Division Manager'}).count(),0,'RTI & PG must not contain a separate local directory manager');
 const directoryContext=await browser.newContext();
 const directoryPage=await directoryContext.newPage();
 await directoryPage.goto(base+'cpwd/adgb/office-directory.html',{waitUntil:'load'});
 await directoryPage.locator('#guard').waitFor({state:'visible',timeout:10000});
 assert.match(await directoryPage.locator('header h1').textContent(),/Portal-wide Office & Division Directory/);
 assert.equal(await directoryPage.locator('a.back[href="./index.html"]').count(),1,'Common directory must link back to the ADG(B) main portal');
 assert.match(await directoryPage.locator('#guard').innerText(),/Administrator login required/,'Directory editing must remain protected by administrator access');
 assert.equal(await directoryPage.locator('#parentRows').count(),1,'Shared directory must include the parent-office table');
 for(const id of ['parentTotal','parentActive','total','active','inactive'])assert.equal(await directoryPage.locator('#'+id).count(),1,'Directory statistics renderer must have its target element: '+id);
 assert.equal(await directoryPage.locator('text=Quick guide · update the directory').count(),1,'Directory must provide a concise update guide');
 assert.equal(await directoryPage.locator('#addParentBtn').count(),1,'Administrator must be able to add a controlling office');
 assert.equal(await directoryPage.locator('#parentOrderList').count(),1,'Parent-office display order control must be present');
 assert.equal(await directoryPage.locator('#parentModal').count(),1,'New controlling offices must use the secured parent-office form');
 for(const id of ['parentOfficer','parentEmail','parentMobile','formOfficer','formEmail','formMobile'])assert.equal(await directoryPage.locator('#'+id).count(),1,'Directory must allow concerned officer name, email and mobile: '+id);
 for(const id of ['printAll','printParent','printSelected','printInactive'])assert.equal(await directoryPage.locator('#'+id).count(),1,'Directory must provide consolidated and main-office-wise print controls: '+id);
 assert.match(await directoryPage.locator('#printAll').textContent(),/Print all controlling offices \+ sub-offices/,'Consolidated print action must be clearly labelled');
 assert.match(directoryHtml,/function printDirectory\(parentId\)/,'Directory must implement the formatted A4 print view');
 assert.match(directoryHtml,/size:A4 portrait/,'Directory print must use A4 portrait paper');

 assert.equal(await directoryPage.locator('#formId').evaluate(el=>el.readOnly),true,'Existing subordinate Office IDs must remain immutable in the editor');
 assert.equal(await directoryPage.locator('#parentId').evaluate(el=>el.readOnly),false,'New parent Office IDs must be entered only at creation and become immutable afterwards');
 await directoryContext.close();
 await page.goto(base+'cpwd/adgb/8cpc.html',{waitUntil:'load'});
 assert.equal(await page.locator('.ux21-shortcuts a[href="./office-directory.html"]').count(),1,'8th CPC must link to the same office directory');
 console.log('Portal-wide directory routing verified from RTI & PG, the main portal page, and 8th CPC; administrator gate remains visible.');

 await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
