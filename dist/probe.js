import {tracker} from './fusion.js';
import {scoring} from './stop-score.js';
export async function probe(wasm){
 const score=await scoring(wasm),stops=['G16','G17','G18','G19'].map(id=>({code:id,out:id,id}));
 let seed=97;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const rows=[];
 for(const [name,mag,len,expected] of [['Ride',.41,84,1],['Idle',.03,90,0],['Shake',2.7,14,0],['Brief',.4,17,0],['Gap',.5,65,0]]){
  let pass=0,trace=[];
  for(let j=0;j<32;j++){
   let tr=tracker(stops,0,score),now=0,r;
   for(let t=0;t<len+12;t++){
    now+=name==='Gap'&&t===15?6000:1000;
    const a=Float32Array.from({length:10},()=>(t<len?mag:.018)*(.8+.4*random()));
    if(t%8===0)a[5]=7;
    r=tr.motion(a,now);if(j===0)trace.push(r.confidence)
   }
   if(r.i===expected&&(!['Gap','Shake'].includes(name)||r.hold))pass++
  }
  rows.push({name,trace,pass})
 }
 return rows
}

// Same samples and estimator as Ride, with a parallel location-only control.
export async function rehearsal(mode,wasm,geo){
 const score=await scoring(wasm);
 geo??=await (await fetch('./stations.geo.json')).json();
 const stops=['G16','G17','G18','G19'].map(id=>({id,code:id,out:id}));
 const fused=tracker(stops,0,score),gps=tracker(stops,0,score),frames=[];
 let now=1000000,alert=null;
 for(let t=0;t<=300;t++){
  now+=1000;
  const phase=t%100,k=Math.floor(t/100);
  const pause=mode==='gap'&&t>=138&&t<145;
  let r=fused.view(),fix=false;
  if(mode==='fix'&&k===1&&(phase===84||phase===89)){
   const [latitude,longitude]=geo.G18[0][0];
   const p={timestamp:now,coords:{latitude,longitude,accuracy:12,speed:0}};
   r=fused.fix(p,geo,now);gps.fix(p,geo,now);fix=true;
  }
  if(!pause&&!fix){
   const amplitude=phase<84&&t<300?.41:.018;
   const samples=Float32Array.from({length:10},(_,j)=>amplitude*(1+.18*Math.sin(7*t+j)));
   if(t%8===0)samples[4]=7;
   r=fused.motion(samples,now)
  }
  if(r.alert)alert={at:t,type:r.alert,i:r.i};
  frames.push({...r,t,alert,gps:gps.view().i,pause,fix});
 }
 return frames
}
