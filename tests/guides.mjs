import {guides} from '../dist/guides.js';
import assert from 'node:assert/strict';
import net from '../dist/network.json' with {type:'json'};
assert.equal(new Set(guides.map(p=>p.id)).size,35)
for(const p of guides){
 const s=net.stations.find(s=>s.codes.includes(p.code));assert(s)
 assert(p.c.every(k=>['food','views','shops','parks','history','culture'].includes(k)))
 assert(p.m>0&&new URL(p.url).protocol==='https:')
 for(const k of ['en','ja','story','jstory','tip','jtip'])assert(p[k]?.length)
 console.log(p.id,s.en,p.en)
}
