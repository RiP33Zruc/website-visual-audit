'use strict';
// Declarative contract shared by validation, planning and execution. No manifest JS.
const P=require('./project.cjs');
const ORIENTATIONS=['PORTRAIT','LANDSCAPE'];
function exact(value,keys,label){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k)))throw Error('Unknown/invalid '+label+' fields');}
function text(value,label){if(typeof value!=='string'||!value.trim()||value.length>500)throw Error('Invalid '+label);}
function list(value,allowed,label){if(!Array.isArray(value)||!value.length||new Set(value).size!==value.length||value.some(v=>!allowed.includes(v)))throw Error('Invalid '+label);}
function validate(p){
 const c=p.config,o=c.ipados;exact(o,['device','runtime','orientations','fixture'],'ipados');
 if(o.device!=='iPad Pro 11-inch (M4)'||o.runtime!=='26.2')throw Error('Unsupported device/runtime; pinned verified stack is iPad Pro 11-inch (M4), 26.2');
 list(o.orientations,ORIENTATIONS,'orientations');if(o.fixture!==undefined&&o.fixture!==true)throw Error('fixture must be true or omitted');
 if(p.pages.length>10)throw Error('At most 10 pages');
 if(o.fixture&& (c.baseUrl!=='https://example.com'||p.pages.some(p=>!['/dialog','/accordion'].includes(new URL(p.url).pathname))))throw Error('Fixture accepts only neutral example.com /dialog and /accordion paths');
 const regions=c.selectors?.regions;if(!Array.isArray(regions)||regions.length>20)throw Error('selectors.regions array required (max20)');regions.forEach(s=>text(s,'region selector'));
 if(!Array.isArray(c.scenarios)||!c.scenarios.length||c.scenarios.length>20)throw Error('1..20 scenarios required');
 let steps=0;const keys=new Set();
 for(const s of c.scenarios){exact(s,['key','pages','orientations','actions'],'scenario');if(!P.safeKey(s.key)||s.key==='default'||s.key.includes('--')||keys.has(s.key))throw Error('Unique safe scenario keys required; default and -- reserved');keys.add(s.key);
  if(s.pages)list(s.pages,p.pages.map(p=>p.key),'scenario pages');if(s.orientations)list(s.orientations,o.orientations,'scenario orientations');
  if(!Array.isArray(s.actions)||!s.actions.length)throw Error('Nonempty scenario actions required');const checkpoints=new Set();
  for(const a of s.actions){steps++;switch(a.action){
   case 'click':exact(a,['action','selector','intent','accessibilityLabel'],'click');text(a.selector,'click selector');if(a.intent!=='non-mutating')throw Error('Click needs vetted intent:non-mutating');if(a.accessibilityLabel!==undefined)text(a.accessibilityLabel,'accessibilityLabel');break;
   case 'scroll':exact(a,['action','selector'],'scroll');text(a.selector,'scroll selector');break;
   case 'wait':exact(a,['action','ms'],'wait');if(!Number.isInteger(a.ms)||a.ms<0||a.ms>10000)throw Error('Wait must be 0..10000ms');break;
   case 'visible':exact(a,['action','selector','expected','timeoutMs'],'visible');text(a.selector,'visibility selector');if(a.expected!==undefined&&typeof a.expected!=='boolean')throw Error('expected must be boolean');if(a.timeoutMs!==undefined&&(!Number.isInteger(a.timeoutMs)||a.timeoutMs<0||a.timeoutMs>15000))throw Error('timeoutMs must be 0..15000');break;
   case 'capture':exact(a,['action','key'],'capture');if(!P.safeKey(a.key)||a.key.includes('--')||checkpoints.has(a.key))throw Error('Unique safe checkpoint keys required');checkpoints.add(a.key);break;
   default:throw Error('Unsupported iPadOS action '+a.action);
  }}
 }
 if(steps>100)throw Error('At most100 total actions');
 const selected=(page,orientation)=>c.scenarios.filter(s=>(!s.pages||s.pages.includes(page))&&(!s.orientations||s.orientations.includes(orientation)));
 const slots=[];for(const page of p.pages)for(const orientation of o.orientations){const scenarios=selected(page.key,orientation);if(!scenarios.length)throw Error('No scenarios for '+page.key+'/'+orientation);slots.push({page,orientation,profile:'ipados-26_2-'+orientation.toLowerCase(),scenarios});}
 const planned=slots.flatMap(s=>['default',...s.scenarios.flatMap(x=>[...x.actions.filter(a=>a.action==='capture').map(a=>x.key+'--'+a.key),x.key])].map(state=>({page:s.page.key,url:s.page.url,profile:s.profile,orientation:s.orientation,state,kind:'interaction'})));
 if(planned.length>100)throw Error('At most100 planned captures per run');return {slots,planned};
}
async function execute(scenarios,adapter,save){
 for(const s of scenarios){adapter.start?.(s.key);const checks=[];for(const a of s.actions){
  switch(a.action){
   case 'click':await adapter.click(a);break;
   case 'scroll':await adapter.scroll(a.selector);break;
   case 'wait':await adapter.sleep(a.ms);break;
   case 'visible':{const expected=a.expected!==false,actual=await adapter.visible(a.selector,expected,a.timeoutMs??5000);checks.push({selector:a.selector,expected,actual});if(actual!==expected){await save(s.key,checks,'assertion-failed');const e=Error('Visibility assertion failed: '+a.selector);e.kind='assertion-failed';throw e;}break;}
   case 'capture':await save(s.key+'--'+a.key,[...checks]);break;
   default:throw Error('Unsupported action');
  }
 }await save(s.key,checks);}
}
// Runs in browser context. Keep project names, widget IDs and stylesheet heuristics out.
function inspect(selectors){
 const describe=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {tag:e.tagName,id:e.id,classes:typeof e.className==='string'?e.className:'',rect:{x:r.x,y:r.y,width:r.width,height:r.height},style:Object.fromEntries(['display','visibility','opacity','position','zIndex','width','height','minWidth','minHeight','maxWidth','maxHeight','aspectRatio','transform','overflow'].map(k=>[k,s[k]])),src:e.tagName==='IFRAME'?e.getAttribute('src'):null};};
 return {url:location.origin+location.pathname,title:document.title,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},scrollY,fonts:document.fonts.status,userAgent:navigator.userAgent,nodes:selectors.flatMap(selector=>[...document.querySelectorAll(selector)].slice(0,30).map(e=>({selector,...describe(e),ancestors:[e.parentElement,e.parentElement?.parentElement,e.parentElement?.parentElement?.parentElement].filter(Boolean).map(describe)})))};
}
// Element descendants must not bypass submit/upload/download guards.
function targetInfo(e){const control=e.closest('button,input,select,textarea,a,[role=button]')||e;return {unsafe:control.matches('input,select,textarea,[download]')||(control.tagName==='BUTTON'&&control.form&&control.type==='submit')||control.matches('button[type=submit]'),label:control.getAttribute('aria-label')||control.innerText?.trim()||control.textContent?.trim()||'',rect:(()=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};})()};}
function isVisible(e){if(!e)return false;const r=e.getBoundingClientRect();if(r.width<=0||r.height<=0)return false;for(let n=e;n;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||Number(s.opacity)===0)return false;}return true;}
function samePage(actual,expected){const a=new URL(actual),b=new URL(expected);return a.origin===b.origin&&a.pathname.replace(/\/$/,'')===b.pathname.replace(/\/$/,'')&&!a.search&&!a.username&&!a.password;}
function safariVersion(capabilities,ua){return capabilities.browserVersion||ua?.match(/Version\/([0-9.]+)/)?.[1]||'unknown';}
module.exports={validate,execute,inspect,targetInfo,isVisible,samePage,safariVersion};
