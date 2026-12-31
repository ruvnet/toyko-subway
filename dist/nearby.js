import {matchStation} from './position.js';
export function nearby({provider,load,show,allowed,position=()=>{}}){
 let generation=0,watch=null,expiry,seq=0,blocked=false;
 function clear(){clearTimeout(expiry);show(null);position(null)}
 function stop(){
  generation++;seq++;
  if(watch!=null)provider.clearWatch(watch);
  watch=null;clear()
 }
 function start(retry=false){
  if(retry)blocked=false;
  if(!provider||blocked||watch!=null||!allowed())return;
  const id=++generation;
  function fail(e){
   if(generation!==id)return;
   seq++;clear();
   if(e.code===1){blocked=true;stop()}
  }
  try{
   watch=provider.watchPosition(async p=>{
    if(generation!==id)return;
    const n=++seq;
    const geo=await load().catch(()=>null);
    if(generation!==id||n!==seq||!allowed())return;
    const m=geo&&matchStation(p,geo),row=m?.rows[0];
    clearTimeout(expiry);
    if(!m||['invalid','weak','stale'].includes(m.status)||p.coords.accuracy>120)return clear();
    position([p.coords.longitude,p.coords.latitude,p.coords.accuracy],p.timestamp,p.coords.speed)
    if(m.status!=='near'||row.meters>300){show(null);expiry=setTimeout(clear,Math.max(0,p.timestamp+20000-Date.now()));return}
    show(row.id);expiry=setTimeout(clear,Math.max(0,p.timestamp+20000-Date.now()))
   },fail,{enableHighAccuracy:true,maximumAge:10000,timeout:18000})
  }catch{stop()}
 }
 return {start,stop}
}
