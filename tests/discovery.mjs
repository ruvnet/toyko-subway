import {searchIndex} from '../dist/search.js';
import {discovery} from '../dist/discover.js';
import {planner,graphNetwork} from '../dist/routing.mjs';
import {guides} from '../dist/guides.js';
import init,{RvLite} from '../dist/vendor/rvlite.js';
import net from '../dist/network.json' with {type:'json'};
import fs from 'node:fs';
import assert from 'node:assert/strict';
const wasm=k=>({module_or_path:fs.readFileSync('dist/vendor/'+k+'_bg.wasm')});
await init(wasm('rvlite'));
const db=RvLite.default(),route=planner(graphNetwork(net,db));
const index=await searchIndex(net.stations,wasm('ruvector_wasm'));
const poi=discovery(net.stations,db,index.placeIndex);
console.log({joined:poi.joined,terms:poi.count,triples:db.triple_count()});
const times=new Map(route.reach('G18'));
for(const q of ['sushi within 25 min','寿司25分以内','sushi under 22 minutes','suhsi','cofee','books','anime','sakura','temples','sushi','coffee','tower','gardens','fish market','skytree','soba','xyzzy']) console.log(q,poi.search(q,times).hits);
assert(poi.joined);assert(poi.count>60);
for(const p of guides)for(const q of [p.en,p.ja])assert(poi.search(q,times).hits.includes(p.id),q);
for(const s of net.stations){
 const matrix=route.reach(s.id);
 assert.equal(matrix.length,216);
 for(const [id,m] of matrix)assert.equal(m,route(s.id,id).minutes)
}
const queries=[['sushi within 25 min',['H11']],['寿司25分以内',['H11']],['sushi under 22 minutes',[]],['sushi 28min',['H11','Y22']],['suhsi',['H11','Y22']],['cofee',['Z11']],['sakura',['G16','M10']],['anime',['H16']],['books',['Z07']],['xyzzy',[]]];
for(const [q,want] of queries)assert.deepEqual(poi.search(q,times).hits,want,q);
const fallback=discovery(net.stations);
assert.deepEqual(fallback.search('寿司25分以内',times).hits,['H11']);
for(const s of net.stations){
 const local=new Map(route.reach(s.id));
 for(const m of [0,10,20,30,45]){
  const got=poi.search(m+' min',local).hits;
  const want=guides.filter(p=>local.get(net.stations.find(a=>a.codes.includes(p.code)).id)<=m);
  assert.deepEqual(got.sort(),want.map(p=>p.id).sort())
 }
}
console.log('Passed 46656 travel estimates, 1080 budget comparisons, 70 guide names, query fixtures and fallback.');
assert.deepEqual(poi.search('sushi within 25 min',times).times,[22]);
assert.deepEqual(poi.search('sushi within 30 min',times).times,[22,28]);
