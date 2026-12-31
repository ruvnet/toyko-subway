import {readFileSync,writeFileSync} from 'node:fs';
import {loadRuntime} from '../dist/vendor/fann/src/index.js';
import {features} from '../dist/vendor/fann/features.js';
let seed = 1749;
const random=()=>((seed = (Math.imul(seed, 1664525)+1013904223)>>>0)/4294967296);
const pick = a => a[Math.floor(random()*a.length)];
const data = JSON.parse(readFileSync('../dist/network.json')).stations.map(s => s.en);
const names = [...new Set(data)].sort();
const train = names.filter((_,i)=>i % 5), test = names.filter((_,i)=>!(i % 5));
const inputs=[],targets=[];
const normalize=s=>s.toLowerCase().replace(/[^a-z]/g,'');
function corrupted(s,mode){
  let a=normalize(s).split('');
  let i = Math.floor(random() * (a.length-1));
  if (mode===0) a.splice(i,1);
  if (mode===1) [a[i],a[i+1]] = [a[i+1],a[i]];
  if (mode===2) a[i]=pick('aeioulmtkshn');
  return a.join('');
}
const add=(f,target)=>{
  const row=f.slice();
  row[3] = Math.max(0,Math.min(1, row[3] + .3*(random()-.5)));
  inputs.push(...row);
  targets.push(target);
};
for(const n of train){
  const s = normalize(n);
  const qs=[s,corrupted(s,0),corrupted(s,1),corrupted(s,2),s.slice(0,2+Math.floor(random()*(s.length-2))), n.split('-').at(-1).toLowerCase()];
  for(const q of qs){
    const f=features(q,n);
    add(f,q===s?1:f[1]?.86:f[2]?.78:.72);
    const rivals = train.filter(other=>other!==n && !normalize(other).includes(q));
    if (!rivals.length) continue;
    let top,best=-1;
    for(const candidate of rivals){
      const feat=features(q,candidate);
      const similarity=feat[0] + feat[3]*.3;
      if(similarity>best){top=feat; best=similarity}
    }
    add(top, top[0]>.75 ? .43 : top[0]>.65 ? .21 : .05);
    add(features(q,pick(rivals)),.02);
  }
}
let model={schema:'ruv-fann.dense-layers/1',layers:[[4,6,'Tanh'],[6,1,'Sigmoid']].map(([inputs,outputs,activation])=>({
  inputs,outputs,activation,weights:Array.from({length:inputs*outputs},()=>random()-.5),bias:Array(outputs).fill(0),steepness:1
}))};
const rt=await loadRuntime({simd:false});
let losses=[];
const order=Array.from({length:targets.length},(_,i)=>i);
for(let i=order.length-1;i>0;i--){ const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]; }
for(let pass=0;pass<6;pass++) {
  for(let a=0;a<order.length;a+=512){
    const ids = order.slice(a,a+512);
    const result=rt.train(model,{inputs:Float64Array.from(ids.flatMap(i=>inputs.slice(4*i,4*i+4))),targets:Float64Array.from(ids.map(i=>targets[i])), rows:ids.length,epochs:80,learningRate:.04/(pass+1),optimizer:'adamw'});
    model = result.model;
    losses.push([result.initialLoss,result.finalLoss]);
  }
}
const network = rt.prepare(model,{maxRows:512});
let samples=0,top1=0,top3=0;
for(const n of test) for(let i=0;i<3;i++){
  const q=corrupted(n,i);
  if (q===normalize(n)) continue;
  const row=Float64Array.from(names.flatMap(c=>features(q,c)));
  const vals=network.predict(row);
  const order=names.map((c,k)=>[c,vals[k]]).sort((a,b)=>b[1]-a[1]);
  const idx=order.findIndex(c=>c[0]===n);
  if(idx===0) top1++;
  if(idx<=2) top3++;
  samples++;
}
network.dispose();
console.log({names:names.length,trainingStations:train.length,testStations:test.length,pairs:targets.length,firstLoss:losses[0][0],lastLoss:losses.at(-1)[1],samples,top1,top3});
writeFileSync('../dist/vendor/fann/station-model.js','// Station search model trained with ruv-fann 0.3.0 and AdamW on synthetic name edits.\nexport default '+JSON.stringify(model)+';\n');
