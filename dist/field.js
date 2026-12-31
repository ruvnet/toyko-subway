// Geographic station centroids and schematic geometry share an index.
// WebGL2 additive kernels, with a Canvas fallback on devices without GL.
import {geographic} from './atlas.js';
function kernels(canvas){
 const g=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});
 if(!g)return null;
 const p=g.createProgram();
 for(const [kind,src] of [[g.VERTEX_SHADER,`in vec3 xy;uniform float radius;out float t;void main(){gl_Position=vec4(xy.xy,0.,1.);gl_PointSize=radius;t=xy.z;}`],[g.FRAGMENT_SHADER,`precision mediump float;in float t;out vec4 frag;void main(){vec2 p=gl_PointCoord-0.5;float v=max(0.,exp(-16.*dot(p,p))-.02)*.34;vec3 a=mix(vec3(.11,.95,.72),vec3(.22,.39,.99),t);frag=vec4(v*a,v);}`]]){
  const s=g.createShader(kind);g.shaderSource(s,'#version 300 es\n'+src);g.compileShader(s);g.attachShader(p,s);g.deleteShader(s)
 }
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))return null;
 g.useProgram(p);const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);const a=g.getAttribLocation(p,'xy');
 g.enableVertexAttribArray(a);g.vertexAttribPointer(a,3,g.FLOAT,false,0,0);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
 return (points,r)=>{g.viewport(0,0,canvas.width,canvas.height);g.clear(g.COLOR_BUFFER_BIT);g.uniform1f(g.getUniformLocation(p,'radius'),r);g.bufferData(g.ARRAY_BUFFER,new Float32Array(points),g.DYNAMIC_DRAW);g.drawArrays(g.POINTS,0,points.length/3)}
}
export function field(root,net,geo,minutes,palette,origin,ja,motion,onPick){
 const c=root.querySelector('#field'),under=root.querySelector('#heat'),g=c.getContext('2d'),stations=geographic(net,geo);
 const gl=kernels(under),status=root.querySelector('#fieldStatus');
 const byCode=new Map(stations.flatMap(s=>s.codes.map(k=>[k,s]))),start=byCode.get(origin);
 let tilt=0,phase=1,zoom=1,limit=30,focus=start,raf=0,dx=0,dy=0,drag;
 const rect=c.getBoundingClientRect(),w=rect.width,h=rect.height,d=Math.min(2,devicePixelRatio);
 for(const layer of [c,under]){layer.width=w*d;layer.height=h*d}
 const title=s=>ja?s.ja:s.en;
 function draw(){
  g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
  const dots=[],scale=.94*Math.min(w/27,h/25)*zoom;
  for(const s of stations){
   const ax=((s.lon-139.755)*90*phase+(s.x-1950)/145*(1-phase))*scale;
   const ay=((35.689-s.lat)*111*phase+(s.y-1320)/105*(1-phase))*scale;
   const x=ax+tilt*.29*ay+w/2+dx;
   const y=ay*(1-tilt*.36)-ax*tilt*.12+h/2+dy+tilt*12;
   const t=minutes.get(s.id);
   s.u=x;s.v=y;
   if(t<=limit)dots.push(x*2/w-1,1-y*2/h,t/limit)
  }
  if(gl)gl(dots,Math.min(170,55*d*zoom));
  for(const e of net.edges){
   const a=byCode.get(e.a),b=byCode.get(e.b);
   g.strokeStyle=palette[e.line];g.globalAlpha=Math.max(minutes.get(a.id),minutes.get(b.id))<=limit?.92:.18;g.lineWidth=2;
   g.beginPath();g.moveTo(a.u,a.v);g.lineTo(b.u,b.v);g.stroke()
  }
  g.globalAlpha=1;
  for(const s of stations){
   if(minutes.get(s.id)>limit)continue;
   if(!gl){g.fillStyle='#24ecd722';g.beginPath();g.arc(s.u,s.v,11,0,7);g.fill()}
   g.fillStyle='#fff';g.beginPath();g.arc(s.u,s.v,2.2,0,7);g.fill()
  }
  if(tilt>0){
   const columns=stations.filter(s=>minutes.get(s.id)<=limit).sort((a,b)=>a.v-b.v);
   for(const s of columns){
    const x=s.u,y=s.v,z=tilt*s.codes.length*7*(1+.15*(zoom-1)),r=2+zoom;
    g.fillStyle='#254a6e';g.fillRect(x-r,y-z,r*2,z);
    g.fillStyle=palette[s.id[0]];g.globalAlpha=.75;
    g.beginPath();g.moveTo(x-r,y-z);g.lineTo(x,y-z+r*.5);g.lineTo(x,y+r*.5);g.lineTo(x-r,y);g.fill();
    g.globalAlpha=1;g.fillStyle='#fffae8';g.beginPath();g.moveTo(x-r,y-z);g.lineTo(x,y-z-r*.5);g.lineTo(x+r,y-z);g.lineTo(x,y-z+r*.5);g.fill()
   }
  }
  const used=[];
  for(const s of new Set([focus,start,...['G01','G19','M08','M17','G16','M25','H04','Z14','Y22','G09'].map(k=>byCode.get(k))])){
   const {u:x,v:y}=s;
   g.font='bold 12px Inter,sans-serif';g.textAlign='center';
   const l=title(s),a=g.measureText(l).width+12;
   if(s!==focus&&used.some(([b,c,d])=>Math.abs(y-c)<22&&Math.abs(x-b)<(a+d)/2))continue;
   used.push([x,y,a]);g.fillStyle=s===focus?'#ff795a':'#111e38';g.fillRect(x-a/2,y-26,a,19);
   g.fillStyle=s===focus?'#091124':'white';g.fillText(l,x,y-12);
   if(s===focus){g.beginPath();g.arc(x,y,6,0,7);g.fillStyle='#ff795a';g.fill();g.strokeStyle='white';g.stroke()}
  }
  status.textContent=stations.filter(s=>minutes.get(s.id)<=limit).length+(ja?'駅':' stations')+' · '+(gl?'WebGL 2':'Canvas');
  root.querySelector('#inspect').textContent=title(focus)+' · '+minutes.get(focus.id)+(ja?'分  ›':' min  ›')
 }
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,dx,dy]};
 c.onpointermove=e=>{if(!drag)return;dx=drag[2]+e.clientX-drag[0];dy=drag[3]+e.clientY-drag[1];draw()};
 c.onpointercancel=()=>drag=null;
 c.onpointerup=e=>{
  if(!drag)return;
  if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<8){
   const r=c.getBoundingClientRect(),dist=s=>Math.hypot(s.u-e.clientX+r.left,s.v-e.clientY+r.top);
   const s=stations.reduce((a,b)=>dist(a)<dist(b)?a:b);if(dist(s)<23)focus=s
  }
  drag=null;draw()
 };
 root.querySelector('#inspect').onclick=()=>onPick(focus.id);
 root.querySelector('#radius').oninput=e=>{limit=Number(e.target.value);root.querySelector('#duration').textContent=limit;draw()};
 root.querySelector('#magnify').onclick=e=>{zoom=zoom===1?2:zoom===2?4:1;dx=dy=0;e.currentTarget.textContent=zoom+'×';draw()};
 let tiltFrame;
 root.querySelector('#tilt').onclick=e=>{
  const target=tilt>.5?0:1,beg=performance.now(),old=tilt;
  e.currentTarget.textContent=target?'2D':'3D';cancelAnimationFrame(tiltFrame);
  function tick(t){if(!root.isConnected)return;const u=motion?Math.min(1,(t-beg)/460):1;tilt=old+(target-old)*u*u*(3-2*u);draw();if(u<1)tiltFrame=requestAnimationFrame(tick)}
  tick(beg)
 };
 root.querySelector('#project').onclick=e=>{
  const target=phase>.5?0:1,beg=performance.now(),old=phase;dx=dy=0;
  e.currentTarget.textContent=target?(ja?'路線図へ':'Schematic'):(ja?'地理図へ':'Geographic');
  cancelAnimationFrame(raf);
  function tick(t){if(!root.isConnected)return;const u=motion?Math.min(1,(t-beg)/550):1;phase=old+(target-old)*u*u*(3-2*u);draw();if(u<1)raf=requestAnimationFrame(tick)}
  tick(beg)
 };
 const demo=document.createElement('button');demo.textContent=ja?'走行デモ':'Train animation';root.append(demo);
 let active=false,last=0;
 function animate(t){
  if(!active||!root.isConnected||!root.closest('dialog[open]')){active=false;return}
  if(t-last>55&&!document.hidden){
   last=t;draw();
   for(const k of Object.keys(net.lines)){
    const links=net.edges.filter(e=>e.line===k);
    const v=t/2300%links.length,e=links[Math.floor(v)],a=byCode.get(e.a),b=byCode.get(e.b),p=v%1;
    if(minutes.get(a.id)>limit||minutes.get(b.id)>limit)continue;
    g.beginPath();g.arc(a.u+(b.u-a.u)*p,a.v+(b.v-a.v)*p,4.5,0,Math.PI*2);g.fillStyle=palette[k];g.fill();g.strokeStyle='white';g.lineWidth=2;g.stroke()
   }
  }
  requestAnimationFrame(animate)
 }
 demo.onclick=()=>{active=!active;demo.textContent=active?(ja?'停止・模擬走行':'Stop · illustrative motion'):(ja?'走行デモ':'Train animation');if(active)requestAnimationFrame(animate);else draw()};
 draw()
}
