import {scoring} from '../dist/stop-score.js';
import {tracker} from '../dist/fusion.js';
import {hampel,motionSamples} from '../dist/ruview.js';
import {rideStops} from '../dist/position.js';
import {planner} from '../dist/routing.mjs';
import net from '../dist/network.json' with {type:'json'};
import geo from '../dist/stations.geo.json' with {type:'json'};
import fs from 'node:fs';import assert from 'node:assert/strict';
const db=Object.fromEntries(net.stations.flatMap(s=>s.codes.map(c=>[c,s])));
const score=await scoring({module_or_path:fs.readFileSync('dist/vendor/ruvector_wasm_bg.wasm')});
const steps=rideStops(planner(net)('G18','G01'),db);
let x,now=1e8;const reset=(i=0)=>x=tracker(steps,i,score);
function samples(n,mag){let a=[];while(n--){now+=1000;const r=x.motion(Float32Array.from({length:10},(_,i)=>mag*(1+.25*Math.sin(i+now))),now);if(r.alert)a.push(r.alert)}return a}
function fix(id,acc=12,speed=0){
 now+=5000;const [latitude,longitude]=geo[id][0][0];return x.fix({timestamp:now,coords:{longitude,latitude,accuracy:acc,speed}},geo,now)
}
assert.deepEqual([...hampel(Float32Array.of(1,1,1,22,1,1,1))],[1,1,1,1,1,1,1]);
let n=0;const receive=motionSamples(()=>n++);for(let i=0;i<600;i++)receive({acceleration:{x:.5,y:.2,z:0}},i*1000/60);assert.ok(n>=8&&n<=10);
reset();assert.deepEqual(samples(420,0),[]);assert.deepEqual(samples(12,.55),[]);assert.deepEqual(samples(60,0),[]);
reset();for(let j=0;j<3;j++){samples(80,.45);assert.deepEqual(samples(14,.02),[j===2?'check':'stop'])}assert.equal(x.view().i,3);assert.ok(x.view().hold);
reset(5);samples(70,.47);assert.deepEqual(samples(14,0),['transfer']);
reset(steps.length-2);samples(89,.22);assert.deepEqual(samples(100,0),['arrive']);
reset();samples(45,.32);now+=30000;assert.deepEqual(samples(12,.01),['check']);
reset();assert.equal(fix('G17',500).i,0);assert.equal(fix('G17',10,12).i,0);assert.equal(fix('G17').i,0);assert.equal(fix('G17').alert,'stop');assert.equal(fix('G17').alert,undefined);
reset();samples(13,2.9);assert.equal(x.view().i,0);
const bench=[];for(let i=0;i<2000;i++){const t=performance.now();score([.9,.85,.9,.02]);bench.push(performance.now()-t)}
console.log('Fusion tests passed. Warm scoring p95 ms',bench.sort((a,b)=>a-b)[1900]);
reset();samples(82,.37);now-=5000;fix('G18');assert.deepEqual(samples(10,.01),[]);assert.equal(x.view().i,0);
reset();samples(90,0);assert.ok(x.view().confidence<55);
reset();samples(80,.35);assert.equal(fix('G01').i,0);assert.equal(fix('G01').i,0);
