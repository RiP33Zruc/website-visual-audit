'use strict';
const fs=require('fs'),path=require('path'),cp=require('child_process'),http=require('http'),crypto=require('crypto');
const P=require('./project.cjs'),I=require('./ipados-interactions.cjs'),fixture=require('./ipados-fixture.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const a=P.args(),p=P.load(a.config),plan=I.validate(p),runId=process.env.GITHUB_RUN_ID||'local';
if(a.validate){console.log(JSON.stringify({valid:true,planned:plan.planned},null,2));process.exit(0);}
if(!a.run||a.run===true)throw Error('Required --run');
const root=path.resolve(a.run);
if(fs.existsSync(root)&&fs.readdirSync(root).length)throw Error('Choose a NEW empty run directory; evidence is immutable');
fs.mkdirSync(root,{recursive:true});
const write=(name,data)=>P.write(path.join(root,name),data);
const event=data=>{P.append(path.join(root,'stages.jsonl'),data);if(!['webdriver-command','command'].includes(data.stage))console.log(JSON.stringify(data));};
function command(bin,args,timeout=30000){const t=Date.now();event({stage:'command',bin,args,timeout});try{return cp.execFileSync(bin,args,{encoding:'utf8',timeout,maxBuffer:10*1024*1024});}finally{event({stage:'command-finished',bin,args,elapsedMs:Date.now()-t});}}
let appium,session,smokeServer,manifest,phase="infrastructure";
async function request(method,route,body,timeout=45000){
 const started=Date.now();
 try{return await new Promise((resolve,reject)=>{
  const data=body===undefined?null:JSON.stringify(body);
  const req=http.request({hostname:'127.0.0.1',port:4723,path:route,method,headers:{'Content-Type':'application/json',...(data?{'Content-Length':Buffer.byteLength(data)}:{})}},res=>{
   const chunks=[];let size=0;res.on('data',chunk=>{size+=chunk.length;if(size>50*1024*1024){req.destroy(Error('WebDriver response exceeds limit'));return;}chunks.push(chunk);});
   res.on('end',()=>{clearTimeout(timer);try{const json=JSON.parse(Buffer.concat(chunks).toString());if(res.statusCode>=400||json.value?.error)reject(Error(method+' '+route+': '+(json.value?.message||res.statusCode)));else resolve(json.value);}catch(e){reject(e);}});
  });
  const timer=setTimeout(()=>req.destroy(Error('Explicit WebDriver deadline exceeded: '+method+' '+route+' ('+timeout+'ms)')),timeout);
  req.on('error',e=>{clearTimeout(timer);reject(e);});if(data)req.write(data);req.end();
 });}finally{event({stage:'webdriver-command',method,route,elapsedMs:Date.now()-started});}
}
const wd=(method,route,body,timeout)=>request(method,'/session/'+session+route,body,timeout);
const js=(script,args=[])=>wd('POST','/execute/sync',{script,args});
const id=e=>e['element-6066-11e4-a52e-4f735466cecf']||e.ELEMENT;
async function visibleElements(selector){const es=await wd('POST','/elements',{using:'css selector',value:selector}),out=[];for(const e of es)if(await js('return ('+I.isVisible.toString()+')(arguments[0])',[e]))out.push(e);return out;}
async function findVisible(selector){const es=await visibleElements(selector);if(es.length!==1)throw Error('Exactly one visible DOM target required: '+selector+' (found '+es.length+')');return es[0];}
async function scroll(selector){const e=await findVisible(selector);await js('arguments[0].scrollIntoView({block:"center",behavior:"instant"})',[e]);await sleep(600);}
async function click(action){
 const selector=typeof action==='string'?action:action.selector,e=await findVisible(selector);
 const info=await js('return ('+I.targetInfo.toString()+')(arguments[0])',[e]);
 if(info.unsafe)throw Error('Submit/upload/download/editable controls forbidden');
 const label=action.accessibilityLabel||info.label;if(!label||label.length>500)throw Error('A unique accessible label is required');
 await scroll(selector);const context=await wd('GET','/context'),handle=await wd('GET','/window');
 try{
  await wd('POST','/context',{name:'NATIVE_APP'});await wd('POST','/appium/settings',{settings:{defaultActiveApplication:'com.apple.mobilesafari'}});
  const es=await wd('POST','/elements',{using:'accessibility id',value:label}),visible=[];
  for(const native of es)if(await wd('GET','/element/'+id(native)+'/displayed'))visible.push(native);
  if(visible.length!==1){fs.writeFileSync(path.join(root,'native-target-missing.xml'),await wd('GET','/source'));await screenshot('native-target-missing');throw Error('Exactly one visible native accessibility target required: '+label+' (found '+visible.length+')');}
  const native=visible[0],rect=await wd('GET','/element/'+id(native)+'/rect');event({stage:'native-accessibility-tap',selector,label,rect});await wd('POST','/element/'+id(native)+'/click',{});await sleep(600);
 }finally{await wd('POST','/context',{name:context});await wd('POST','/window',{handle});}
}
async function activateNativeUrl(url){
 const prior=await wd('GET','/context');
 try{
  await wd('POST','/context',{name:'NATIVE_APP'});await wd('POST','/appium/settings',{settings:{defaultActiveApplication:'com.apple.mobilesafari'}});
  const collect=async()=>{const fields=await wd('POST','/elements',{using:'-ios predicate string',value:'type == "XCUIElementTypeTextField" OR type == "XCUIElementTypeSearchField"'}),out=[];for(const e of fields){const rect=await wd('GET','/element/'+id(e)+'/rect');if(rect.y>=150||rect.width<=150)continue;const visible=await wd('GET','/element/'+id(e)+'/displayed');if(!visible)continue;out.push({e,rect,name:await wd('GET','/element/'+id(e)+'/attribute/name'),label:await wd('GET','/element/'+id(e)+'/attribute/label')});}return out;};
  let fields=await collect();write('native-address-candidates.json',fields);let active=fields.filter(c=>c.name?.includes('isActive=true'));
  if(!active.length){const positions=new Set(fields.map(c=>JSON.stringify(c.rect)));if(positions.size!==1)throw Error('Ambiguous native Safari chrome address position');await wd('POST','/element/'+id(fields[0].e)+'/click',{});fields=await collect();active=fields.filter(c=>c.name?.includes('isActive=true'));}
  if(active.length!==1){fs.writeFileSync(path.join(root,'native-navigation-failed.xml'),await wd('GET','/source'));throw Error('Exactly one active Safari address editor required; found '+active.length);}
  const field=active[0].e;await wd('POST','/element/'+id(field)+'/clear',{});await wd('POST','/element/'+id(field)+'/value',{text:url+'\n',value:[url+'\n']});await sleep(2000);await screenshot('native-navigation-after');event({stage:'native-address-navigation',url,field:active[0].name,rect:active[0].rect});
 }finally{await wd('POST','/context',{name:prior});}
 // Reattach to the page opened by Safari's real UI, rather than a stale inspector page.
 for(let attempt=0;attempt<8;attempt++){
  const contexts=(await wd('GET','/contexts')).filter(c=>c.startsWith('WEBVIEW_'));
  for(const c of contexts.reverse()){try{await wd('POST','/context',{name:c});const handles=await wd('GET','/window/handles');for(const handle of handles.reverse()){await wd('POST','/window',{handle});const actual=await wd('GET','/url');if(actual===url||actual.replace(/\/$/,'')===url.replace(/\/$/,'')){event({stage:'native-page-attached',url,context:c,handle});return;}}}catch(e){event({stage:'context-readiness',error:e.message});}}
  await sleep(500);
 }
 throw Error('No Safari context matching native navigation '+url);
}
async function screenshot(name){fs.writeFileSync(path.join(root,name+'.png'),await wd('GET','/screenshot'), 'base64');}
async function capture(name,selectors){const m=await js('return ('+I.inspect.toString()+')(arguments[0])',[selectors]);m.errors=await js('return window.__auditErrors||[]');m.testKind='Safari-iPadOS-Simulator-Appium-XCUITest';m.physicalDevice=false;m.checkedAt=new Date().toISOString();await screenshot(name);m.screenshot=name+'.png';m.screenshotSha256=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,m.screenshot))).digest('hex');write(name+'.json',m);event({stage:'capture',name,viewport:m.viewport});return m;}
async function ready(selector){for(let i=0;i<30;i++){const found=await wd('POST','/elements',{using:'css selector',value:selector});if(found.length)return;await sleep(1000);}throw Error('Page target not ready: '+selector);}
async function main(){
 if(process.platform!=='darwin')throw Error('iPadOS simulator requires macOS');
 if(process.env.GITHUB_REPOSITORY!=='RiP33Zruc/website-visual-audit'||process.env.PUBLIC_AUDIT_CONSENT!=='true'||p.config.remoteSafari?.enabled!==true||p.config.remoteSafari?.publicationConsent!==true||p.config.output?.publish!=='approved-public')throw Error('Approved public manifest required');
 if(p.config.design?.contextFiles?.length)throw Error('No private context');for(const item of p.pages){const u=new URL(item.url);if(u.protocol!=='https:'||u.search||u.hash)throw Error('Public HTTPS page without queries required');}
 manifest={schemaVersion:1,project:p.config.project,toolVersion:P.read(path.join(P.TOOL_ROOT,'package.json')).version,methodHash:P.toolHash(),config:p.config,planned:plan.planned,browserVersions:{},testKind:'Safari-iPadOS-Simulator-Appium-XCUITest',physicalDevice:false,readOnly:true,publication:'approved-public',createdAt:new Date().toISOString(),configHash:p.hash,scriptHash:crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'),stages:{agentBuild:'pending',infrastructure:'pending',webSmoke:'pending',clientInteraction:'pending'},limitations:['Simulator hardware, not physical iPad.','Vetted non-mutating controls; no network-wide POST guard.','No autoplay, fullscreen or audio certification.']};write('manifest.json',manifest);
 const inventory=JSON.parse(command('xcrun',['simctl','list','--json'],180000));write('simulator-inventory.json',inventory);write('environment.json',{xcode:command('xcodebuild',['-version']),os:command('sw_vers',[]),arch:command('uname',['-m']),developerDir:process.env.DEVELOPER_DIR,appium:'4.1.0',xcuitest:'13.9.3',imageVersion:process.env.ImageVersion});
 const runtime=inventory.runtimes.find(r=>r.isAvailable&&r.version===p.config.ipados.runtime&&r.identifier.includes('.iOS-'));if(!runtime)throw Error('Approved iOS/iPadOS26.2 runtime unavailable; inspect inventory, do not silently substitute');
 const type=inventory.devicetypes.find(t=>t.name===p.config.ipados.device);if(!type)throw Error('iPad device type unavailable');
 // Create an independent simulator. Appium owns boot and Safari launch; no legacy simctl launch/openurl sequence.
 const udid=command('xcrun',['simctl','create','Audit-iPad-'+runId,type.identifier,runtime.identifier],60000).trim();manifest.device={name:type.name,udid,runtime:runtime.identifier,version:runtime.version};write('manifest.json',manifest);
 const wdaPackage=require.resolve('appium-webdriveragent/package.json',{paths:[path.join(process.env.HOME,'.appium/node_modules/appium-xcuitest-driver')]});
 const derived=path.join(process.env.RUNNER_TEMP,'audit-wda-derived');const buildLog=fs.openSync(path.join(root,'wda-build.txt'),'a');
 phase='agentBuild';event({stage:'wda-prebuild-start'});
 cp.execFileSync('xcodebuild',['build-for-testing','-project',path.join(path.dirname(wdaPackage),'WebDriverAgent.xcodeproj'),'-scheme','WebDriverAgentRunner','-sdk','iphonesimulator','-destination','generic/platform=iOS Simulator','-derivedDataPath',derived,'CODE_SIGNING_ALLOWED=NO','RUN_CLANG_STATIC_ANALYZER=NO','COMPILER_INDEX_STORE_ENABLE=NO','IPHONEOS_DEPLOYMENT_TARGET='+runtime.version],{timeout:300000,stdio:['ignore',buildLog,buildLog]});
 manifest.stages.agentBuild='passed';write('manifest.json',manifest);event({stage:'wda-prebuild-passed'});
 smokeServer=http.createServer(fixture);await new Promise(r=>smokeServer.listen(8765,'127.0.0.1',r));
 const log=fs.openSync(path.join(root,'appium.txt'),'a');appium=cp.spawn(process.env.APPIUM_BIN||'appium',['--address','127.0.0.1','--port','4723','--log-timestamp','--log-no-colors'],{stdio:['ignore',log,log],env:process.env});
 appium.on('error',e=>event({stage:'appium-spawn-error',error:e.message}));
 for(let i=0;i<60;i++){try{await request('GET','/status',undefined,1000);break;}catch{if(i===59)throw Error('Appium server not ready');await sleep(500);}}
 const caps={platformName:'iOS',browserName:'Safari','appium:automationName':'XCUITest','appium:deviceName':type.name,'appium:platformVersion':runtime.version,'appium:udid':udid,'appium:isHeadless':true,'appium:simulatorStartupTimeout':240000,'appium:usePrebuiltWDA':true,'appium:derivedDataPath':derived,'appium:wdaStartupRetries':1,'appium:wdaLaunchTimeout':240000,'appium:wdaConnectionTimeout':60000,'appium:newCommandTimeout':120,'appium:showXcodeLog':true,'appium:nativeWebTap':false,'appium:safariInitialUrl':'http://127.0.0.1:8765/','appium:webviewConnectTimeout':60000};write('requested-capabilities.json',caps);
 phase='infrastructure';event({stage:'session-create-start'});const created=await request('POST','/session',{capabilities:{alwaysMatch:caps,firstMatch:[{}]}},720000);session=created.sessionId;if(!session)throw Error('No Appium session id');write('capabilities.json',created.capabilities);manifest.browserVersions.safari=created.capabilities.browserVersion||'unknown';manifest.stages.infrastructure='session-created';write('manifest.json',manifest);event({stage:'session-created'});
 phase='webSmoke';await wd('POST','/timeouts',{pageLoad:60000,script:15000,implicit:0});await wd('POST','/url',{url:'http://127.0.0.1:8765/'},90000);await ready('#open');await screenshot('web-smoke-before');write('web-smoke-contexts.json',{contexts:await wd('GET','/contexts'),context:await wd('GET','/context'),windows:await wd('GET','/window/handles')});await activateNativeUrl('http://127.0.0.1:8765/');await ready('#open');await click('#open');const smoke=await js('return {title:document.title,url:location.href,visible:!document.querySelector("#modal").hidden,ua:navigator.userAgent,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio}}');write('web-smoke.json',smoke);manifest.browserVersions.safari=I.safariVersion(created.capabilities,smoke.ua);manifest.browserVersionEvidence=created.capabilities.browserVersion?'capabilities.browserVersion':'verified-native-smoke-userAgent';await screenshot('web-smoke');if(!smoke.visible)throw Error('Native accessibility tap smoke failed');manifest.stages.webSmoke='passed';write('manifest.json',manifest);event({stage:'web-smoke-passed'});
 phase='clientInteraction';const results=[];
 for(const slot of plan.slots){
  const {orientation,profile,scenarios}=slot,page=slot.page;
  const url=p.config.ipados.fixture?'http://127.0.0.1:8765'+new URL(page.url).pathname:page.url;
  const folder=path.join('captures',page.key,profile);fs.mkdirSync(path.join(root,folder),{recursive:true});
  let state='default';
  const save=async(name,checks=[],status='captured')=>{const stem=path.join(folder,name).replaceAll('\\','/'),metric=await capture(stem,p.config.selectors.regions);Object.assign(metric,{page:page.key,profile:{id:profile,engine:'safari',...metric.viewport},orientation,state:name,checks,visualReview:'pending'});write(stem+'.json',metric);P.append(path.join(root,'coverage.jsonl'),{page:page.key,profile,state:name,status,checks,metric:stem+'.json',screenshot:stem+'.png'});};
  const checkPage=async()=>{const actual=await wd('GET','/url');if(!I.samePage(actual,url))throw Error('Active web page changed outside planned path: '+actual);};
  try{
   await wd('POST','/orientation',{orientation});await sleep(800);await wd('POST','/url',{url},90000);await checkPage();
   await js('document.addEventListener("submit",e=>e.preventDefault(),true);window.__auditErrors=[];addEventListener("error",e=>window.__auditErrors.push({message:e.message||"resource error",src:e.target?.src||e.filename||null}),true);addEventListener("unhandledrejection",e=>window.__auditErrors.push({message:String(e.reason)}))');await sleep(2000);
   event({stage:'client-slot-start',page:page.key,orientation});await save('default');
   const adapter={start:key=>{state=key;},sleep,scroll:async selector=>{await checkPage();await scroll(selector);},click:async action=>{await checkPage();await click(action);await checkPage();},visible:async(selector,expected,timeout)=>{const end=Date.now()+timeout;let actual;do{await checkPage();actual=(await visibleElements(selector)).length>0;if(actual===expected)return actual;await sleep(250);}while(Date.now()<end);return actual;}};
   await I.execute(scenarios,adapter,save);results.push({page:page.key,profile,orientation,status:'captured-needs-visual-review'});
  }catch(e){const status=e.kind||'failed';if(status!=='assertion-failed')P.append(path.join(root,'coverage.jsonl'),{page:page.key,profile,state,status:'failed',error:e.message});results.push({page:page.key,profile,orientation,status,error:e.message});event({stage:'interaction-error',page:page.key,orientation,error:e.message});}
  write('interaction-results.json',results);
 }
 manifest.stages.clientInteraction=results.every(r=>r.status==='captured-needs-visual-review')?'captured-needs-visual-review':'failed';write('manifest.json',manifest);require('./scope-coverage.cjs')(root);if(results.some(r=>r.status!=='captured-needs-visual-review'))process.exitCode=1;

}
main().catch(e=>{if(manifest){manifest.stages[phase]='failed';write('manifest.json',manifest);}write('failure.json',{error:e.message,stack:e.stack});event({stage:'failure',error:e.message});console.error(e.message);process.exitCode=1;}).finally(async()=>{
 if(session)try{await wd('DELETE','',undefined,15000);}catch(e){event({stage:'session-cleanup-error',error:e.message});}
 try{write('final-simulator-state.json',JSON.parse(command('xcrun',['simctl','list','devices','--json'],20000)));}catch(e){event({stage:'final-inventory-error',error:e.message});}
 appium?.kill();smokeServer?.close();
 // Bounded environment diagnosis only; do not loop boot retries.
 try{fs.writeFileSync(path.join(root,'processes.txt'),command('ps',['-axo','pid,ppid,%cpu,%mem,etime,command'],10000).split('\n').filter(l=>/CoreSimulator|Simulator|xcodebuild|WebDriverAgent|appium|Safari|launchd_sim/.test(l)).join('\n'));}catch{}
});
