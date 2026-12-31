import {snapshot,restore,current,suggest} from './railState.js'
import {motionSamples,hampel} from './ruview.js'
export function matchRide(path,at,pts,pos,accuracy,now,prior,still){
 if(!pos||!Number.isFinite(accuracy)||accuracy<=0||accuracy>45)return {status:'poor'}
 const distance=i=>Math.hypot(pts[i][0]-pos[0],pts[i][1]-pos[1])
 let next=distance(path[at+1]),margin=Infinity
 for(let j=at;j<path.length;j++)if(j!==at+1&&path[j]!==path[at+1])margin=Math.min(margin,distance(path[j]))
 let away=Infinity
 for(let j=Math.max(1,at);j<path.length;j++){
  const [x,y]=pts[path[j-1]],[a,b]=pts[path[j]],dx=a-x,dy=b-y
  const u=Math.min(1,Math.max(0,((pos[0]-x)*dx+(pos[1]-y)*dy)/(dx*dx+dy*dy||1)))
  away=Math.min(away,Math.hypot(pos[0]-x-u*dx,pos[1]-y-u*dy))
 }
 const status=away>2000?'away':next<=85&&margin-next>2*accuracy&&still!==false?'near':'moving'
 if(status==='moving')return {status,next}
 const first=prior?.status===status&&now-prior.first<24000?prior.first:now
 return {status,first,next,confirmed:now-first>=4500}
}
export function ride({g,s,nodes,write,read,T,notify}){
 let sense,token=0,hasGPS=false,lastStamp=0
 let record=read('ride15',null),active=false,voice=!!read('voice15',false),last,still,time=0,notice='',called=false
 let candidate=null,epoch=0
 record=restore(record,nodes,g)
 const label=i=>nodes[i][s.ja?1:0],save=()=>write('ride15',record)
 const collect=motionSamples(x=>{const f=hampel(x);still=f.reduce((a,b)=>a+b,0)/f.length<.55;time=Date.now()
  if(active&&!record?.boarding&&!hasGPS&&sense)sense.postMessage({type:'motion',samples:x,now:time,token})
 })
 const motion=e=>collect(e,performance.now())
 function beginSense(){
  if(!sense||!record||record.boarding)return
  sense.postMessage({type:'start',i:record.at,steps:record.path.map(i=>({id:String(i),code:'r',out:'r'})),token:++token})
 }
 function pause(){epoch++;candidate=null;token++;lastStamp=0;sense?.terminate();sense=null;hasGPS=false;active=false;window.removeEventListener('devicemotion',motion);last=null;time=0}
 function speak(text){
  if(!voice||!window.speechSynthesis)return
  const u=new SpeechSynthesisUtterance(text);u.lang=s.ja?'ja-JP':'en-US';speechSynthesis.speak(u)
 }
 function advance(to){
  if(!active||!record||record.boarding)return
  if(Number.isInteger(to)&&to>record.at&&to<record.path.length)record.at=to-1
  last=candidate=null;called=false
  const i=record.path[++record.at],end=record.at===record.path.length-1
  record.boarding=!end&&current(record).start===record.at
  token++
  notice=(end?T('Arrived · ','到着 · '):record.boarding?T('Change here · ','乗換 · '):T('Reached · ','現在地 · '))+label(i)
  const soon=!end&&!record.boarding&&current(record).end===record.at+1&&current(record).end<record.path.length-1
  if(soon)notice+=T(' · Transfer next at ',' · 次の乗換 ')+label(record.path[record.at+1])
  if(!end&&!record.boarding&&record.at===record.path.length-2)notice+=T(' · Next is your stop',' · 次は目的地です')
  if(end||soon||record.boarding||record.at===record.path.length-2){speak(notice);navigator.vibrate?.([140,100,140])}
  if(end){pause();record=null}else beginSense()
  save();notify()
 }
 return {
  get suggestion(){return candidate?.ready?candidate.index:null},
  board(){
   if(!record?.boarding||!active)return
   record.boarding=false;last=candidate=null;notice=T('Continuing from ','出発 ')+label(record.path[record.at])
   beginSense();save();notify()
  },
  get record(){return record},get active(){return active},get voice(){return voice},get notice(){return notice},
  correct(index){
   if(!record||!Number.isInteger(index)||index<0||index>=record.path.length)return
   pause()
   record.at=index
   if(index===record.path.length-1){notice=T('Arrived · ','到着 · ')+label(record.path[index]);record=null}
   else{record.boarding=index>0&&current(record).start===index;notice=T('Confirmed · ','確認済み · ')+label(record.path[index])}
   save();notify()
  },
  voiceToggle(){voice=!voice;write('voice15',voice);if(voice)speak(T('Voice alerts on','音声案内を開始します'));notify()},
  async start(legs){
   pause();notice='';called=false
   const id=epoch
   if(legs)record=snapshot(legs)
   if(!record)return
   active=true;save();notify()
   try{
    const D=window.DeviceMotionEvent
    if(D&&(!D.requestPermission||await D.requestPermission()==='granted')&&active&&epoch===id){
     window.addEventListener('devicemotion',motion)
     sense=new Worker(new URL('./sense-worker.js',import.meta.url),{type:'module'})
     sense.onmessage=({data:z})=>{
      if(!active||record?.boarding||hasGPS||z.token!==token||!record||z.confidence==null)return
      if(z.alert||z.i>record.at){
       notice=T('Possible stop · verify sign','停車の可能性 · 要確認')
       if(z.i>record.at){sense.postMessage({type:'clear',token:++token});speak(notice)}
       notify()
      }else if(z.source==='between'){
       const text=T('Motion estimate · low confidence','動きで推定 · 低信頼度')
       const msg=candidate?.ready?T('Check station · ','駅を確認 · ')+label(path[candidate.index]):text
   if(notice!==msg||before!==(candidate?.ready?candidate.index:null)){notice=msg;notify()}
      }
     }
     beginSense()
    }
   }catch{}
  },
  fix(pos,accuracy,stamp,speed){
   if(!record||!active||record.boarding)return
   if(pos&&(!Number.isFinite(stamp)||Math.abs(Date.now()-stamp)>20000))pos=null
   if(pos&&stamp<=lastStamp)return
   if(pos)lastStamp=stamp
   const {path,at}=record,now=pos?stamp:Date.now()
   const gps=!!pos&&accuracy>0&&accuracy<=45
   if(gps!==hasGPS){hasGPS=gps;beginSense()}
   const sensor=speed>4?false:time&&Math.abs(now-time)<3200?still:null
   const before=candidate?.ready?candidate.index:null
   candidate=suggest(record,g.pts,pos,accuracy,now,candidate,speed)
   last=matchRide(path,at,g.pts,pos,accuracy,now,last,sensor)
   if(last.status==='near'&&last.confirmed)return advance()
   const text=last.status==='poor'?T('Signal lost or weak · confirm manually','信号が弱い · 手動で確認'):last.status==='away'&&last.confirmed?T('Far from mapped route · verify your train','経路から離れています・列車を確認'):last.status==='near'?T('Near next stop · checking','次の駅付近・確認中'):T('GPS ±','測位 ±')+Math.round(accuracy)+' m'+(sensor==null?'':sensor?T(' · Still',' · 静止'):T(' · Moving',' · 移動'))
   if(last.status==='away'&&last.confirmed&&!called){speak(text);called=true}
   const msg=candidate?.ready?T('Check station · ','駅を確認 · ')+label(path[candidate.index]):text
   if(notice!==msg||before!==(candidate?.ready?candidate.index:null)){notice=msg;notify()}
  },
  advance,pause,clear(){pause();record=null;notice='';save();notify()}
 }
}
