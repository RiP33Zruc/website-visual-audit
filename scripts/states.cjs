'use strict';
// Small, declarative read-only interaction runner. No JS eval, submissions or uploads.
module.exports=async function states(page,scenarios,save){
 for(const scenario of scenarios){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(scenario.key))throw Error('Safe scenario key required');
  const checks=[];
  for(const a of scenario.actions||[]){
   const el=a.selector?page.locator(a.selector).first():null;
   switch(a.action){
    case 'click': {
     if(await el.evaluate(e=>e.matches('input[type=file],input[type=submit],input[type=image],button[type=submit]')||(e.tagName==='BUTTON'&&e.form&&(!e.type||e.type==='submit'))))throw Error('Submitting/upload control forbidden');
     await el.click();break;
    }
    case 'hover':await el.hover();break;
    case 'focus':await el.focus();break;
    case 'fill':if(await el.getAttribute('type')==='file')throw Error('No uploads');await el.fill(String(a.value??''));break;
    case 'key':if(!['Tab','Shift+Tab','Escape','Enter','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(a.key))throw Error('Unsupported key');await page.keyboard.press(a.key);break;
    case 'scroll':await el.scrollIntoViewIfNeeded();break;
    case 'wait':await page.waitForTimeout(Math.min(Number(a.ms)||250,5000));break;
    case 'visible':checks.push({selector:a.selector,expected:a.expected!==false,actual:await el.isVisible()});break;
    case 'validity':checks.push({selector:a.selector,expected:a.expected!==false,actual:await el.evaluate(e=>e.checkValidity())});break;
    case 'reduced-motion':await page.emulateMedia({reducedMotion:a.value==='reduce'?'reduce':'no-preference'});break;
    default:throw Error('Unknown scenario action '+a.action);
   }
  }
  await save(scenario,checks);
 }
};
