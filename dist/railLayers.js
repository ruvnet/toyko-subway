import {unpack} from './rvf.js'
import {fetchLive} from './service.js'
export function layers(data,s,notify){
 let controller,refresh,expiry,feed,notices=[],errors=[],busy=false,cycle=0
 function prune(){
  const time=Date.now()
  s.vehicles=s.vehicles.filter(x=>x.until>time)
  notices=notices.filter(x=>x.until>time)
  notify()
 }
 function stop(){
  cycle++;controller?.abort();controller=null
  clearTimeout(refresh);clearInterval(expiry);s.vehicles=[];notices=[];errors=[];busy=false
 }
 async function load(){
  if(document.hidden&&controller){refresh=setTimeout(load,15000);return}
  const id=cycle
  controller=new AbortController()
  const {signal}=controller
  const abort=setTimeout(()=>controller?.signal===signal&&controller.abort(),15000)
  busy=true;notify()
  try{
   feed??=(await unpack(await fetch('./service.rvf',{signal}).then(r=>r.arrayBuffer()),['service'])).service
   const kinds=['Train','Bus','TrainInformation']
   const results=await Promise.allSettled(kinds.map(k=>fetchLive(k,feed,data,signal)))
   if(id!==cycle)return
   errors=kinds.filter((k,i)=>!results[i].value?.length)
   s.vehicles=results.slice(0,2).flatMap(r=>r.value||[])
   notices=results[2].value||[]
  }catch{if(id===cycle)errors=['Toei']}
  finally{clearTimeout(abort);if(id===cycle){busy=false;prune();refresh=setTimeout(load,45000)}}
 }
 return {get on(){return !!controller},get busy(){return busy},get errors(){return errors},get notices(){return notices},get blocked(){return new Set(notices.filter(x=>x.halt&&x.until>Date.now()).map(x=>x.l))},stop,toggle(){if(controller){stop();notify()}else{expiry=setInterval(prune,5000);load()}}}
}
