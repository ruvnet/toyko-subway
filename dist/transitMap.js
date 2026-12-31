import {point} from './connections.js'
export function transitMap(c,{lines,nodes},g,s,onTap){
 const ctx=c.getContext('2d'),geo=[],sets=[],pointers=new Map()
 let w,h,k=.04,x=0,y=0,drag,moved,frame,hit=[]
 function path(points){
  let p=new Path2D()
  points.forEach(([a,b],i)=>i?p.lineTo(a,b):p.moveTo(a,b))
  return p
 }
 lines.forEach(([mode,,,,,paths,roads],l)=>{
  sets[l]=[...new Set(paths.flat())]
  geo[l]=paths.map((a,i)=>path(roads?.[i].length?roads[i].map(([lon,lat])=>point([0,0,lon,lat])):a.map(j=>g.pts[j])))
 })
 const allBus=new Path2D(),missing=new Path2D()
 lines.forEach((l,i)=>{if(l[0]==='B')geo[i].forEach((p,j)=>(l[6][j].length?allBus:missing).addPath(p))})
 function paint(){if(!frame)frame=requestAnimationFrame(draw)}
 function focus(ids,fit=true){
  if(!ids.length)return
  if(c.clientWidth&&c.clientHeight&&(w!==c.clientWidth||h!==c.clientHeight))resize()
  const X=ids.map(i=>g.pts[i][0]),Y=ids.map(i=>g.pts[i][1]),a=Math.min(...X),b=Math.min(...Y),dx=Math.max(...X)-a,dy=Math.max(...Y)-b
  x=a+dx/2;y=b+dy/2
  if(fit)k=Math.max(.00016,Math.min(.75,(w-108)/Math.max(dx,1),(h-58)/Math.max(dy,1)))
  if(fit){x+=16/k;if(h<235)y-=9/k}
  paint()
 }
 function resize(){
  if(!c.clientWidth||!c.clientHeight)return
  w=c.clientWidth;h=c.clientHeight
  const d=Math.min(devicePixelRatio||1,2.5)
  c.width=Math.round(w*d);c.height=Math.round(h*d);paint()
 }
 function draw(){
  frame=null;if(!w||!h)return
  const r=c.width/w;ctx.setTransform(r,0,0,r,0,0);ctx.fillStyle='#09172b';ctx.fillRect(0,0,w,h)
  const u=a=>(a-x)*k+w/2,v=b=>(b-y)*k+h/2
  const gap=[100,250,500,1000,2000,5000,10000,25000,50000,100000,200000,500000].find(a=>a*k>65)||50000
  ctx.fillStyle='#162741'
  for(let a=u(0)%(gap*k);a<w;a+=gap*k)ctx.fillRect(a,0,1,h)
  for(let a=v(0)%(gap*k);a<h;a+=gap*k)ctx.fillRect(0,a,w,1)
  const selected=s.line!=null||s.legs,active=new Set(s.legs?.flatMap(t=>t.path)??(s.line==null?[]:lines[s.line][0]==='B'?lines[s.line][5][s.variant]:sets[s.line]))
  ctx.save();ctx.translate(u(0),v(0));ctx.scale(k,k);ctx.lineJoin='round';ctx.lineCap='round'
  function ink(p,color,width,alpha,dash=false){
   ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width/k;ctx.setLineDash(dash?[4/k,5/k]:[]);ctx.stroke(p)
  }
  if(s.m.has('B')&&k>.002&&x>-120000){
   const width=s.m.size===1?2.4:1.65,alpha=selected?.17:s.m.size===1?.85:.57
   ink(allBus,'#52edd3',width,alpha);ink(missing,'#52edd3',width,alpha,true)
  }
  for(const mode of 'PLEDRMJXWC')if(s.m.has(mode))lines.forEach(([type,,,,col,,roads],l)=>{
   if(mode!==type)return
   const bus=type==='B',only=s.m.size===1,alpha=selected?.13:type==='E'&&!only?.35:bus?(only?.74:.35):'JWC'.includes(type)?.96:.7
   const width=k<.003?1.6:'JWC'.includes(type)?3.6:2.4
   geo[l].forEach((p,i)=>ink(p,col,width,alpha,type==="L"||type==="E"||bus&&!roads[i].length))
  })
  if(s.line!=null){
   let l=s.line;geo[l].forEach((p,i)=>{if(lines[l][0]!=='B'||i===s.variant){ink(p,'#071227',9,1);ink(p,lines[l][4],5,1,lines[l][0]==='B'&&!lines[l][6][i].length)}})
  }
  for(const t of s.legs||[]){
   let p=path(t.path.map(i=>g.pts[i]));ink(p,'#061324',9,1);ink(p,t.l==null?'#fff':lines[t.l][4],5,1,t.l==null)
  }
  ctx.restore()
  hit=[]
  for(let i=0;i<nodes.length;i++){
   let [a,b]=g.pts[i],px=u(a),py=v(b)
   if(px<0||px>w||py<0||py>h||!g.visible(i,s.m))continue
   let mode=lines[g.at[i].values().next().value][0],bus=mode==='B',main=i===s.stop||i===s.start||i===s.end,hot=active.has(i)
   if(!main&&k<.003&&!hot&&(g.at[i].size<3||mode==='M'||bus))continue
   if(!main&&!hot&&(selected||bus&&k<(s.m.size===1?.052:.14)||mode==='M'&&k<.017&&g.at[i].size===1))continue
   hit.push({i,px,py,main,hot,bus,score:(main?500:hot?200:0)+('JWC'.includes(mode)?10:0)+g.at[i].size*3})
  }
  hit.sort((a,b)=>b.score-a.score)
  for(let {px,py,main,hot,i,bus} of hit.slice().reverse()){
   ctx.beginPath();ctx.arc(px,py,main?7:k<.003?2.2:hot?4:bus?2.8:3.4,0,7);ctx.fillStyle=main?(i===s.end?'#ff6863':'#ffd572'):bus?'#62e9d4':'#fff';ctx.fill();ctx.lineWidth=main?2.5:1.4;ctx.strokeStyle=main?'#fff':'#091423';ctx.stroke()
  }
  const now=Date.now()
  for(const z of s.vehicles||[]){
   if(z.until<=now||!s.m.has(lines[z.l][0])||(s.line!=null&&s.line!==z.l)||k<.011)continue
   const [a,b]=g.pts[z.a],px=u(a),py=v(b)
   if(px<0||py<0||px>w||py>h)continue
   ctx.fillStyle=lines[z.l][0]==='B'?'#35f1c6':'#ffd659';ctx.strokeStyle='#102849';ctx.lineWidth=1.5
   ctx.fillRect(px-4,py-4,9,9);ctx.strokeRect(px-4,py-4,9,9)
  }
  if(s.position){
   let [a,b]=s.position
   ctx.beginPath();ctx.arc(u(a),v(b),7,0,Math.PI*2);ctx.fillStyle='#168bff';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke()
  }
  const avoid=[[w-54,5,w,h>198?211:54],[0,h-32,116,h]]
  ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeStyle='#081324';ctx.textBaseline='middle'
  for(const {px,py,i,main,hot,score} of hit){
   if(!main&&!hot&&score<6&&k<.05)continue
   let name=nodes[i][s.ja?1:0]
   ctx.font=(main?'bold 14':hot||score>14?'bold 12':'11')+'px Inter,sans-serif'
   let width=ctx.measureText(name).width+6
   for(let [a,b] of [[px+7,py],[px-width-7,py],[px-width/2,py-17],[px-width/2,py+17]]){
    if(a<0||a+width>w||b<9||b>h-10||avoid.some(([l,t,r,d])=>l<a+width&&r>a&&t<b+10&&d>b-10))continue
    ctx.fillStyle=main?'#ffdc91':hot?'white':'#d8e2f4';ctx.strokeText(name,a+3,b);ctx.fillText(name,a+3,b);avoid.push([a,b-10,a+width,b+10]);break
   }
  }
  ctx.fillStyle='#e6edff';ctx.fillRect(14,h-12,gap*k,2);ctx.font='11px Inter,sans-serif';ctx.strokeText(gap>=1000?gap/1000+' km':gap+' m',14,h-21);ctx.fillText(gap>=1000?gap/1000+' km':gap+' m',14,h-21)
 }
 function anchor(){const [[a,b],[d,e]=[a,b]]=[...pointers.values()];return {X:(a+d-w)/2,Y:(b+e-h)/2,D:Math.hypot(a-d,b-e)||1,x,y,k}}
 function move(o,a,b,z){k=Math.min(3,Math.max(.00016,z));x=o.x+o.X/o.k-a/k;y=o.y+o.Y/o.k-b/k;paint()}
 function pos(e){const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 c.onpointerdown=e=>{if(!pointers.size)moved=false;else moved=true;c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,pos(e));drag=anchor()}
 c.onpointermove=e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,pos(e));const {X,Y,D}=anchor();if(Math.hypot(X-drag.X,Y-drag.Y)>4)moved=true;if(moved)move(drag,X,Y,drag.k*D/drag.D)}
 c.onpointercancel=c.onpointerup=e=>{
  if(!pointers.delete(e.pointerId))return
  if(pointers.size)drag=anchor()
  if(!moved&&e.type==='pointerup'){
   const [a,b]=pos(e);let d=20,i=null
   for(const z of hit){let n=Math.hypot(z.px-a,z.py-b);if(n<d){d=n;i=z.i}}
   if(i!=null)onTap(i)
  }
 }
 c.onwheel=e=>{e.preventDefault();let [a,b]=pos(e);a-=w/2;b-=h/2;move({x,y,k,X:a,Y:b},a,b,k*Math.exp(-e.deltaY*.002))}
 const observer=new ResizeObserver(resize);observer.observe(c);resize()
 return {paint,focus,locate:([a,b])=>{x=a;y=b;k=Math.max(k,.18);paint()},zoom:z=>move({x,y,k,X:0,Y:0},0,0,k*z),fit:()=>focus(s.legs?s.legs.flatMap(t=>t.path):s.line!=null?lines[s.line][0]==='B'?lines[s.line][5][s.variant]:sets[s.line]:s.stop!=null?[s.stop]:s.home||sets[lines.findIndex(l=>l[1]==='JY')]),around:i=>{focus([i],false);k=.061},destroy:()=>{observer.disconnect();cancelAnimationFrame(frame)}}
}
