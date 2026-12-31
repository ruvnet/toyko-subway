import {loadRuntime} from '../dist/vendor/fann/src/index.js';
import {writeFileSync} from 'node:fs';
let seed=1628;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const rt=await loadRuntime({simd:false});
let model={schema:'ruv-fann.dense-layers/1',layers:[[4,8,'Tanh'],[8,1,'Sigmoid']].map(([inputs,outputs,activation])=>({inputs,outputs,activation,weights:Array.from({length:inputs*outputs},()=>rand()-.5),bias:Array(outputs).fill(0),steepness:1}))};
// Synthetic stop vs short pauses and hand motion. Output is a ranking signal only.
for(let i=0;i<12;i++){
 let inputs=[],targets=[];
 for(let j=0;j<512;j++){
  const positive=rand()<.5;
  const f=[.48+rand()*.52,.55+rand()*.45,.66+rand()*.34,rand()*.12];
  let k=j%4;if(!positive)f[k]=k===3?.28+rand()*.72:rand()*[.36,.4,.47][k];
  inputs.push(...f);targets.push(positive?.96:.04)
 }
 model=rt.train(model,{inputs:Float64Array.from(inputs),targets:Float64Array.from(targets),rows:512,epochs:65,learningRate:.025,optimizer:'adamw'}).model
}
writeFileSync('dist/stop-model.js','export default '+JSON.stringify(model)+';\n')
