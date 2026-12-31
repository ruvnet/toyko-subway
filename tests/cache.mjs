// Exercise the worker against memory-backed caches, online then offline.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const handlers={},store=new Map(),url='https://example.test/';
let count=0;let online=true,corrupt=false;
const caches={open:async k=>{
 if(!store.has(k))store.set(k,new Map());
 const c=store.get(k);return {match:async u=>c.get(String(u))?.clone(),put:async(u,r)=>c.set(String(u),r)}
},delete:async k=>store.delete(k),keys:async()=>[...store.keys()]};
const self={location:{href:url+'sw.js'},addEventListener:(k,fn)=>handlers[k]=fn};
vm.runInNewContext(fs.readFileSync('dist/sw.js','utf8'),{caches,self,URL,Response,crypto,fetch:async u=>{
 if(!online)throw Error('offline');
 count++;const path=new URL(u).pathname.slice(1);
 if(path==='shibuya/view.html')return new Response(fs.readFileSync('dist/'+path,'utf8').replace('</body>','<script>/* host */</script></body>'))
 return new Response(corrupt&&path==='atlas.js'?'bad':fs.readFileSync('dist/'+path))
}});
async function cmd(data){
 let message,work;
 handlers.message({data,ports:[{postMessage:m=>message=m}],waitUntil:p=>work=p});
 await work;return message
}
async function load(path){
 let request;handlers.fetch({request:new Request(url+path),respondWith:p=>request=p});return request
}
corrupt=true;assert((await cmd('save')).failed);assert(!(await cmd('status')).ready);
corrupt=false;const save=await cmd('save');assert(save.ready)
count=0;assert((await cmd('save')).ready);assert.equal(count,2)
const meta=await caches.open('tokyo-v8-'+save.ready)
await meta.put(url+'atlas.js',new Response('corrupt'))
count=0;assert((await cmd('save')).ready);assert.equal(count,3)
online=false;
const pack=JSON.parse(fs.readFileSync('dist/pack.json'));
for(const p of Object.keys(pack.files))assert.deepEqual(Buffer.from(await (await load(p)).arrayBuffer()),fs.readFileSync('dist/'+p));
assert((await (await load('shibuya/view')).text()).includes('Shibuya 3D'));
assert((await (await load('')).text()).includes('Tokyo Subway Explorer'));
for(const u of ['?ride=g18usj&v=16','?ride=kix','index.html?v=16','?trip=216.4403.1.0.1.JC'])assert((await (await load(u)).text()).includes('Tokyo Subway Explorer'))
assert.equal((await load('companion.zip')).type,'error');
assert((await cmd('remove')).removed);assert.equal((await load('')).type,'error');
console.log('Offline replay passed',Object.keys(pack.files).length,'files, root navigation, checksum failure and removal')
