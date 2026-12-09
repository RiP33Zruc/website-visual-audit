const fs=require('fs'),path=require('path'),cp=require('child_process');const {Builder,By}=require('selenium-webdriver');
const target=new URL(process.env.TARGET_URL||'https://viva.richard-polak.cz/o-nas/');if(target.protocol!=='https:'||target.username||target.password)throw Error('Use HTTPS without credentials');const runId=process.env.GITHUB_RUN_ID||'local';if(!/^[a-zA-Z0-9_-]+$/.test(runId))throw Error('Invalid run ID');const dir=path.join('results','run-'+runId);fs.mkdirSync(dir,{recursive:true});
const sim=(args,timeout=180000)=>cp.execFileSync('xcrun',['simctl',...args],{encoding:'utf8',timeout});
const inventory=JSON.parse(sim(['list','devices','available','--json']));const runtimes=Object.keys(inventory.devices).filter(x=>x.includes('.iOS-')).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
let safariServer;
async function startServer(){
 const log=fs.openSync(path.join(dir,'safaridriver-startup.log'),'a');
 safariServer=cp.spawn('/usr/bin/safaridriver',['--port','4444','--diagnose'],{stdio:['ignore',log,log]});
 let spawnError;safariServer.on('error',e=>{spawnError=e});
 for(let attempt=0;attempt<30;attempt++){
  if(spawnError)throw spawnError;if(safariServer.exitCode!==null)throw Error('Native safaridriver exited: '+safariServer.exitCode);
  try{const response=await fetch('http://127.0.0.1:4444/status',{signal:AbortSignal.timeout(1000)});if(response.ok){fs.writeFileSync(path.join(dir,'webdriver-status.json'),JSON.stringify(await response.json(),null,2));return;}}catch{}
  await new Promise(r=>setTimeout(r,500));
 }
 throw Error('Explicit native safaridriver did not become ready; inspect startup log');
}
(async()=>{const results=[];await startServer();for(const type of ['iPhone','iPad']){let driver,device,runtime;const result={startedAt:new Date().toISOString(),target:target.href,testKind:'Safari-in-iOS-iPadOS-Simulator',physicalDevice:false,deviceType:type};try{
for(const r of runtimes){device=inventory.devices[r].find(d=>d.isAvailable&&d.name.startsWith(type));if(device){runtime=r;break;}}if(!device)throw Error('No available '+type+' simulator');result.device={name:device.name,runtime};sim(['boot',device.udid],60000);sim(['bootstatus',device.udid,'-b']);
driver=await new Builder().usingServer('http://127.0.0.1:4444').withCapabilities({browserName:'safari',platformName:'iOS','safari:useSimulator':true,'safari:deviceUDID':device.udid}).build();const caps=await driver.getCapabilities();result.browser=Object.fromEntries(['browserName','browserVersion','platformName','safari:platformVersion'].map(k=>[k,caps.get(k)]));await driver.manage().setTimeouts({pageLoad:60000,script:15000});await driver.get(target.href);await driver.executeScript('document.addEventListener("submit",function(e){e.preventDefault()},true)');
for(const button of await driver.findElements(By.css('.mhcookie-accept-required')))if(await button.isDisplayed()){await button.click();break;}
await driver.executeAsyncScript('const done=arguments[arguments.length-1];Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,8000))]).then(()=>done())');
result.metrics=await driver.executeScript(`return {url:location.href,title:document.title,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},document:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},fonts:document.fonts.status,cssSupport:{bevel:CSS.supports('corner-shape','bevel'),dvh:CSS.supports('height','100dvh'),svh:CSS.supports('height','100svh')},images:[...document.images].map(e=>{let r=e.getBoundingClientRect(),s=getComputedStyle(e);return {id:e.id,src:e.currentSrc,complete:e.complete,naturalWidth:e.naturalWidth,width:r.width,height:r.height,objectFit:s.objectFit,aspectRatio:s.aspectRatio,maxHeight:s.maxHeight}})};`);
fs.writeFileSync(path.join(dir,type+'-viewport.png'),await driver.takeScreenshot(),'base64');sim(['io',device.udid,'screenshot',path.join(dir,type+'-device.png')],30000);result.status='executed';
}catch(e){result.status='failed';result.error=e.message;process.exitCode=1;}finally{await driver?.quit().catch(()=>{});if(device)try{sim(['shutdown',device.udid],30000)}catch{}results.push(result);fs.writeFileSync(path.join(dir,'simulator-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify({device:type,status:result.status,error:result.error}));}}})().catch(e=>{fs.writeFileSync(path.join(dir,'environment-error.json'),JSON.stringify({error:e.message},null,2));console.error(e.message);process.exitCode=1;}).finally(()=>safariServer?.kill());
