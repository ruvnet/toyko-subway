import {searchIndex} from '../dist/search.js';
import fs from 'node:fs';import assert from 'node:assert/strict';
const {stations}=JSON.parse(fs.readFileSync('dist/network.json'));
const {find,state}=await searchIndex(stations,{module_or_path:fs.readFileSync('dist/vendor/ruvector_wasm_bg.wasm')});
assert.equal(state.vectors,216);assert.ok(state.neural);
const time=[];let top1=0,top3=0,N=0,pass=0;
for(let s of stations){
 for(const q of [s.en,s.ja,...s.codes]){
  const t=performance.now();let ids=find(q);time.push(performance.now()-t);assert.equal(ids[0],s.id,q);pass++;
 }
}
const test=[...stations].sort((a,b)=>a.en<b.en?-1:1).filter((x,i)=>i%5===0);
for(const s of test){
 const original=s.en.toLowerCase().replace(/[^a-z]/g,'');
 for(let j=0;j<original.length-1;j++){
  const a=original.split('');[a[j],a[j+1]]=[a[j+1],a[j]];const q=a.join('');
  if(q===original)continue;
  let ids=find(q);N++;if(ids[0]===s.id)top1++;if(ids.slice(0,3).includes(s.id))top3++;
 }
}
time.sort((a,b)=>a-b);console.log({...state,exact:pass,top1,top3,syntheticTranspositions:N,p50:time[361],p95:time[Math.floor(time.length*.95)]});
for(let [q,target] of [['shibya','G01'],['tawaramchi','G18'],['ginza','G09'],['新宿','M08'],['shinjku','M08'],['sensoji','G19'],['skytree','Z14']])assert.equal(find(q)[0],target,q)
