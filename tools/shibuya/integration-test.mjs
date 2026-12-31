// Load the shipped bundle with a minimal DOM and actual Dawn device.
// The virtual clock drives controls and the Three.js animation loop.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {dev,readPixels,errors} from './dawn.mjs'
const html=fs.readFileSync(new URL('../../dist/shibuya/view.html',import.meta.url),'utf8')
const handlers={},ids={}
function element(){
 return {
  clientWidth:390,clientHeight:844,style:{setProperty(k,v){this[k]=v}},
  dataset:{},parentNode:{},firstElementChild:{},lastElementChild:{},
  setAttribute(k,v){this[k]=v},replaceChildren(...nodes){this.nodes=nodes},
  showModal(){this.open=true},close(){this.open=false;this.onclose?.()}
 }
}
for(const [,id] of html.matchAll(/ id="([^"]+)"/g))ids[id]={id,...element()}
for(const [id,value] of Object.entries({quality:'auto',slice:'50',sharpness:'62',light:'night',motion:'on',weather:'clear'}))ids[id].value=value
const {settings,panel,stats,quality,compare,wipe,slice,sharpness,detail,walk,tour,options,view}=ids
const listen=(name,callback)=>{handlers[name]=callback}
Object.assign(document,{getElementById:id=>ids[id],body:element(),addEventListener:listen})
let now=0,nextId=1
const ticks=new Map()
Object.assign(globalThis,{location:{search:''},devicePixelRatio:1,addEventListener:listen,
 matchMedia:query=>({matches:query.includes('coarse')}),
 requestAnimationFrame:callback=>{ticks.set(nextId,callback);return nextId++},
 cancelAnimationFrame:id=>ticks.delete(id)})
async function advance(ms=34){
 now+=ms
 for(const [id,callback] of [...ticks]){
  ticks.delete(id)
  callback(now)
 }
 await dev.queue.onSubmittedWorkDone()
 assert.deepEqual(errors,[])
 assert.equal(document.body.dataset.renderer,'WebGPU')
}
function show(expected){
 settings.onclick()
 assert.match(stats.textContent,expected)
 console.log(stats.textContent)
}
async function setting(key,value){
 ids[key].value=value
 options.onchange({target:ids[key]})
 await advance()
}
await import('../../dist/shibuya/main.js')
for(let i=0;i<600&&!document.body.dataset.renderer;i++)await delay(50)
assert.equal(document.body.dataset.index,'RuVector WASM')
assert.equal(document.body.dataset.renderer,'WebGPU')
await advance()
assert.equal(ids.loading.hidden,true)
assert.equal(compare.hidden,false)
assert.equal(wipe.hidden,true)
show(/Temporal · 324 × 701 to 390 × 844/)
panel.close()
compare.onclick()
assert.equal(wipe.hidden,false)
for(const point of [20,50,80]){
 slice.value=''+point;slice.oninput()
 await advance()
 assert.equal(ids.pin.hidden,true)
 assert.ok(Math.abs(parseFloat(ids.rule.style['--split'])-(22+346*point/100))<1e-5)
}
show(/Temporal/)
sharpness.value='90';sharpness.oninput();await advance()
assert.equal(ids.level.textContent,'90%')
await setting('quality','fast')
assert.match(stats.textContent,/234 × 506 to 390 × 844/)
await setting('light','day');await setting('weather','rain')
assert.match(stats.textContent,/PLATEAU/)
await setting('quality','low')
assert.equal(wipe.hidden,true);assert.equal(compare.hidden,true);assert.equal(detail.hidden,true)
assert.doesNotMatch(stats.textContent,/Temporal/)
await setting('quality','high')
assert.match(stats.textContent,/390 × 844 to 390 × 844/)
await setting('quality','fine')
await setting('motion','off')
await setting('light','night');await setting('weather','clear')
panel.close()
view.clientWidth=844;view.clientHeight=390;handlers.resize()
await advance()
show(/701 × 324 to 844 × 390/)
panel.close()
walk.onclick();await advance();await advance(16100)
assert.match(ids.caption.textContent,/Walk complete · 86 m/)
tour.onclick();await advance();await advance(24100)
assert.match(ids.caption.textContent,/Flight complete/)
document.hidden=true;handlers.visibilitychange()
document.hidden=false;handlers.visibilitychange()
await advance()
const {img}=await readPixels()
assert.ok(new Set(img.data).size>140)
assert.deepEqual(errors,[])
console.log('Bundled controls, WASM, GPU profiles, comparison, orientation, walk, flight and visibility passed')
process.exit(0)
