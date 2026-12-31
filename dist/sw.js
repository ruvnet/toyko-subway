const base=new URL('./',self.location.href),prefix='tokyo-v8-',pointer=new URL('installed.pack',base).href;
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const current=async()=> (await (await caches.open('tokyo-meta')).match(pointer))?.json();
async function handle(cmd,port){
 const prior=await current();
 if(cmd==='remove'){
  await caches.delete('tokyo-meta');
  for(const k of await caches.keys())if(k.startsWith(prefix))await caches.delete(k);
  return port.postMessage({removed:true})
 }
 if(cmd==='status')return port.postMessage({ready:prior?.version,size:prior?.size});
 const pack=await (await fetch(new URL('pack.json',base),{cache:'no-store'})).json();
 const key=prefix+pack.version;
 const c=await caches.open(key),items=Object.entries(pack.files);let done=0;
 try{
  for(let i=0;i<items.length;i+=4){
   await Promise.all(items.slice(i,i+4).map(async([path,hash])=>{
    const url=new URL(path,base)
    let r
    if(path!=='index.html'&&prior?.files?.[path]===hash){
     r=await (await caches.open(prefix+prior.version)).match(url)
     if(r){
      const digest=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer())
      if(r.ok&&Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')===hash){
       if(key!==prefix+prior.version)await c.put(url,r)
       port.postMessage({progress:++done,total:items.length});return
      }
     }
    }
    r=await fetch(url,{cache:'reload'})
    if(path==='shibuya/view.html'){
     // Hosting may append runtime instrumentation after the entry point.
     // Reconstruct and hash the original shell before caching it for offline use.
     const html=await r.text(),end='<script type="module" src="main.js"></script>'
     if(!r.ok||!html.includes(end))throw Error(path)
     r=new Response(html.slice(0,html.indexOf(end)+end.length)+'\n</body></html>\n',{headers:{'Content-Type':'text/html; charset=utf-8'}})
    }
    if(path==='index.html'){
     // The host may inject preview metadata into HTML. Pin the application assets
     // separately and require the expected document and entry points.
     const html=await r.clone().text();
     if(!r.ok||!html.includes('Tokyo Subway Explorer')||!html.includes('src="app.js"')||!html.includes('studio.css'))throw Error(path);
     await c.put(url,r);port.postMessage({progress:++done,total:items.length});return
    }
    const digest=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer());
    if(!r.ok||Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')!==hash)throw Error(path);
    await c.put(url,r);port.postMessage({progress:++done,total:items.length})
   }))
  }
  await (await caches.open('tokyo-meta')).put(pointer,new Response(JSON.stringify(pack)));
  if(prior&&prior.version!==pack.version)await caches.delete(prefix+prior.version);
  port.postMessage({ready:pack.version,size:pack.size})
 }catch(e){if(prior?.version!==pack.version)await caches.delete(key);throw e}
}
let chain=Promise.resolve();
self.addEventListener('message',e=>{const port=e.ports[0];if(!port)return;chain=chain.then(()=>handle(e.data,port)).catch(err=>port.postMessage({failed:true,reason:String(err)}));e.waitUntil(chain)});
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||!url.href.startsWith(base.href)||url.search&&url.pathname!==base.pathname&&url.pathname!==base.pathname+'index.html')return;
 e.respondWith(fetch(e.request).catch(async()=>{
  const p=await current(),path=url.pathname===base.pathname+'shibuya/view'?'shibuya/view.html':url.pathname.slice(base.pathname.length)||'index.html';
  if(!p||!Object.hasOwn(p.files,path))return Response.error();
  return await (await caches.open(prefix+p.version)).match(new URL(path,base))||Response.error()
 }))
});
