import {rehearsal} from '../dist/probe.js';
import geo from '../dist/stations.geo.json' with {type:'json'};
import fs from 'node:fs';
import assert from 'node:assert/strict';
for(const mode of ['tunnel','fix','gap']){
 const frames=await rehearsal(mode,{module_or_path:fs.readFileSync('dist/vendor/ruvector_wasm_bg.wasm')},geo);
 console.log(mode,frames.filter(r=>r.alert?.at===r.t).map(r=>[r.t,r.i,r.confidence,r.alert.type,r.gps]));
 assert.equal(frames.length,301);
 assert.equal(frames.at(-1).alert.type,mode==='gap'?'check':'arrive');
 assert.equal(frames.at(-1).gps,mode==='fix'?2:0);
 assert(frames.every((r,t)=>r.confidence>=0&&r.confidence<=100&&(!t||r.i>=frames[t-1].i)));
 if(mode==='gap')assert(frames.slice(145).every(r=>r.hold&&r.i===1));
}
