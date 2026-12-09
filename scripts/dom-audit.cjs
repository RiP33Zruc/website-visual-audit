// Pure browser-side reads. Editorial exclusions apply to every measurement.
module.exports=function(options={}){
 const excluded=options.excludeEditorial?(options.editorialSelectors||[]):[];
 const outside=e=>!excluded.some(s=>e.closest(s));
 const visible=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0)return false;}return true;};
 const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,w:r.width,h:r.height}};
 const props=['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','maxWidth','width','height','paddingTop','paddingRight','paddingBottom','paddingLeft','gap','aspectRatio','objectFit','objectPosition','overflowX','overflowY','overflowWrap','wordBreak','whiteSpace','position','zIndex','borderTopRightRadius'];
 const desc=e=>({tag:e.tagName,id:e.id,classes:typeof e.className==='string'?e.className:'',...box(e),text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,400),style:Object.fromEntries(props.map(p=>[p,getComputedStyle(e)[p]]))});
 const clipping=e=>{let b=box(e),left=b.x,right=b.x+b.w;for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(/hidden|clip|auto|scroll/.test(s.overflowX)){const r=p.getBoundingClientRect();left=Math.max(left,r.left);right=Math.min(right,r.right);}}return {left,right,width:Math.max(0,right-left)}};
 const rangeRects=e=>{const range=document.createRange();range.selectNodeContents(e);return [...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>({x:r.x,y:r.y+scrollY,w:r.width,h:r.height}));};
 const query=s=>[...document.querySelectorAll(s)].filter(e=>outside(e)&&visible(e));
 const headings=query('h1,h2,h3,h4,h5,h6').map(e=>({...desc(e),scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,clip:clipping(e),textRects:rangeRects(e)}));
 const contacts=query('a[href^="mailto:"],a[href^="tel:"]').map(e=>({...desc(e),href:e.getAttribute('href'),textRects:rangeRects(e)}));
 const media=query('img,video,iframe').map(e=>({...desc(e),src:e.currentSrc||e.src,complete:e.complete,naturalWidth:e.naturalWidth,naturalHeight:e.naturalHeight}));
 const units=query(options.excludeEditorial?'header,footer,#brxe-cscol1 > :not(#brxe-csbody),#brxe-csrels,#brxe-bpcol1 > :not(#brxe-mlqqzk),#brxe-bpcats':'header,footer,main section').map(desc);
 const candidates=query('h1,h2,h3,p,label,input,textarea,button,a.brxe-button,img').filter(e=>clipping(e).width>2);
 const overlaps=[];for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){const a=candidates[i],b=candidates[j];if(a.contains(b)||b.contains(a))continue;const ar=box(a),br=box(b),w=Math.min(ar.x+ar.w,br.x+br.w)-Math.max(ar.x,br.x),h=Math.min(ar.y+ar.h,br.y+br.h)-Math.max(ar.y,br.y);if(w>8&&h>8&&w*h>Math.min(ar.w*ar.h,br.w*br.h)*.2&&overlaps.length<60)overlaps.push({a:desc(a),b:desc(b),intersection:{w,h},status:'candidate-needs-visual-review'});}
 return {url:location.href,title:document.title,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},document:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,clientWidth:document.documentElement.clientWidth},fonts:document.fonts.status,cssSupport:{bevel:CSS.supports('corner-shape','bevel'),dvh:CSS.supports('height','100dvh'),svh:CSS.supports('height','100svh')},headings,contacts,media,units,typography:query('p,label,button,.brxe-container').map(desc),overlaps,excluded:excluded.flatMap(s=>[...document.querySelectorAll(s)].map(e=>({selector:s,...box(e)}))),cookieVisible:!!document.querySelector('.mhcookie-accept-required')&&[...document.querySelectorAll('.mhcookie-accept-required')].some(visible)};
};
