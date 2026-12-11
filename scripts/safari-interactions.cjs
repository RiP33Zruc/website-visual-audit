'use strict';
// Declarative, vetted, non-mutating interactions. No arbitrary manifest JavaScript.
const fs=require('fs'),path=require('path'),{Builder,By,Key}=require('selenium-webdriver');
const P=require('./project.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function inspect(selectors){
 const describe=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {tag:e.tagName,id:e.id,classes:typeof e.className==='string'?e.className:'',rect:{x:r.x,y:r.y,width:r.width,height:r.height},style:Object.fromEntries(['display','visibility','opacity','position','zIndex','width','height','minWidth','minHeight','maxWidth','maxHeight','aspectRatio','transform','overflow','paddingTop','paddingBottom'].map(k=>[k,s[k]])),src:e.tagName==='IFRAME'?e.getAttribute('src'):null};};
 const nodes=selectors.flatMap(selector=>[...document.querySelectorAll(selector)].map(e=>({selector,...describe(e),ancestors:[e.parentElement,e.parentElement?.parentElement,e.parentElement?.parentElement?.parentElement].filter(Boolean).map(describe)})));
 const rules=[];const walk=(rs,href)=>{for(const r of rs){if(r.cssRules)walk(r.cssRules,href);else if(r.selectorText&&/lightbox|video-wrapper|video-container/.test(r.selectorText))rules.push({href,css:r.cssText})}};for(const s of document.styleSheets)try{walk(s.cssRules,s.href)}catch{}
 return {url:location.origin+location.pathname,title:document.title,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},scrollY,fonts:document.fonts.status,userAgent:navigator.userAgent,nodes,rules};
}
async function firstVisible(driver,selector){for(const e of await driver.findElements(By.css(selector)))if(await e.isDisplayed())return e;throw Error('No visible target: '+selector);}
async function run(a){
 const p=P.load(a.config),remote=!!process.env.GITHUB_ACTIONS;
 if(process.platform!=='darwin')throw Error('Actual Safari requires macOS');
 if(remote&&(process.env.GITHUB_REPOSITORY!=='RiP33Zruc/website-visual-audit'||process.env.PUBLIC_AUDIT_CONSENT!=='true'||p.config.remoteSafari?.enabled!==true||p.config.remoteSafari?.publicationConsent!==true||p.config.output?.publish!=='approved-public'))throw Error('Explicit public consent required');
 if(remote){if(p.config.design?.contextFiles?.length)throw Error('Private context forbidden');for(const page of p.pages){const u=new URL(page.url);if(u.protocol!=='https:'||u.search)throw Error('Public HTTPS target without query required');}}
 const pages=P.selection(p,{...a,engine:undefined,profiles:undefined}).pages,profiles=p.config.matrix.safari.map(v=>P.profile({engine:'safari',width:v[0],height:v[1],dpr:1}));
 const out=P.initRun(p,a,{pages,profiles},'real-desktop-safari-interactions');out.manifest.publication=remote?'approved-public':'local-only';out.manifest.limitations=['Actual desktop Safari; viewport dimensions do not emulate iPadOS or physical hardware.','Only explicitly vetted non-mutating clicks, waits, visibility checks and Escape. No network-wide non-read-method guard.','Iframe geometry does not prove video playback. Cross-origin player contents not inspected.'];P.write(out.file,out.manifest);
 let driver,failures=0;
 try{driver=await new Builder().forBrowser('safari').build();await driver.manage().setTimeouts({pageLoad:45000,script:15000});const caps=await driver.getCapabilities();P.browserVersion(out,'safari',caps.get('browserVersion'));out.manifest.platform=caps.get('platformName');P.write(out.file,out.manifest);
 for(const item of pages)for(const profile of profiles){
  try{
   await driver.manage().window().setRect({width:profile.width,height:profile.height});const dim=await driver.executeScript('return {w:innerWidth,h:innerHeight}');await driver.manage().window().setRect({width:2*profile.width-dim.w,height:2*profile.height-dim.h});await sleep(600);await driver.get(item.url);
   // Allow the hosting's normal verification/reload to finish; never bypass it.
   for(let i=0;i<15;i++){if((await driver.findElements(By.css(p.config.scenarios[0].actions.find(x=>x.action==='click').selector))).length)break;await sleep(1000);}
   await driver.executeScript('document.addEventListener("submit",e=>e.preventDefault(),true)');
   await driver.executeAsyncScript('const done=arguments[arguments.length-1];Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,8000))]).then(()=>done())');
   if(p.config.selectors?.cookieNecessary){for(const e of await driver.findElements(By.css(p.config.selectors.cookieNecessary)))if(await e.isDisplayed()){await e.click();break;}}
   await sleep(p.config.readiness?.settleMs??1000);
   const folder=path.join(out.root,'captures',item.key,profile.id);fs.mkdirSync(folder,{recursive:true});
   const save=async(state,checks=[])=>{const metric=await driver.executeScript(inspect,p.config.selectors.regions);if(metric.viewport.width!==profile.width||metric.viewport.height!==profile.height)throw Error('Actual inner viewport mismatch');const stem=path.join(folder,state);fs.writeFileSync(stem+'.png',await driver.takeScreenshot(),'base64');Object.assign(metric,{page:item.key,profile,state,testKind:out.manifest.testKind,physicalDevice:false,checks,checkedAt:new Date().toISOString(),screenshot:path.relative(out.root,stem+'.png').replaceAll('\\','/'),screenshotSha256:P.hash(fs.readFileSync(stem+'.png'))});P.write(stem+'.json',metric);P.append(path.join(out.root,'coverage.jsonl'),{page:item.key,profile:profile.id,state,status:checks.some(c=>c.actual!==c.expected)?'assertion-failed':'captured',metric:path.relative(out.root,stem+'.json').replaceAll('\\','/'),screenshot:metric.screenshot});if(checks.some(c=>c.actual!==c.expected))failures++;};
   await save('before');
   for(const scenario of p.config.scenarios.filter(s=>!s.pages||s.pages.includes(item.key))){if(!P.safeKey(scenario.key))throw Error('Safe scenario key required');const checks=[];for(const action of scenario.actions){
    switch(action.action){
     case 'click':{const e=await firstVisible(driver,action.selector);const forbidden=await driver.executeScript('const e=arguments[0];return e.matches("input[type=file],input[type=submit],input[type=image],button[type=submit]")||(e.tagName==="BUTTON"&&e.form&&e.type==="submit")',e);if(forbidden)throw Error('Submit/upload forbidden');await e.click();break;}
     case 'wait':await sleep(Math.min(Math.max(Number(action.ms)||250,0),5000));break;
     case 'key':if(action.key!=='Escape')throw Error('Only Escape is supported in native read-only scenarios');await driver.actions().sendKeys(Key.ESCAPE).perform();break;
     case 'visible':{const es=await driver.findElements(By.css(action.selector));let actual=false;for(const e of es)if(await e.isDisplayed()){actual=true;break;}checks.push({selector:action.selector,expected:action.expected!==false,actual});break;}
     default:throw Error('Unsupported native action '+action.action);
    }
   }await save(scenario.key,checks);}
   console.log(item.key,profile.id,'interaction states captured');
  }catch(e){failures++;P.append(path.join(out.root,'coverage.jsonl'),{page:item.key,profile:profile.id,status:'failed',error:e.message});console.error(e.message);}
 }
 }finally{await driver?.quit();}
 return {run:out.root,failures};
}
if(require.main===module)run(P.args()).then(r=>{console.log(r);if(r.failures)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1});
module.exports={run,inspect};
