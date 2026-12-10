// In-memory cache of public static assets only. HTML and API responses always
// come from the server. Respect no-store/private/no-cache and cookie responses.
const cache=new Map(),served=new WeakSet();let bytes=0,hits=0,misses=0;
const limit=256*1024*1024;
const eligible=r=>r.method()==='GET'&&['image','font','stylesheet','script'].includes(r.resourceType());
const key=r=>{const h=r.headers();return JSON.stringify([r.url(),h['user-agent'],h.accept,h.origin,h.dpr,h.width,h['viewport-width'],h['sec-ch-prefers-color-scheme']]);};
async function installReadOnlyRoutes(context, options={}){
 await context.route('**/*',async route=>{const r=route.request();if(!['GET','HEAD','OPTIONS'].includes(r.method())||/googletagmanager|google-analytics|connect\.facebook|clarity\.ms|doubleclick/.test(r.url()))return route.abort('blockedbyclient');
 if(options.cache===true&&eligible(r)){const k=key(r),entry=cache.get(k);if(entry&&Date.now()-entry.createdAt<300000){hits++;served.add(r);cache.delete(k);cache.set(k,entry);return route.fulfill({status:200,headers:entry.headers,body:entry.body});}misses++;}return route.continue();});
 context.on('response',async response=>{try{const r=response.request();if(options.cache!==true||served.has(r)||response.status()!==200||!eligible(r))return;const headers=await response.allHeaders();if(/no-store|private|no-cache|max-age=0(?:\D|$)/i.test(headers['cache-control']||'')||headers['set-cookie']||(/cookie|authorization|\*/i.test(headers.vary||'')))return;const body=await response.body();if(body.length>8*1024*1024)return;delete headers['content-encoding'];delete headers['content-length'];delete headers['transfer-encoding'];const k=key(r);if(cache.has(k))bytes-=cache.get(k).body.length;cache.set(k,{headers,body,createdAt:Date.now()});bytes+=body.length;while(bytes>limit&&cache.size){const first=cache.keys().next().value;bytes-=cache.get(first).body.length;cache.delete(first);}}catch{}});
}
module.exports={installReadOnlyRoutes,stats:()=>({hits,misses,entries:cache.size,bytes,scope:'public static assets; no HTML/API cache',maxAgeMs:300000})};
