import {icon} from './icons.js';
export function previewPlayer(net,db,palette){
 const el=document.querySelector('#player'),toggle=el.querySelector('button'),range=el.querySelector('input'),detail=el.querySelector('strong'),badge=el.querySelector('b'),small=el.querySelector('small');
 let track,ja,route,running=false,progress=0,last=0,totalMs,changed=false,reduced=false;
 const tr=(en,jp)=>ja?jp:en;
 const name=code=>db[code][ja?'ja':'en'];
 function button(){
  const title=running?tr('Pause preview','一時停止'):progress===1?tr('Replay route','再生し直す'):tr('Play preview','経路を再生');
  toggle.innerHTML=icon(running?'pause':progress===1?'replay':'play',19);toggle.title=title;toggle.setAttribute('aria-label',title);
 }
 function sync(){
  if(!track)return;
  const p=track.at(progress),s=p.stage;
  const label=p.arrived?tr('Arrival','到着'):s.kind==='walk'?tr('Walk to','徒歩で'):s.kind==='change'?tr('Transfer at','乗り換え'):progress===0?tr('Start','出発'):tr('Next','次の駅');
  const code=progress===0?s.a:s.b;
  const col=s.kind==='walk'?'#cfdefa':palette[s.line];
  const head=label+' · '+name(code);
  if(detail.textContent!==head||badge.textContent!==code){
   el.style.setProperty('--route',col);badge.textContent=code;detail.textContent=head;detail.title=head
  }
  range.value=Math.round(progress*1000);
  range.style.setProperty('--fill',progress*100+'%');
  const elapsed=Math.floor(p.time)+' / '+track.total+tr(' min','分');
  if(small.textContent!==elapsed)small.textContent=elapsed;
  range.setAttribute('aria-valuetext',head+' · '+elapsed);
 }
 function set(state,line){
  ja=state.ja;el.hidden=!line;
  if(!line){track=null;running=false;route=null;return}
  if(state.route!==route){
   route=state.route;progress=0;running=state.motion;last=0
  }
  if(!state.motion&&!reduced)running=false;
  reduced=!state.motion;
  track=line;totalMs=Math.min(50000,Math.max(6400,track.total*650));
  range.setAttribute('aria-label',tr('Route preview','経路プレビュー'));button();sync();changed=true
 }
 toggle.onclick=()=>{if(progress>=1)progress=0;running=!running;last=0;changed=true;button();sync()};
 range.oninput=()=>{running=false;progress=Number(range.value)/1000;changed=true;button();sync()};
 document.addEventListener('visibilitychange',()=>last=0);
 function tick(now){
  if(!track)return null;
  if(running){
   if(last)progress=Math.min(1,progress+Math.min(180,now-last)/totalMs);
   last=now;
   if(progress>=1){running=false;button()}
   sync()
  }
  changed=false;return track.at(progress)
 }
 return {set,tick,active:()=>running||changed};
}
export function vehicle(f,x,y,ang,col,s=1,kind='ride'){
 f.save();f.translate(x,y);f.scale(s,s);
 const glow=f.createRadialGradient(0,0,0,0,0,22);glow.addColorStop(0,col+'bf');glow.addColorStop(1,col+'00');f.fillStyle=glow;f.fillRect(-22,-22,44,44);
 if(kind!=='ride'){
  f.beginPath();f.arc(0,0,10,0,Math.PI*2);f.fillStyle='#0c1429';f.fill();f.lineWidth=2.4;f.strokeStyle=col;f.stroke();
  f.fillStyle='white';f.font='700 12px Inter, sans-serif';f.textAlign='center';f.textBaseline='middle';f.fillText(kind==='walk'?'⋯':'⇄',0,0);f.restore();return
 }
 f.rotate(ang);
 const rect=(x,y,w,h,r,c)=>{f.fillStyle=c;f.beginPath();f.roundRect(x,y,w,h,r);f.fill()};
 rect(-13,-6,26,12,5,'#091329');rect(-11.7,-4.8,23.4,9.6,4,'#f2fbff');
 rect(-11.3,-3.7,22.4,7.4,3,col);rect(-10,-2.7,19.8,5.4,2,'#0f2038');
 for(let k=-8;k<=4;k+=4)rect(k,-1.8,2.5,3.6,.6,'#c2e0ef');
 rect(7.5,-2,1.8,4,1,'#efffff');
 rect(10.3,-2.7,1.9,1.7,.7,'white');rect(10.3,.9,1.9,1.7,.7,'white');
 f.restore()
}
