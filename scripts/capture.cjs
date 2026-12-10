'use strict';
const fs=require('fs'),path=require('path'),pw=require('playwright');
const P=require('./project.cjs'),measure=require('./measure.cjs'),inspect=require('./dom-audit.cjs'),cache=require('./assets-cache.cjs'),states=require('./states.cjs');
async function settle(page,c){
 const notes=[];await Promise.race([page.evaluate(()=>document.fonts.ready),page.waitForTimeout(c.readiness?.fontsTimeoutMs||8000)]);
 const cookie=c.selectors?.cookieNecessary;
 for(let i=0;i<3;i++){if(cookie){const b=page.locator(cookie).first();if(await b.isVisible().catch(()=>false))await b.click();}await page.waitForTimeout(150);}
 const max=Math.min(c.readiness?.maxScrollHeight||30000,await page.evaluate(()=>document.documentElement.scrollHeight));
 for(let y=0;y<max;y+=Math.min(600,await page.evaluate(()=>innerHeight))){await page.evaluate(y=>scrollTo({top:y,left:0,behavior:'instant'}),y);await page.waitForTimeout(c.readiness?.scrollWaitMs??100);}
 await page.evaluate(()=>scrollTo({top:0,left:0,behavior:'instant'}));
 await page.waitForTimeout(c.readiness?.settleMs??600);
 try{await page.waitForFunction(()=>[...document.images].filter(i=>{const r=i.getBoundingClientRect();return r.width&&r.height&&r.right>0&&r.left<innerWidth}).every(i=>i.complete),null,{timeout:c.readiness?.imagesTimeoutMs||3000});}catch{notes.push('Image loading timed out; qualify visible regions before visual pass.');}
 return notes;
}
async function collect(page,item,profile,p,run,stem,extra={}){
 const options={exclude:item.exclude,regions:item.regions||p.config.selectors?.regions,containers:p.config.selectors?.containers,cookieNecessary:p.config.selectors?.cookieNecessary};
 const metrics=await page.evaluate(measure,options),scoped=await page.evaluate(inspect,options);
 Object.assign(metrics,{...scoped,page:item.key,profile,testKind:'playwright-engine',physicalDevice:false,configHash:p.hash,methodHash:run.manifest.methodHash,checkedAt:new Date().toISOString(),...extra});
 const loading=(metrics.media||[]).filter(i=>i.tag==='IMG'&&(!i.complete||!i.naturalWidth||(/^data:/.test(i.src||'')&&/lazy|placeholder/i.test(i.classes))));
 metrics.readiness={fonts:metrics.fonts,cookieVisible:scoped.cookieVisible,unsettledMedia:loading.map(i=>i.id||i.src),notes:extra.notes||[],status:metrics.fonts==='loaded'&&!scoped.cookieVisible&&!loading.length?'ready':'needs-readiness-recheck'};
 // Full-page composites are overview evidence. Fresh viewport qualification remains available.
 if(profile.kind!=='boundary'){
  const full=metrics.document.height<=30000&&!extra.viewportOnly;
  await page.screenshot({path:stem+'.jpg',type:'jpeg',quality:85,scale:'css',fullPage:full});
  metrics.screenshot=path.relative(run.root,stem+'.jpg').replaceAll('\\','/');
  metrics.screenshotSha256=P.hash(fs.readFileSync(stem+'.jpg'));metrics.capture={fullPage:full,scrollY:await page.evaluate(()=>scrollY),cssPixelScale:true,animations:'natural'};
 }
 if(metrics.rules){const h=P.hash(metrics.rules);P.write(path.join(run.root,'styles',h+'.json'),metrics.rules);metrics.rulesRef='styles/'+h+'.json';delete metrics.rules;}
 P.write(stem+'.json',metrics);const record={page:item.key,url:item.url,profile:profile.id,state:extra.state||'default',status:'captured',kind:profile.kind,metric:path.relative(run.root,stem+'.json').replaceAll('\\','/'),screenshot:metrics.screenshot,readiness:metrics.readiness.status};P.append(path.join(run.root,'coverage.jsonl'),record);return metrics;
}
async function capture(p,a){
 const selected=P.selection(p,a),run=P.initRun(p,a,selected);
 run.manifest.limitations=['Playwright WebKit is an engine build, not real Safari. Touch/DPR is emulation, not physical hardware.','POST and other non-read HTTP methods blocked; this can affect CAPTCHA/API widgets.','Full-page screenshots and transient animations need fresh viewport qualification.','No submissions/uploads; configured scenarios are read-only interactions.'];P.write(run.file,run.manifest);
 const prior=P.rows(path.join(run.root,'coverage.jsonl'));const latest=new Map(prior.map(r=>[r.page+'|'+r.profile+'|'+(r.state||'default'),r]));
 let failures=0;
 for(const engine of [...new Set(selected.profiles.map(x=>x.engine))]){
  if(engine==='safari')throw Error('Use safari-batch.cjs for native Safari');
  const browser=await pw[engine].launch({headless:true});try{
   P.browserVersion(run,engine,browser.version());
   for(const item of selected.pages)for(const profile of selected.profiles.filter(x=>x.engine===engine)){
    const folder=path.join(run.root,'captures',item.key,profile.id);fs.mkdirSync(folder,{recursive:true});const stem=path.join(folder,'default'),before=latest.get(item.key+'|'+profile.id+'|default');
    const scenarios=(p.config.scenarios||[]).filter(s=>(!s.pages||s.pages.includes(item.key))&&(!s.profiles||s.profiles.includes(profile.id)));
    if(before?.status==='captured'&&fs.existsSync(stem+'.json')&&(!before.screenshot||fs.existsSync(P.within(run.root,before.screenshot)))&&scenarios.every(s=>fs.existsSync(path.join(folder,s.key+'.json'))))continue;
    const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},deviceScaleFactor:profile.dpr,isMobile:profile.touch,hasTouch:profile.touch,serviceWorkers:'block'});
    try{
     await cache.installReadOnlyRoutes(context,{cache:p.config.cachePublicAssets===true});
     await context.addInitScript(()=>document.addEventListener('submit',e=>e.preventDefault(),true));
     const page=await context.newPage();page.setDefaultTimeout(10000);const errors=[],network=[];
     page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)network.push({url:r.url(),status:r.status()});});
     const response=await page.goto(item.url,{waitUntil:'domcontentloaded',timeout:45000});
     const notes=await settle(page,p.config);
     if(a.focus){await page.locator(a.focus).first().scrollIntoViewIfNeeded();await page.waitForTimeout(p.config.readiness?.settleMs??600);}
     await collect(page,a.focus?{...item,regions:[a.focus]}:item,profile,p,run,stem,{notes,errors,network,httpStatus:response?.status(),freshLoad:true,viewportOnly:!!a.focus});
     await states(page,scenarios,async(s,checks)=>{
      await collect(page,{...item,regions:s.regions||item.regions},profile,p,run,path.join(folder,s.key),{state:s.key,checks,viewportOnly:true,errors,network});
     });
     console.log(engine,item.key,profile.id,'captured');
    }catch(e){failures++;P.append(path.join(run.root,'coverage.jsonl'),{page:item.key,url:item.url,profile:profile.id,status:'failed',error:e.message});console.error(engine,item.key,profile.id,e.message);}finally{await context.close();}
   }
  }finally{await browser.close();}
 }
 P.write(path.join(run.root,'cache-stats.json'),cache.stats());return {run:run.root,failures};
}
if(require.main===module)capture(P.load(P.args().config),P.args()).then(r=>{console.log(JSON.stringify(r));if(r.failures)process.exitCode=1;}).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={capture,settle,collect};
