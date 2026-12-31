import assert from 'node:assert/strict'
import data from '../dist/transit.json' with {type:'json'}
import {network,stoppingPattern} from '../dist/connections.js'
import {ride} from '../dist/railRide.js'
import {snapshot,current,restore,remainder,suggest,routeString,parseRoute} from '../dist/railState.js'
const g=network(data),{nodes,codes,lines}=data,m=new Set('JWMBPELCXRD')
const legs=stoppingPattern(g.plan(codes.G18,4403,m),lines)
const r=snapshot(legs)
assert.equal(r.sections.length,7)
assert.equal(current(r).l,0)
assert.equal(r.path[2],codes.G16)
assert.equal(restore(JSON.parse(JSON.stringify(r)),nodes,g).sections.length,7)
assert(!restore({...r,sections:[{}]},nodes,g))
assert(!restore({...r,path:['0',1]},nodes,g))
assert(!restore({...r,changes:[999999]},nodes,g))
assert.equal(restore({...r,sections:undefined},nodes,g).sections.length,7)
for(let i=0;i<r.path.length-1;i++){
 const s={...r,at:i},remaining=remainder(s)
 assert.equal(remaining[0].path[0],r.path[i])
 assert.deepEqual(remaining.flatMap(t=>t.path.slice(1)),r.path.slice(i+1))
 assert(current(s).end>i)
}
for(const fast of [false,true])for(const timed of [true,false])for(const nozomi of [false,true]){
 const z={a:codes.G18,b:4403,m,fast,timed,nozomi}
 assert.equal(routeString(parseRoute(routeString(z),nodes)),routeString(z))
}
for(const x of ['x','1.1.1.1.0.J','1.99999.1.1.0.M','1.2.0.0.1.Z','2.3.0.0.0.J<script>','1.2.1.1.1.'])assert(!parseRoute(x,nodes))
globalThis.window={removeEventListener(){}}
const saved=new Map(),load=()=>ride({nodes,g,s:{ja:false},read:(k,x)=>structuredClone(saved.get(k)??x),write:(k,x)=>saved.set(k,structuredClone(x)),T:a=>a,notify(){}})
let a=load()
await a.start(legs)
const t=Date.now()-11000
a.fix(g.pts[r.path[1]],6,t,0)
a.fix(g.pts[r.path[1]],6,t,0)
assert.equal(a.record.at,0)
a.fix(g.pts[r.path[1]],6,t+5000,0)
assert.equal(a.record.at,1)
assert.match(a.notice,/Transfer next/)
a.advance()
assert(a.record.boarding)
assert.equal(a.record.at,2)
a.advance();assert.equal(a.record.at,2)
a=load();await a.start();assert(a.record.boarding)
a.board();assert(!a.record.boarding)
a.advance();assert(a.record.boarding)
a.correct(0);assert(!a.active);assert.equal(a.record.at,0)
await a.start()
const later=r.path.indexOf(4202)
a.fix(g.pts[4202],10,t,0)
assert.equal(a.suggestion,null)
a.fix(g.pts[4202],10,t+5500,0)
assert.equal(a.suggestion,later);assert.equal(a.record.at,0)
a.fix(null);assert.equal(a.suggestion,null)
assert.equal(suggest(r,g.pts,g.pts[4202],10,t,null,22),null)
a.advance(later);assert.equal(a.record.at,later)
a.advance();assert(a.record.boarding)
assert(!JSON.stringify(saved.get('ride15')).includes('latitude'))
a.correct(r.path.length-1);assert(!a.record);assert(!load().record)
await a.start(legs);a.clear();assert(!load().record)
console.log('Passed trip recovery, repeated GPS fixes, paused transfers, route sharing, persistence and arrival checks.')

// A motion worker can report the same segment many times while GPS is absent.
// Its callback runs outside fix(), including when its message is unchanged.
let worker,updates=0
globalThis.window={DeviceMotionEvent:class{},addEventListener(){},removeEventListener(){}}
globalThis.Worker=class{
 constructor(){worker=this}
 postMessage({token}){this.token=token}
 terminate(){}
}
const moving=ride({g,nodes,s:{ja:false},read:(_,fallback)=>fallback,write(){},T:x=>x,notify(){updates++}})
await moving.start(legs)
const between={source:'between',i:0,confidence:42,token:worker.token}
const emit=data=>worker.onmessage({data})
const initial=updates
emit({...between,token:worker.token-1})
assert.equal(updates,initial)
emit(between)
assert.equal(moving.notice,'Motion estimate · low confidence')
for(let i=0;i<20;i++)emit(between)
assert.equal(updates,initial+1)
assert.equal(moving.record.at,0)
emit({...between,alert:true})
assert.equal(moving.notice,'Possible stop · verify sign')
assert.equal(updates,initial+2)
assert.equal(moving.record.at,0)
moving.pause()
emit(between)
assert.equal(updates,initial+2)
console.log('Passed motion prompt deduplication, alert delivery and stale event checks.')
