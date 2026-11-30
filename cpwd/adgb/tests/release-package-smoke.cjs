/* Validate the actual staged Pages release, with all external traffic blocked. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'../../_site'),prefix='/reports/';
const required=['index.html','cpwd/index.html','c/index.html','cpwd/adgb/index.html','cpwd/adgb/8cpc.html','cpwd/adgb/8cpc-shared.html','cpwd/adgb/information-projects.html','cpwd/adgb/project-shared.html','cpwd/adgb/office-directory.html','cpwd/adgb/source-revision.txt'];
for(const file of required)assert(fs.statSync(path.join(root,file)).size>0,'Missing staged file: '+file);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon','.png':'image/png','.txt':'text/plain; charset=utf-8'};
const pages=['8cpc.html','8cpc-shared.html','project-shared.html','information-projects.html','office-directory.html'];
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
 await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
