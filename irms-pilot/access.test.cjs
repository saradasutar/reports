const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const f=new Function(fs.readFileSync(path.join(__dirname,'Code.gs'),'utf8')+'\nreturn {irmsLinkManager_,irmsLinkState_,irmsLinkGuard_,irmsLinkTransition_,irmsLinkDays_};')();
const now=1000000,link={recipient:'person@example.test',state:'active',expires:now+1000,permission:'draft'},off=[{id:'p',workspace:'w',parent:''},{id:'c',workspace:'w',parent:'p'},{id:'x',workspace:'v',parent:''}];
test('delegated office manager is scoped to own subtree',()=>{
 const a={master:false,roles:[{role:'officeAdmin',workspace:'w',office:'p',active:true}]};
 assert.equal(f.irmsLinkManager_(a,off,'w','c'),true);assert.equal(f.irmsLinkManager_(a,off,'v','x'),false);
 assert.equal(f.irmsLinkManager_({master:false,roles:[{role:'operator',workspace:'w',office:'c'}]},off,'w','c'),false);
});
test('recipient identity and permission checked on each action',()=>{
 assert.doesNotThrow(()=>f.irmsLinkGuard_(link,link.recipient,now,'draft'));
 assert.throws(()=>f.irmsLinkGuard_(link,'other@example.test',now,'view'));
 assert.throws(()=>f.irmsLinkGuard_(link,link.recipient,now,'submit'));
 assert.doesNotThrow(()=>f.irmsLinkGuard_({...link,permission:'submit'},link.recipient,now,'submit'));
 assert.throws(()=>f.irmsLinkGuard_({...link,permission:'view'},link.recipient,now,'draft'));
});
test('expiry fails closed and revoked link cannot resume',()=>{
 assert.throws(()=>f.irmsLinkGuard_(link,link.recipient,now+1000,'view'));
 assert.throws(()=>f.irmsLinkGuard_({...link,expires:undefined},link.recipient,now,'view'));
 const paused=f.irmsLinkTransition_(link,'pause',now);
 assert.throws(()=>f.irmsLinkGuard_(paused,link.recipient,now,'view'));
 assert.equal(f.irmsLinkTransition_(paused,'resume',now).state,'active');
 const revoked=f.irmsLinkTransition_(link,'revoke',now);
 assert.throws(()=>f.irmsLinkTransition_(revoked,'resume',now));
 assert.equal(f.irmsLinkState_(revoked,now+2000),'revoked');
});
test('renewal is limited to 90 days and cannot revive expired access',()=>{
 assert.equal(f.irmsLinkTransition_(link,'renew',now,7).expires,now+7*86400000);
 assert.throws(()=>f.irmsLinkDays_(91));assert.throws(()=>f.irmsLinkDays_(0));assert.throws(()=>f.irmsLinkTransition_(link,'renew',now+1000,7));
});
