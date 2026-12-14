'use strict';
// Read-only focused native Safari capture; generic public JSON configuration.
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto');
const {Builder,By}=require('selenium-webdriver');const measure=require('./motion-measure.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const config=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=process.argv[3];
if(process.platform!=='darwin')throw Error('Requires actual macOS Safari');
if(process.env.GITHUB_ACTIONS&&(process.env.GITHUB_REPOSITORY!=='RiP33Zruc/website-visual-audit'||process.env.PUBLIC_AUDIT_CONSENT!=='true'||config.publicationConsent!==true))throw Error('Public consent required');
for(const p of config.pages){const u=new URL(p.url);if(u.protocol!=='https:'||u.username||u.password||u.search)throw Error('Public HTTPS targets only');}
fs.mkdirSync(out,{recursive:true});const write=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2));
const result={startedAt:new Date().toISOString(),kind:'actual-desktop-safari',limitations:['Hosted macOS is not physical hardware or iOS.','Only vetted read-only scrolling and necessary-cookie dismissal; submit events blocked after navigation, no network-wide guard.','No modification of website files or loaded CSS/JS.'],modes:[],captures:[],errors:[]};write('manifest.json',result);
(async()=>{let driver;const old=cp.spawnSync('defaults',['read','com.apple.universalaccess','reduceMotion'],{encoding:'utf8'});try{
for(const mode of ['no-preference','reduce']){
 const pref=cp.spawnSync('defaults',['write','com.apple.universalaccess','reduceMotion','-bool',mode==='reduce'?'true':'false'],{encoding:'utf8'});cp.spawnSync('killall',['cfprefsd']);await sleep(1000);
 const modeInfo={requested:mode,defaultsStatus:pref.status,defaultsError:pref.stderr};result.modes.push(modeInfo);
 driver=await new Builder().forBrowser('safari').build();await driver.manage().setTimeouts({pageLoad:45000,script:15000});const caps=await driver.getCapabilities();modeInfo.browser=Object.fromEntries(['browserName','browserVersion','platformName'].map(k=>[k,caps.get(k)]));
 await driver.get('about:blank');modeInfo.actual=await driver.executeScript("return matchMedia('(prefers-reduced-motion: reduce)').matches?'reduce':'no-preference'");write('manifest.json',result);
 if(modeInfo.actual!==mode){result.errors.push({mode,error:'OS motion preference did not reach Safari; mode NOT tested'});await driver.quit();driver=null;cp.spawnSync('osascript',['-e','tell application "Safari" to quit']);continue;}
 for(const p of config.pages)for(const [width,height]of config.viewports){
 try{
 await driver.manage().window().setRect({width,height});const a=await driver.executeScript('return {w:innerWidth,h:innerHeight}');await driver.manage().window().setRect({width:2*width-a.w,height:2*height-a.h});await sleep(500);await driver.get(p.url);
 await driver.executeScript('document.addEventListener("submit",e=>e.preventDefault(),true)');await driver.executeAsyncScript('const done=arguments[arguments.length-1];Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,8000))]).then(()=>done())');
 const initial=await driver.executeScript(measure);if(initial.viewport.width!==width||initial.viewport.height!==height)throw Error('Inner viewport mismatch');if(initial.motion!==mode)throw Error('Motion preference mismatch');
 const cookie=await driver.findElements(By.xpath("//button[contains(., 'nezbytn') or contains(., 'Nezbytn') or contains(., 'necessary')]"));for(const b of cookie)if(await b.isDisplayed()){await b.click();break;}
 const stem=`${p.key}-${width}x${height}-${mode}`;write(stem+'-initial.json',initial);
 const max=Math.min(initial.documentHeight-height,25000);for(let y=0;y<=max;y+=300){await driver.executeScript('scrollTo({top:arguments[0],behavior:"instant"})',y);await sleep(80);}await sleep(1200);write(stem+'-end.json',await driver.executeScript(measure));
 const points=p.selectors||['body'];for(let i=0;i<points.length;i++){const sel=points[i];const box=await driver.executeScript('const e=document.querySelector(arguments[0]);if(!e)return null;return e.getBoundingClientRect().top+scrollY',sel);if(box===null){result.errors.push({page:p.key,width,mode,missingSelector:sel});continue;}await driver.executeScript('scrollTo({top:Math.max(0,arguments[0]-80),behavior:"instant"})',box);await sleep(3000);const m=await driver.executeScript(measure);const name=stem+'-focus-'+i;write(name+'.json',m);fs.writeFileSync(path.join(out,name+'.png'),await driver.takeScreenshot(),'base64');result.captures.push({page:p.key,mode,requested:{width,height},actual:m.viewport,motion:m.motion,selector:sel,metric:name+'.json',screenshot:name+'.png'});write('manifest.json',result);}
 console.log(stem,'executed');
 }catch(e){result.errors.push({page:p.key,mode,width,height,error:e.message});write('manifest.json',result);console.error(e.message)}
 }
 await driver.quit();driver=null;cp.spawnSync('osascript',['-e','tell application "Safari" to quit']);await sleep(1000);
}
for(const p of config.pages.slice(0,1)){const response=await fetch(p.scriptUrl);const bytes=Buffer.from(await response.arrayBuffer());result.asset={url:p.scriptUrl,status:response.status,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};}
}finally{await driver?.quit();if(old.status===0)cp.spawnSync('defaults',['write','com.apple.universalaccess','reduceMotion','-bool',old.stdout.trim()==='1'?'true':'false']);else cp.spawnSync('defaults',['delete','com.apple.universalaccess','reduceMotion']);result.finishedAt=new Date().toISOString();write('manifest.json',result)}
if(result.errors.length)process.exitCode=1;
})().catch(e=>{result.errors.push({fatal:e.message});write('manifest.json',result);console.error(e);process.exitCode=1});
