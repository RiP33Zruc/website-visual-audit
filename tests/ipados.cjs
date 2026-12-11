'use strict';
const assert=require('assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const P=require('../scripts/project.cjs'),I=require('../scripts/ipados-interactions.cjs');
const fixture=require('../scripts/ipados-fixture.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
async function main(){
 const c=P.read(path.join(__dirname,'../templates/public-ipados-smoke.json')),work=fs.mkdtempSync(path.join(os.tmpdir(),'ipados-contract-')),file=path.join(work,'config.json');
 fs.writeFileSync(file,JSON.stringify(c));const p=P.load(file),plan=I.validate(p);assert.equal(plan.slots.length,4);assert(plan.planned.some(s=>s.state==='opened--early'));assert(plan.slots.every(s=>s.scenarios.every(x=>x.pages.includes(s.page.key))));
 const bad=mutate=>{const x=copy(p);mutate(x);assert.throws(()=>I.validate(x));};
 bad(p=>p.config.scenarios[0].actions[0]={action:'evaluate',script:'alert(1)'});
 bad(p=>p.config.scenarios[0].actions[0]={action:'click',selector:'#launch'});
 bad(p=>p.config.scenarios[0].actions[0]={action:'click',selector:'#launch',intent:'non-mutating',script:'x'});
 bad(p=>p.config.scenarios[0].key='../escape');bad(p=>p.config.scenarios[0].pages=['missing']);bad(p=>p.config.ipados.orientations=['UPSIDE_DOWN']);bad(p=>p.config.ipados.device='iPhone');bad(p=>p.config.scenarios[0].actions.push({action:'wait',ms:10001}));bad(p=>p.config.scenarios.push(copy(p.config.scenarios[0])));bad(p=>p.config.ipados.udid='physical');bad(p=>p.config.baseUrl='https://client.test');
 const calls=[],saves=[];await I.execute([{key:'a',actions:[{action:'click',selector:'#x'},{action:'wait',ms:0},{action:'capture',key:'early'},{action:'visible',selector:'#p',expected:true}]}],{click:async a=>calls.push(a.selector),sleep:async n=>calls.push(n),visible:async()=>true},async(...v)=>saves.push(v));assert.deepEqual(calls,['#x',0]);assert.deepEqual(saves.map(v=>v[0]),['a--early','a']);
 let later=false;await assert.rejects(I.execute([{key:'bad',actions:[{action:'visible',selector:'#x'},{action:'click',selector:'#danger'}]}],{visible:async()=>false,click:async()=>{later=true;}},async(...v)=>saves.push(v)),/assertion failed/);assert(!later);assert.equal(saves.at(-1)[2],'assertion-failed');
 assert(I.samePage('https://example.com/a/#dialog','https://example.com/a'));assert(!I.samePage('https://example.com/else','https://example.com/a'));assert(!I.samePage('https://example.com/a?token=x','https://example.com/a'));
 const run=path.join(work,'coverage');fs.mkdirSync(run);P.write(path.join(run,'manifest.json'),{planned:plan.planned});P.append(path.join(run,'coverage.jsonl'),{page:'dialog',profile:'ipados-26_2-portrait',state:'opened',status:'assertion-failed'});const cov=require('../scripts/scope-coverage.cjs')(run);assert.equal(cov.failed,1);assert.equal(cov.pending,plan.planned.length-1);
 // Real browser DOM tests of the exact helpers used by Appium, not mirrored mocks.
 const server=http.createServer(fixture);await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 try{for(const engine of ['chromium','webkit']){const b=await require('playwright')[engine].launch();try{const page=await b.newPage();await page.goto(url+'/dialog');assert.equal(await page.locator('dialog').evaluate(I.isVisible),false);await page.locator('#launch').click();assert.equal(await page.locator('dialog').evaluate(I.isVisible),true);const metric=await page.evaluate(I.inspect,['dialog']);assert(metric.nodes[0].rect.width>0);await page.locator('#dismiss').click();assert.equal(await page.locator('dialog').evaluate(I.isVisible),false);await page.goto(url+'/accordion');await page.locator('#toggle').click();assert.equal(await page.locator('#panel').evaluate(I.isVisible),true);await page.locator('#toggle').click();assert.equal(await page.locator('#panel').evaluate(I.isVisible),false);
 await page.setContent('<form><button><span id="submit">Bad</span></button><button type="button" id="safe">Safe</button><input type="file" id="file"></form><a download><span id="download">Bad</span></a><div style="opacity:0"><b id="hidden">Hidden</b></div>');for(const selector of ['#submit','#file','#download'])assert.equal((await page.locator(selector).evaluate(I.targetInfo)).unsafe,true);assert.equal((await page.locator('#safe').evaluate(I.targetInfo)).unsafe,false);assert.equal(await page.locator('#hidden').evaluate(I.isVisible),false);
 }finally{await b.close();}}}finally{await new Promise(r=>server.close(r));}
 console.log(JSON.stringify({passed:true,planned:plan.planned.length,engines:['chromium','webkit'],nativeSafari:false,work}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
