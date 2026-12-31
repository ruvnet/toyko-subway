import {hampel} from './ruview.js';
import {matchStation} from './position.js';
export function tracker(stops,start,score){
 let i=start,last=-1,ride=0,noisy=0,quiet=0,elapsed=0,candidate=null,lastFix=-Infinity,lastAdvance=-Infinity,seen=null,nearCurrent=-Infinity;
 let drift=0,hold=false,source='anchor',confidence=100,progress=0;
 const reset=()=>{ride=noisy=quiet=elapsed=progress=0;last=-1;candidate=null};
 function view(alert){
  return {i,progress,source,confidence,hold,alert}
 }
 function advance(k,type,now){
  const old=i;seen=now;i=k;reset();lastAdvance=now;source=type;
  drift=type==='motion'?drift+1:0;
  confidence=type==='motion'?Math.max(22,60-12*(drift-1)):86;
  const s=stops[k],transfer=s.code!==s.out||stops[k+1]?.walk;
  hold=transfer||drift>=3||!stops[k+1];
  return view(k===old?null:!stops[k+1]?'arrive':transfer?'transfer':drift>=3?'check':'stop')
 }
 function fix(p,geo,now){
  if(hold||p.timestamp<=lastFix||!stops[i+1])return view();
  lastFix=p.timestamp;
  const m=matchStation(p,geo,now),a=m.rows[0];
  if(m.status!=='near'||p.coords.accuracy>70||a.meters>85||(p.coords.speed??0)>4){candidate=null;return view()}
  const k=stops.findIndex(s=>s.id===a.id);
  if(k<i||k>i+2||k<0||k===i+2&&(stops[i+1].code!==stops[i+1].out||stops[i+1].walk||stops[k].walk)){candidate=null;return view()}
  if(k===i)nearCurrent=now;
  if(!candidate||candidate.k!==k||p.timestamp-candidate.t>25000){candidate={k,t:p.timestamp};return view()}
  if(p.timestamp-candidate.t<4000||now-lastAdvance<20000)return view();
  return advance(k,'location',now)
 }
 function motion(samples,now,rotation=0){
  if(hold||!stops[i+1]||stops[i+1].walk)return view();
  const dt=last<0?1:(now-last)/1000;
  if(dt>3||dt<=0){reset();source='gap';confidence=15;hold=true;return view('check')}
  last=now;seen??=now;
  if(now-seen>60000&&source!=='between'){
   source='uncertain';confidence=Math.min(confidence,Math.max(12,55-Math.floor((now-seen)/5000)));
  }
  const v=hampel(samples);
  const rms=Math.sqrt(v.reduce((t,x)=>t+x*x,0)/v.length);
  if(rotation>115||rms>=1.65){noisy+=dt;quiet=0}
  else if(rms>.145){ride+=dt;quiet=0}
  else if(rms<.105)quiet+=dt;else quiet=0;
  if(ride>0)elapsed+=dt;
  if(noisy>6||elapsed>225){reset();confidence=18;source='gap';hold=true;return view('check')}
  if(ride>5){
   progress=Math.min(.92,elapsed/120);source='between';confidence=Math.max(16,49-drift*10-Math.floor(elapsed/12));
  }
  if(quiet>=7){
   const evidence=[Math.min(1,elapsed/105),Math.min(1,ride/56),Math.min(1,quiet/9),Math.min(1,noisy/14)];
   if(now-nearCurrent>15000&&elapsed>=50&&ride>=32&&score(evidence)>=.65&&now-lastAdvance>45000)return advance(i+1,'motion',now);
   if(ride>15&&quiet<12)return view();
   if(ride>5){source='uncertain';confidence=25}
   reset()
  }
  return view()
 }
 return {motion,fix,view}
}
