import {createIndex} from './index.js'
import {makeClearance} from './clearance.js'
import {places,route,clamp,flight,portrait,landscape} from './city.js'
import {imageAsset} from './surface.js'
import {map2D} from './map.js'
const $=id=>document.getElementById(id),view=$('view'),panel=$('panel'),pin=$('pin')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const start={x:7,y:2,z:6,d:166,yaw:.47,tilt:.7},v={...start},target={...start}
const segments=route.slice(1).map(([x,z],i)=>Math.hypot(x-route[i][0],z-route[i][1]))
const total=segments.reduce((a,b)=>a+b)
function position(f){
 let m=f*total
 for(let i=0;i<segments.length;i++){
  if(m<=segments[i])return route[i].map((x,k)=>x+(route[i+1][k]-x)*m/segments[i])
  m-=segments[i]
 }
 return route.at(-1)
}
const indexPromise=createIndex(places)
let graphics,city,index,selection=places[0],mode='',progress=0,walker=null
let flightFrames=[],report="",protect
let scale=.83,split=false,settle=0,headroom=0,splitAt=.5
const coarse=matchMedia('(pointer:coarse)').matches
function temporal(){return graphics.temporal&&!battery()}
function controls(){
 const supported=!!graphics.temporal
 $('fast').hidden=$('fine').hidden=!supported
 if(!supported&&['fast','fine'].includes($('quality').value))$('quality').value='auto'
 $('high').textContent=supported?'Native AA':'High'
 if(!temporal())split=false
 $('compare').hidden=$('detail').hidden=!temporal()
 $('compare').setAttribute('aria-pressed',String(split))
 $('compare').lastElementChild.textContent=split?'Done':'Compare'
 $('wipe').hidden=!split
 $('status').textContent=graphics.backend+(temporal()?' · Temporal':' · Model')
 $('guide').textContent=supported?
 'Compare divides a single frame between the raw input and the enhanced view. Adaptive varies input resolution with frame rate. Performance uses 60% per axis, Quality 83% and Native AA 100%. Battery saver turns reconstruction off.':
 'Adaptive adjusts resolution for smoother motion. Battery saver limits rendering to 24 frames per second. Temporal reconstruction needs WebGPU.'
}
function options(){
 if(!temporal())return false
 const quality=$('quality').value
 return {scale:quality==='high'?1:quality==='fine'?.83:quality==='fast'?.6:scale,
  sharp:Number($('sharpness').value)/100,split:split?splitAt:0}
}
function updateSplit(){
 const px=22+(w-44)*Number($('slice').value)/100
 splitAt=px/w
 $('rule').style.setProperty('--split',px+'px')
 $('slice').setAttribute('aria-valuetext',Math.round(splitAt*100)+'% input')
}
function reset(){
 graphics.reset?.();settle=temporal()?10:0;headroom=0;count=sample=0
 invalidate()
}
let w,h,dpr,auto=1.65,dirty=true,elapsed=0,stamp=0,count=0,sample=0,fps=0,raf=0,changing=false
const useMotion=()=>$('motion').value==='on'
const battery=()=>$('quality').value==='low'
if(reduced)$('motion').value='off'
function resize(){
 if(!graphics)return
 const wasHome=!mode&&selection===places[0]&&Object.keys(start).every(k=>target[k]===start[k])
 const changed=w!==view.clientWidth||h!==view.clientHeight
 w=view.clientWidth;h=view.clientHeight
 if(!w||!h)return
 Object.assign(start,w<h?portrait:landscape)
 if(wasHome&&changed){Object.assign(target,start);if(!stamp)Object.assign(v,start)}
 const setting=$('quality').value
 dpr=Math.min(devicePixelRatio,battery()?1:temporal()||setting==='high'?2:auto,Math.sqrt(1400000/w/h))
 graphics.resize(w,h,dpr);updateSplit();reset()
}
function request(){if(!raf&&!document.hidden&&graphics)raf=requestAnimationFrame(frame)}
function invalidate(){dirty=true;request()}
function details(){
 $('place').textContent=selection.name
 $('caption').textContent=mode==='walk'?'Illustrative walk · '+Math.floor(progress*total)+' / '+Math.round(total)+' m':selection.note
 $('tour').lastElementChild.textContent=mode==='tour'?'Stop flight':'Fly over'
 $('walk').lastElementChild.textContent=mode==='walk'?'Stop walk':'Preview walk'
 for(const id of ['tour','walk'])$(id).setAttribute('aria-pressed',String(mode===id))
 pin.firstElementChild.textContent=mode==='walk'?'QFRONT':selection.name
}
function stop(){
 if(mode){v.yaw=Math.atan2(Math.sin(v.yaw),Math.cos(v.yaw));Object.assign(target,v);mode='';walker=null;details()}
 invalidate()
}
function select(p){
 stop();selection=p
 Object.assign(target,p===places[0]?start:{x:p.x,z:p.z,y:p.h*.52,d:Math.max(100,p.h*1.8),yaw:.29,tilt:p.h>60?.76:1.03})
 details();invalidate()
}
function play(which){
 if(mode===which){stop();return}
 select(places[0]);mode=which;progress=0;flightFrames=[]
 if(which==='walk')walker=route[0]
 details()
}
function tick(dt){
 if(!mode)return
 progress=Math.min(1,progress+dt/(mode==='tour'?24:16))
 const t=progress
 if(mode==='tour'){
  Object.assign(target,flight(start,t))
  if(stamp)flightFrames.push(dt)
 }else{
  walker=position(t)
  Object.assign(target,{x:walker[0],z:walker[1],y:1,d:69,tilt:1.33-.24*t,yaw:.72-.29*t})
  $('caption').textContent='Illustrative walk · '+Math.round(t*total)+' / '+Math.round(total)+' m'
 }
 if(t===1){
  const walked=mode==='walk';stop()
  if(walked){selection={...places[3],x:-10,z:-24.5,h:0};details();$('caption').textContent='Walk complete · '+Math.round(total)+' m'}
  else{
   Object.assign(target,start)
   const frames=flightFrames.sort((a,b)=>a-b)
   const avg=frames.length/frames.reduce((a,b)=>a+b,0)
   report='Last flight · '+graphics.backend+' · '+avg.toFixed(1)+' fps average · '+Math.round(frames[Math.floor(frames.length*.95)]*1000)+' ms p95 frame interval'
   $('caption').textContent='Flight complete · '+avg.toFixed(1)+' fps average'
  }
 }
}
function label(){
 const focus=mode==='walk'?{x:-10,z:-24.5,h:0}:selection
 const [x,y,z]=graphics.project(focus)
 const left=(x+1)*w/2,top=(1-y)*h/2
 pin.hidden=split||!(z>=-1&&z<=1&&left>55&&left<w-55&&top>96&&top<h-50)
 if(!pin.hidden)pin.style.transform='translate('+left+'px,'+top+'px) translate(-50%,-100%)'
 $('needle').style.transform='rotate('+(v.yaw)+'rad)'
}
function stats(){
 $('stats').textContent=graphics.backend+' · '+index.engine+' · '+graphics.canvas.width+' × '+graphics.canvas.height+' · '+(fps?fps+' fps':'Ready')+' · '+graphics.info()+(report?' · '+report:'')
}
function frame(now){
 raf=0
 if(changing||document.hidden)return
 const animation=useMotion()&&!graphics.backend.startsWith('Canvas')&&!panel.open
 const throttle=graphics.backend.startsWith('Canvas')?24:battery()?24:coarse?30:60
 if(!dirty&&stamp&&now-stamp<1000/throttle-1.8){request();return}
 const delta=stamp?(now-stamp)/1000:1/30,dt=Math.min(.3,delta);stamp=now
 if(!panel.open)tick(delta)
 if(animation)elapsed+=delta
 let settling=false
 for(const k in v){
  const raw=target[k]-v[k]
  const diff=k==='yaw'?Math.atan2(Math.sin(raw),Math.cos(raw)):raw
  if(Math.abs(diff)>.0001&&useMotion()){v[k]+=diff*(1-Math.exp(-8*dt));settling=true}
  else v[k]=target[k]
 }
 try{
  const pose=graphics.backend.startsWith('Canvas')?v:protect(v,useMotion()?dt:0)
  const opts=options()
  graphics.draw(pose,elapsed,$('light').value==='day',$('weather').value==='rain',walker,opts)
  if(opts&&!graphics.temporal){controls();settle=0}
  label()
  if(temporal()&&(dirty||settling))settle=10
  else if(settle>0)settle--
 }catch(e){console.warn('Scene draw failed',e);recover();return}
 $('loading').hidden=true;dirty=false
 if(!sample){sample=now;count=-1}
 count++
 if(now-sample>=1500){
  fps=Math.round(count*1000/(now-sample));count=0;sample=now
  if($('quality').value==='auto'&&!panel.open&&temporal()&&(animation||mode)){
   // Keep display history at a fixed pixel budget. Change only the input.
   // Require sustained spare time to increase resolution.
   headroom=fps>=throttle*.94?headroom+1:0
   const next=clamp(scale+(fps<Math.min(25,throttle*.82)?-.1:headroom>=3?.05:0),.58,.88)
   if(Math.abs(next-scale)>.01){scale=next;headroom=0}
  }else if($('quality').value==='auto'&&!panel.open&&!temporal()){
   const next=clamp(auto+(fps<23?-.23:fps>=29?.09:0),.82,1.75)
   if(Math.abs(next-auto)>.04){auto=next;if(Math.abs(dpr-Math.min(devicePixelRatio,auto,Math.sqrt(1400000/w/h)))>.04)resize()}
  }
 }
 if(panel.open)stats()
 if((animation||mode||settling||settle>0)&&!panel.open)request()
 else{stamp=0;count=sample=0}
}
function mount(g){
 settle=0;graphics=g;view.replaceChildren(g.canvas)
 const flat=g.backend.startsWith('Canvas');controls()
 $('weather').parentNode.hidden=flat
 document.body.dataset.renderer=g.backend;document.body.dataset.index=index.engine
 changing=false;resize();details()
}
async function gpu(force){
 const {scene3D}=await import('./scene.js')
 return await scene3D(city,force,recover)
}
async function recover(){
 if(changing)return
 changing=true
 if(graphics?.backend==='Canvas 2D'){
  $('loading').hidden=false;$('loading').textContent='Graphics unavailable. Return to G01.'
  return
 }
 if(graphics?.backend==='Canvas 3D'){mount(map2D(city,true));return}
 const retry=graphics?.backend==='WebGPU'
 try{graphics?.dispose()}catch{}
 if(retry)try{mount(await gpu(true));return}catch{}
 mount(map2D(city))
}
function zoom(f){stop();target.d=clamp(target.d*f,32,620)}
const fingers=new Map()
let dragged=false,down
function two(){
 const [a,b]=[...fingers.values()]
 return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.max(5,Math.hypot(a[0]-b[0],a[1]-b[1]))]
}
let locating=false
function locate(){
 if(locating)return
 const notice=$('notice')
 function say(msg){notice.hidden=false;notice.textContent=msg}
 function done(msg){locating=false;say(msg);setTimeout(()=>{if(notice.textContent===msg)notice.hidden=true},5400)}
 if(!navigator.geolocation)return done('Location is unavailable here.')
 locating=true;say('Checking your position…')
 navigator.geolocation.getCurrentPosition(({coords})=>{
  const x=(coords.longitude-139.7005)*90549.682,z=(35.6595-coords.latitude)*110952.701
  if(Math.max(Math.abs(x),Math.abs(z))>500)return done('You are outside this 1 km² map.')
  if(coords.accuracy>100)return done('Location is uncertain. Try again outdoors.')
  const p=index.nearest(x,z)[0]
  stop();selection={name:'Your position',note:'Near '+p.name+' · ±'+Math.round(coords.accuracy)+' m',x,z,h:0}
  Object.assign(target,{x,z,y:0,d:175,yaw:0,tilt:1.53})
  details();done('One time location · Only on this device')
 },e=>done(e.code===1?'Location permission is off.':'Location unavailable. Try again outdoors.'),{timeout:9000,maximumAge:10000,enableHighAccuracy:true})
}
function bind(){
 $('locate').onclick=locate
 $('home').onclick=()=>select(places[0])
 $('plus').onclick=()=>zoom(.74);$('minus').onclick=()=>zoom(1/.74)
 $('tour').onclick=()=>play('tour');$('walk').onclick=()=>play('walk')
 function open(options){
  $('options').hidden=!options;$('nearby').hidden=options
  $('panelTitle').textContent=options?'Scene settings':'Near map centre'
  if(!options){
   const nodes=index.nearest(v.x,v.z,places.length).map(p=>{
    const b=document.createElement('button'),s=document.createElement('small')
    b.textContent=p.name;s.textContent=Math.round(Math.hypot(p.x-v.x,p.z-v.z))+' m'
    b.append(s);b.onclick=()=>{panel.close();select(p)}
    return b
   })
   $('nearby').replaceChildren(...nodes)
  }
  stats();panel.showModal();panel.scrollTop=0
 }
 $('list').onclick=()=>open(false);$('settings').onclick=()=>open(true)
 $('close').onclick=()=>panel.close()
 panel.onclose=()=>{stamp=sample=count=0;invalidate()}
 panel.onclick=e=>{
 if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()}}
 $('compare').onclick=()=>{split=!split;controls();invalidate()}
 $('slice').oninput=()=>{updateSplit();invalidate()}
 $('sharpness').oninput=()=>{$('level').textContent=$('sharpness').value+'%';invalidate()}
 $('options').onchange=e=>{
  if(e.target.id==='sharpness')return
  if(e.target.id==='quality'){controls();resize()}
  else reset()
 }
 view.onpointerdown=e=>{
  view.setPointerCapture(e.pointerId)
  if(!fingers.size){down=[e.clientX,e.clientY];dragged=false}
  else dragged=true
  fingers.set(e.pointerId,[e.clientX,e.clientY])
 }
 view.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return
  const [x,y]=fingers.get(e.pointerId),a=fingers.size===2?two():null
  if(!dragged&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5)return
  dragged=true;stop();fingers.set(e.pointerId,[e.clientX,e.clientY])
  if(a){
   const b=two(),dx=(b[0]-a[0])*v.d/h,dy=(b[1]-a[1])*v.d/h
   zoom(a[2]/b[2])
   target.x=clamp(target.x-dx*Math.cos(v.yaw)-dy*Math.sin(v.yaw),-395,395)
   target.z=clamp(target.z+dx*Math.sin(v.yaw)-dy*Math.cos(v.yaw),-395,395)
  }else{
   target.yaw-=(e.clientX-x)*.009
   target.tilt=clamp(target.tilt+(e.clientY-y)*.006,.32,1.54)
  }
 }
 view.onpointerup=e=>{
  if(!fingers.delete(e.pointerId)||dragged)return
  const p=graphics.point(e.clientX/w*2-1,1-e.clientY/h*2)
  if(p)select(index.nearest(...p)[0])
 }
 view.onlostpointercapture=view.onpointercancel=e=>fingers.delete(e.pointerId)
 view.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.001,-.32,.32)))}
 view.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return
  e.preventDefault();stop()
  if(e.key==='Home')select(places[0])
  else if(e.key.length===1)zoom(e.key==='-'?1.2:.83)
  else{target.yaw+=e.key==='ArrowLeft'?-.21:e.key==='ArrowRight'?.21:0;target.tilt=clamp(target.tilt+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0),.32,1.54)}
 }
 addEventListener('resize',resize)
 document.addEventListener('visibilitychange',()=>{stamp=sample=count=0;cancelAnimationFrame(raf);raf=0;if(!document.hidden&&graphics)reset()})
 addEventListener('pageshow',resize)
}
async function startScene(){
 const pref=new URLSearchParams(location.search).get('renderer')
 const data=fetch('./city.json').then(r=>r.json())
 const probe=(!navigator.gpu&&pref!=='2d')?document.createElement('canvas').getContext('webgl2'):null
 const capable=pref!=='2d'&&!!(navigator.gpu||probe)
 probe?.getExtension('WEBGL_lose_context')?.loseContext()
 const pre=capable?import('./scene.js').catch(()=>null):null
 const backdrop=(!capable&&pref!=='2d')?imageAsset('neon.webp').catch(()=>null):null
 ;[city,index]=await Promise.all([data,indexPromise])
 protect=makeClearance(city);bind()
 if(await pre){
  const force=pref==='webgl'||!navigator.gpu
  try{mount(await gpu(force));return}catch(e){
   if(!force)try{mount(await gpu(true));return}catch{}
   console.warn('3D unavailable',e)
  }
 }
 mount(map2D(city,pref==='2d',pref==='2d'?null:await (backdrop||imageAsset('neon.webp').catch(()=>null))))
}
startScene().catch(()=>{$('loading').innerHTML='Map unavailable. <a href="">Try again</a>'})

