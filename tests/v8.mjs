import assert from 'node:assert/strict';
import {outings,alternatives,geographic} from '../dist/atlas.js';
import {planner} from '../dist/routing.mjs';
import {guides} from '../dist/guides.js';
import {probe} from '../dist/probe.js';
import {tracker} from '../dist/fusion.js';
import net from '../dist/network.json' with {type:'json'};
import geo from '../dist/stations.geo.json' with {type:'json'};
import fs from 'node:fs';
const route=planner(net);
const test=outings(net,guides,route,{origin:'G18',end:'G01',interest:'food',minutes:180,maxTransfers:3});
assert(test.best.length>0);
for(const b of test.best){
 assert.equal(b.total,b.legs.reduce((n,l)=>n+l.t,0)+b.ids.reduce((n,id)=>n+10+guides.find(p=>p.id===id).m,0));
 assert(b.total<=180&&b.transfers<=3);assert.equal(b.legs.at(-1).b,'G01');
}
const alt=alternatives(net,planner,{avoid:['G'],noWalk:true});
assert(!alt('G01','G19').legs.some(l=>l.line==='G'||l.kind==='walk'));
assert.equal(alt('G18','G19'),null);
assert(geographic(net,geo).every(p=>p.lat>35&&p.lon>139));
const rows=await probe({module_or_path:fs.readFileSync('dist/vendor/ruvector_wasm_bg.wasm')});
assert(rows.every(r=>r.pass===32));
const tr=tracker([{id:'G18'},{id:'G19'}],0,()=>1);
for(let i=0;i<12;i++)tr.motion(Float32Array.of(.3,.3,.3),1000*i,140);
assert(tr.view().hold&&tr.view().i===0);
console.log(test.tested,rows.map(r=>r.pass),'passed');
assert(test.converged && test.pushes>0 && test.residual<.01);
const likes=outings(net,guides,route,{origin:'G19',end:'G19',interest:'saved',likes:['G19'],minutes:100});
assert.deepEqual(likes.best[0].ids,['G19']);
console.log('Local graph',test.pushes,test.residual)
