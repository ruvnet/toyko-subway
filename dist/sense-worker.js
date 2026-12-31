import {scoring} from './stop-score.js';
import {tracker} from './fusion.js';
const geography=fetch('./stations.geo.json').then(r=>r.json()).catch(()=>null);
let engine,score,queue=scoring().then(f=>score=f).catch(()=>{});
self.onmessage=({data:e})=>{
 queue=queue.then(async()=>{
  const emit=o=>postMessage({...o,token:e.token});
  if(e.type==='clear'){engine=null;return}
  if(e.type==='start'){

   try{score??=await scoring()}catch{emit({degraded:true})}
   engine=tracker(e.steps,e.i,score||(()=>0));return
  }
  if(e.type==='fix'){const geo=await geography;if(geo)emit(engine.fix(e.fix,geo,e.now))}else emit(engine.motion(e.samples,e.now,e.rotation))
 }).catch(()=>postMessage({failed:true,token:e.token}))
}

