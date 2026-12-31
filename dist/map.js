import {city} from './city.js';
import {places} from './places.js';
import {landmarks} from './landmarks.js';
import {itinerary,pathMeasure,samplePath} from './journey.js';
import {previewPlayer,vehicle} from './ride.js';
const palette={G:'#ffab12',M:'#ff455d',H:'#c4dae6',T:'#28c8ff',C:'#16d99a',Y:'#efc477',Z:'#b18aff',N:'#2fded0',F:'#dc815c',A:'#ff829d',I:'#4895ff',S:'#aadc4c',E:'#f251ac'};
export {palette};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const major='G01 G02 G08 G09 G11 G16 G18 G19 M08 M12 M17 M18 M25 H04 H08 H16 H22 T06 T07 T09 A20 N01 C03 T11 Z04 T01'.split(' ');
const water=['M2360 -600 C2390 160 2592 110 2724 176 S2867 309 3032 309 C3188 309 3210 405 3155 508 S3096 658 3117 732 C3141 810 3174 840 3166 962 S3090 1097 3090 1223 S3160 1367 3088 1499 S2940 1608 2970 1758 S3070 1882 2958 2003 S2880 2089 2862 2168','M2639 -600 C2670 136 2936 147 3146 166 C3363 187 3266 416 3464 517 C3673 621 3651 735 3692 862 C3725 962 3656 1068 3637 1258 C3623 1420 3490 1469 3543 1664 L3619 1886','M3030 1553 C3146 1630 3188 1695 3188 1781 L3188 2040 L3054 2198','M2868 1984 L2977 1875 Q3010 1842 3045 1873 L3126 1954 Q3153 1981 3192 1943 L3475 1660'].map(s=>new Path2D(s));
const bay=new Path2D('M2610 6000V2424L2672 2362V2230L2748 2154H2791L2840 2105H2864L2892 2077H2932L2966 2111H3039L3088 2062H3200L3222 2040H3271L3391 1920H3405L3432 1893H3487L3519 1925H3552L3585 1892V1864L3640 1809H3660L3712 1861L3780 1793H3821L3874 1740H3936L3986 1690H6000V6000Z');
const parks=[[1868,1320,162,88,'Imperial Palace','皇居'],[840,1720,166,103,'Yoyogi Park','代々木公園'],[1210,1420,208,98,'Shinjuku Gyoen','新宿御苑'],[2420,400,120,70,'Ueno Park','上野公園']];
const edgeKey=(a,b)=>[a,b].sort().join('|');
export function subwayMap(net,db,onSelect,onPlace){
 const c=document.querySelector('#map'),fx=document.querySelector('#effects'),g=c.getContext('2d',{alpha:false}),f=fx.getContext('2d');
 const paths=Object.entries(net.paths).flatMap(([line,arr])=>arr.map(d=>({line,path:new Path2D(d)})));
 const edges=net.edges.map(e=>({...e,key:edgeKey(e.a,e.b),path:new Path2D(e.d)}));
 const walk=net.walk.map(([a,b])=>({a,b,key:edgeKey(a,b),path:new Path2D('M'+db[a].x+' '+db[a].y+'L'+db[b].x+' '+db[b].y)}));
 const baseLayer=city(g,bay,water),playback=previewPlayer(net,db,palette);
 const index=new Map(edges.map(e=>[e.key,e]));
 const fleet=['G','T','C','E','M','Z','N','A','S','H','F','Y','I'].map((code,i)=>({code,offset:(i*.372+(.18*(i%3)))%1,...pathMeasure(samplePath(net.paths[code][0]))}));
 const art=places.map(p=>{
  const im=new Image();im.onload=()=>dirty=true;im.src=landmarks[p.key];return {...p,im}
 });
 let spots=[],spotHover=null,previewLine=null;
 const label=document.getElementById('hoverLabel');
 const connects=new Set(net.walk.flat().map(c=>db[c].id));
 let manual=false,v={},state={},ww,hh,ratio,drag,anim=0,dirty=true,moving=false,pointers=new Map(),hitBoxes=[],visible=[],hover=null,lastFx=0,plot=[],markers=[],focusCodes=new Set(),focusEdges=new Set();
 const mobile=()=>matchMedia('(max-width: 760px)').matches;
 function bounds(){
  const full=state.hidden||state.panel==='empty',m=mobile();
  let l=!m&&!full?(ww<1100?355:397):25,t=m?78:27,r=m?20:68,b=m?(full?85:state.collapsed?138:Math.min(355,hh*.49)):99;
  if(m){
   l=12;r=state.route||state.line||state.reach||state.panel==='places'?56:19;
   t=state.route?(state.follow?113:82):state.panel==='route'?10:72;
   const sheet=document.querySelector('#panel');
   b=(sheet.hidden?0:sheet.offsetHeight)+12;
  }
  if(!m&&state.route)t=state.follow?126:104;
  return {x:(ww+l-r)/2,y:(hh+t-b)/2,w:Math.max(190,ww-l-r),h:Math.max(96,hh-t-b)};
 }
 function screen(x,y){return [v.x+x*v.k,v.y+y*v.k]}
 function constrain(o){
  let pad=ww*.15;o.x=clamp(o.x,pad-3950*o.k,ww-pad);o.y=clamp(o.y,hh*.17-2500*o.k,hh*.85);return o;
 }
 function renderTo(dest,tween=true){
  hideHover();
  cancelAnimationFrame(anim);let from={...v};let begin=performance.now();dest=constrain(dest);
  function move(now){let t=tween&&state.motion&&from.k?clamp((now-begin)/440,0,1):1;let q=t<.5?4*t**3:1-(-2*t+2)**3/2;
   for(let z of ['x','y','k'])v[z]=t===1?dest[z]:from[z]+(dest[z]-from[z])*q;
   dirty=true;if(t<1)anim=requestAnimationFrame(move)
  }move(begin);
 }
 function go(x,y,k,tween=true){
  const b=bounds();k=clamp(k,.054,2.6);renderTo({x:b.x-k*x,y:b.y-k*y,k},tween)
 }
 function fit(codes=net.stations.map(s=>s.id),tween=true,padding=40){
  if(!codes.length)return;
  const xx=codes.map(k=>db[k].x),yy=codes.map(k=>db[k].y),b=bounds();
  let x=Math.min(...xx),y=Math.min(...yy),w=Math.max(...xx)-x,h=Math.max(...yy)-y;
  go(x+w/2,y+h/2,Math.min(1.1,(b.w-padding*2)/Math.max(1,w),(b.h-padding*2)/Math.max(1,h)),tween)
 }
 function home(tween=true){
  const b=bounds(),m=mobile();
  if(m)go(2830,Math.min(710,470+b.h*.22),Math.max(.29,Math.min(.61,b.w/1020)),tween);
  else go(b.w>720?1920:2190,1080,Math.max(.238,Math.min(b.w/2530,b.h/1800)),tween)
 }
 function focus(s,tween=true){go(s.x,s.y,manual?v.k:Math.max(v.k||.6,mobile()?.53:.58),tween)}
 function zoom(factor,x=bounds().x,y=bounds().y,tween=true){
  manual=true;let k=clamp(v.k*factor,.068,2.6);renderTo({x:x-(x-v.x)*k/v.k,y:y-(y-v.y)*k/v.k,k},tween)
 }
 function resize(){
  const r=c.getBoundingClientRect();if(!r.width||!r.height)return;
  let sw=ww,sh=hh;ww=r.width;hh=r.height;ratio=Math.min(2.5,devicePixelRatio||1);
  for(const el of [c,fx]){el.width=ww*ratio;el.height=hh*ratio}
  if(!v.k){if(state.route)fit(state.route.legs.flatMap(l=>l.codes),false);else if(state.station&&state.station.id!=='G18')focus(state.station,false);else home(false)}
  else {v.x+=(ww-sw)/2;v.y+=(hh-sh)/2}dirty=true
 }
 const line=(ctx,p,col,w)=>{ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke(p)};
 const dot=(ctx,x,y,r,color)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()};
 function base(filtered){
  g.setTransform(ratio,0,0,ratio,0,0);
  g.fillStyle='#081025';g.fillRect(0,0,ww,hh);baseLayer(v,ww,hh,state.grid,filtered);
  let shade=g.createRadialGradient(ww*.58,hh*.4,hh*.14,ww*.59,hh*.37,Math.max(ww*.72,hh*.83));
  shade.addColorStop(0,'#26428312');shade.addColorStop(1,'#05071b77');g.fillStyle=shade;g.fillRect(0,0,ww,hh);
  if(!filtered&&state.grid){
   const glow=g.createLinearGradient(0,0,ww*.7,hh);
   glow.addColorStop(0,'#5038800f');glow.addColorStop(1,'#008cff04');g.fillStyle=glow;g.fillRect(0,0,ww,hh)
  }
  spots=[];
  if(!state.sights||filtered||v.k<.195&&state.panel!=='places')return;
  for(const a of art){
   if(state.panel==='places'&&!state.pins?.some(p=>p.id===(a.key==='dome'?'M22b':a.code)))continue;
   if(!a.im.naturalWidth)continue;
   const [x,y]=screen(a.x,a.y),highlight=a===spotHover||state.panel==='places'||state.station===db[a.code];
   const size=Math.min(a.size*v.k,highlight?128:105)*(a===spotHover?1.08:1);
   if(x<-size||x>ww+size||y<-size||y>hh+size)continue;
   const r=size*.8,lit=g.createRadialGradient(x,y,2,x,y,r);
   lit.addColorStop(0,highlight?'#ff9e7855':'#6989ed44');lit.addColorStop(1,'#516bff00');g.fillStyle=lit;g.fillRect(x-r,y-r,r*2,r*2);
   g.globalAlpha=highlight?1:.91;g.drawImage(a.im,x-size/2,y-size/2,size,size);g.globalAlpha=1;
   const w=size*(['tower','skytree','sensoji'].includes(a.key)?.23:.405);
   spots.push({a,x,y,size,box:[x-w,y-size*.40,x+w,y+size*.4]})
  }
 }
 const isHot=s=>state.route?focusCodes.has(s.id):state.line?s.codes.some(c=>c[0]===state.line):state.reach?state.reach.has(s.id):true;
 function draw(){
  dirty=false;let k=v.k,filtered=!!(state.route||state.line||state.reach);base(filtered);
  let w=clamp(k*12.1,2.4,10);
  g.save();g.translate(v.x,v.y);g.scale(k,k);g.lineJoin='round';g.lineCap='round';
  function stroke(p,col,size){
   line(g,p,'#050b1de6',(size+clamp(k*5,2.1,5))/k);line(g,p,col,size/k);
   if(size>=3.4)line(g,p,'#ffffff23',size*.38/k)
  }
  function glow(p,col,size){line(g,p,col+'0a',(size+13)/k);line(g,p,col+'1b',(size+6)/k)}
  const filterLine=filtered?null:previewLine;
  for(const {path,line:l} of paths){
   if(filtered||filterLine)line(g,path,'#26364f',Math.min(w*.82,4)/k);else glow(path,palette[l],w)
  }
  for(const {path,line:l} of paths){
   if(filtered){line(g,path,palette[l]+'a8',Math.max(1.6,w*.76)/k);continue}
   if(filterLine&&filterLine!==l){line(g,path,palette[l]+'50',w/k);continue}
   stroke(path,palette[l],w+(filterLine?1.8:0))
  }
  if(state.route||state.reach)for(const e of edges)if(state.route?focusEdges.has(e.key):isHot(db[e.a])&&isHot(db[e.b]))glow(e.path,palette[e.line],w+1);
  if(state.line)for(const e of paths)if(e.line===state.line)glow(e.path,palette[e.line],w+1);
  if(state.line)for(const e of paths)if(e.line===state.line)stroke(e.path,palette[e.line],w+1);
  if(state.route||state.reach)for(const e of edges)if(state.route?focusEdges.has(e.key):isHot(db[e.a])&&isHot(db[e.b]))stroke(e.path,palette[e.line],w+1);
  if(state.walk||state.route){
   for(const e of walk){
    let active=state.route?focusEdges.has(e.key):isHot(db[e.a])&&isHot(db[e.b]);
    if(!active&&!state.walk)continue;
    g.setLineDash([3/k,4/k]);line(g,e.path,active?'#c9d5e6':'#8495af',clamp(k*4,1.45,4)/k);g.setLineDash([])
   }
  }
  g.restore();
  const selected=state.station?.id;
  const nodes=net.stations.map(s=>{
    let [x,y]=screen(s.x,s.y),sel=s.id===selected&&!state.route&&!state.line&&state.panel!=='empty',mark=markers.indexOf(s.id),active=isHot(s),hub=s.codes.length>1||connects.has(s.id),fav=state.saved?.has(s.id);
    let r=clamp(w*(hub?1.39:.88),hub?3.7:2.4,hub?12:8);
    if(sel||mark>=0)r=Math.max(8,r+2);
    return {s,x,y,sel,mark,active,hub,fav,r,priority:(sel?500:mark>=0?440:0)+(active?80:0)+(fav?25:0)+(major.includes(s.id)?26:0)+s.codes.length*3+(hub?4:0)}
  }).filter(p=>p.x>-30&&p.y>-25&&p.x<ww+30&&p.y<hh+25).sort((a,b)=>b.priority-a.priority);
  visible=nodes;hitBoxes=[];plot=[];
  for(const n of nodes){
   const {s,x,y,sel,mark,active,hub,fav,r}=n;
   if(!active){dot(g,x,y,r*.78,'#a2b5cb');dot(g,x,y,r*.35,'#121d2c');continue}
   if(sel||mark>=0)plot.push(n);
   if(sel){
    const ink=palette[state.code?.[0]||s.id[0]];
    dot(g,x,y,21,ink+'33');dot(g,x,y,14,ink+'70');dot(g,x,y,12,'#081124');dot(g,x,y,10,'#fff');dot(g,x,y,7,ink);dot(g,x,y,3,'#fff')
   }
   else if(mark>=0){dot(g,x,y,11,'#fff');dot(g,x,y,8.5,mark===0?'#33c792':'#fb5259')}
   else if(hub){
    dot(g,x,y,r+1.6,'#050f21');dot(g,x,y,r-.52,'#f9fbff');
    if(s.codes.length>=3)dot(g,x,y,r*.37,'#162339');
    if(k>.68&&s.codes.length>1){
     let tags=s.codes,gap=.07;
     for(let i=0;i<tags.length;i++){
      let a=-Math.PI/2+i*2*Math.PI/tags.length;g.strokeStyle=palette[tags[i][0]];g.lineWidth=3;
      g.beginPath();g.arc(x,y,r-1.5,a+gap,a+Math.PI*2/tags.length-gap);g.stroke()
     }
    }
   }
   else{dot(g,x,y,r+.55,palette[s.id[0]]);dot(g,x,y,r*.60,'#0c1421')}
   if(fav&&!sel)dot(g,x+5,y-5,3.3,'#ffdd6b');
  }
  if(state.panel==='places'){
   g.save();g.textAlign='center';g.textBaseline='middle';g.font='bold 12px sans-serif';
   const shown=[];
   for(const [i,a] of (state.pins||[]).entries()){
    const [x,y]=screen(db[a.code].x,db[a.code].y);
    if(shown.some(([u,v])=>Math.hypot(u-x,v-y)<26))continue;
    shown.push([x,y]);dot(g,x,y,13,'#081427');dot(g,x,y,11,a===spotHover?'#fff':({food:'#ffac73',history:'#ff92a5',culture:'#c4a1ff',parks:'#62e0b2',shops:'#f8d572',views:'#81d7ff'})[a.c[0]]);
    g.fillStyle='#081427';g.fillText(String(i+1),x,y+1);spots.unshift({a,box:[x-13,y-13,x+13,y+13]})
   }
   g.restore()
  }
  const filled=nodes.filter(a=>a.active).map(a=>[a.x-a.r-1,a.y-a.r-1,a.x+a.r+1,a.y+a.r+1]);
  for(const p of spots)filled.push(p.box);
  const overlays=[document.getElementById('navigator'),document.getElementById('player'),document.getElementById('panel'),document.getElementById('lines'),document.getElementById('controls'),document.getElementById('searchArea')];
  const canvasRect=c.getBoundingClientRect();
  for(const el of overlays)if(el.offsetWidth&&el.offsetHeight){
   const b=el.getBoundingClientRect();filled.push([b.left-canvasRect.left,b.top-canvasRect.top,b.right-canvasRect.left,b.bottom-canvasRect.top])
  }
  const obstacles=[];
  for(const e of edges){
   if(filtered&&!(state.route?focusEdges.has(e.key):state.line?state.line===e.line:isHot(db[e.a])&&isHot(db[e.b])))continue;
   let prev=null;for(const p of e.points){
    const pos=screen(...p);if(prev){const [a,b]=prev,[c,d]=pos;if(Math.max(a,c)>=0&&Math.max(b,d)>=0&&Math.min(a,c)<=ww&&Math.min(b,d)<=hh)obstacles.push([a,b,c,d]);}prev=pos;
   }
  }
  function clearOfTracks(x,y,w,h){
   const a=x-1,b=x+w+1,c=y-1,d=y+h+1;
   for(const [x1,y1,x2,y2] of obstacles){
    if(Math.max(x1,x2)<a||Math.min(x1,x2)>b||Math.max(y1,y2)<c||Math.min(y1,y2)>d)continue;
    if(x1===x2||y1===y2)return false;
    const slope=(y2-y1)/(x2-x1),lo=Math.max(a,Math.min(x1,x2)),hi=Math.min(b,Math.max(x1,x2));
    let l=y1+(lo-x1)*slope,r=y1+(hi-x1)*slope;
    if(Math.min(l,r)<d&&Math.max(l,r)>c)return false;
   }return true;
  }
  const overlaps=([l,t,r,b],arr)=>arr.some(q=>l<q[2]+2&&r>q[0]-2&&t<q[3]+2&&b>q[1]-2);
  g.lineJoin='round';g.textBaseline='middle';g.textAlign='left';
  for(const n of nodes){
   const {s,x,y,r,sel,mark,active,hub}=n;
   if(!active&&k<.25&&!hub&&!major.includes(s.id)||(!state.labels&&!sel&&mark<0))continue;
   let high=major.includes(s.id)||sel||mark>=0;
   if(k<.32&&!high&&!hub&&!filtered)continue;
   if(state.panel==='places'&&!high&&!hub)continue;
   const txt=state.ja?s.ja:s.en,alt=state.ja?s.en:s.ja;
   let fs=clamp(11.7+k*2.6+(high?2:hub?.65:0),12,18),sub=k>.82&&active&&state.bilingual,emph=(sel&&state.panel!=='places')||mark>=0;
   if(emph)fs=14;
   const font=(high||hub?'700 ':'400 ')+fs+'px Inter, sans-serif';g.font=font;
   let pad=emph?10:2,tw=g.measureText(txt).width;
   const tag=emph?(sel?state.code:mark===0?'A':'B'):null;
   const codeW=tag?(sel?36:23):0;
   if(sub&&!emph){g.font='12px Inter,sans-serif';tw=Math.max(tw,g.measureText(alt).width);g.font=font}
   const width=tw+pad*2+codeW,h=emph?34:fs+(sub?17:2),d=emph?18:r+4;
   let [l,t,sw,sh]=s.box,dx=clamp((l+sw/2-s.x)/sw,-.75,.75),dy=clamp((t+sh/2-s.y)/sh,-.99,.99);
   let places=[[x-width/2,y-h-d],[x-width/2,y+d],[x+d,y-h/2],[x-width-d,y-h/2],[x+d,y-h-d/2],[x-width-d,y-h-d/2],[x+d,y+d/2],[x-width-d,y+d/2]];
   if(sel&&s.id==='G18')places.unshift([x-width*.72,y-h-16],[x-width*.72,y+19],[x-width*.76,y-h-13]);
   if(!emph)places.unshift([x-width/2+dx*width,y-h/2+dy*(h+d*.5)]);
   let allowed=places.filter(([a,b])=>a>4&&b>5&&a+width<ww-4&&b+h<hh-4&&!overlaps([a,b,a+width,b+h],filled));
   let pos=allowed.find(([a,b])=>clearOfTracks(a,b,width,h))||((high||state.route||state.line||k>.67)?allowed[0]:null);
   if(!pos&&emph){
    const bb=bounds(),maxX=mobile()?ww-6:Math.max(ww-6,bb.x+bb.w/2);
    const options=places.map(([xx,yy])=>[clamp(xx,6,maxX-width),clamp(yy,5,hh-h-5)]);
    pos=options.find(([xx,yy])=>!overlaps([xx,yy,xx+width,yy+h],filled))||options[0];
   }
   if(!pos)continue;
   let [a,b]=pos,box=[a,b,a+width,b+h];filled.push(box);hitBoxes.push({box,s});
   if(emph){
    const tx=clamp(x,a+8,a+width-8),ty=clamp(y,b+8,b+h-8);
    g.strokeStyle='#fcfdff';g.lineWidth=2.2;g.beginPath();g.moveTo(tx,ty);g.lineTo(x,y);g.stroke();
    dot(g,x,y,9.8,'white');dot(g,x,y,7.1,sel?palette[state.code[0]]:mark===0?'#23b980':'#f34c55');
    g.shadowColor='#030917aa';g.shadowBlur=10;g.shadowOffsetY=3;g.fillStyle='#f9fafc';g.beginPath();g.roundRect(a,b,width,h,10);g.fill();g.shadowBlur=0;g.shadowOffsetY=0;
    g.fillStyle=sel?palette[state.code[0]]:mark===0?'#23b980':'#f34c55';g.beginPath();g.roundRect(a+6,b+6,codeW-2,22,5);g.fill();
    g.font='700 12px Inter, sans-serif';g.fillStyle=sel?'#11151f':'white';g.textAlign='center';g.fillText(tag,a+5+codeW/2,b+17.5);g.textAlign='left';g.font=font;
    g.fillStyle='#101722';g.fillText(txt,a+pad+codeW,b+h/2+.2)
   }else{
    const baseline=b+fs/2+1;
    g.strokeStyle='#0b1426';g.lineWidth=4.3;g.strokeText(txt,a+pad,baseline);
    g.fillStyle=!active?'#9dafc8':high?'#ffffff':hub?'#e1eaf5':'#becbd9';g.fillText(txt,a+pad,baseline);
    if(sub){g.font='12px Inter,sans-serif';g.lineWidth=3;g.strokeText(alt,a+pad,baseline+16);g.fillStyle='#95a8c0';g.fillText(alt,a+pad,baseline+16)}
   }
  }
  const here=db[state.nearby];
  if(here){
   const [x,y]=screen(here.x,here.y);
   dot(g,x,y,23,'#38bcff38');dot(g,x,y,16,'#27acff44');
   g.beginPath();g.arc(x,y,14,0,Math.PI*2);g.strokeStyle='#53caff';g.lineWidth=3;g.stroke()
  }
  if(!filtered&&k>.47&&state.grid&&state.labels)for(const [px,py,,,en,ja] of parks){
    const [x,y]=screen(px,py);g.font='italic 12px Inter, sans-serif';let txt=state.ja?ja:en,w=g.measureText(txt).width;
    if(!overlaps([x-w/2,y-7,x+w/2,y+7],filled)){g.fillStyle='#719e90';g.fillText(txt,x-w/2,y)}
  }
 }
 function frame(now){
  let changed=dirty;if(changed)draw();
  const sweep=state.motion&&state.line&&!state.follow;
  const movingTrains=state.motion&&state.trains&&!state.route&&!state.reach&&v.k>.20;
  if(changed||((playback.active()||sweep||movingTrains||state.motion&&!state.follow&&plot.length)&&now-lastFx>29)){
   lastFx=now;f.setTransform(ratio,0,0,ratio,0,0);f.clearRect(0,0,ww,hh);
   if(state.motion&&!state.follow)for(const {x,y,sel,mark} of plot){const t=now%2300/2300;f.strokeStyle=sel?palette[state.code[0]]:mark?'#ff4458':'#35ceaa';f.globalAlpha=.82*(1-t);f.beginPath();f.arc(x,y,11+t*18,0,6.29);f.lineWidth=2;f.stroke();f.globalAlpha=1}
   // A soft travelling reflection on the selected line, independent of train times.
   if(sweep){
    f.save();f.translate(v.x,v.y);f.scale(v.k,v.k);
    f.lineCap='round';f.setLineDash([30/v.k,240/v.k]);f.lineDashOffset=-(now*.048%270)/v.k;
    for(const e of paths)if(e.line===state.line)line(f,e.path,'#ffffff78',clamp(v.k*5,1.5,4)/v.k);
    f.restore()
   }
   if(movingTrains)for(const path of fleet){
    if(state.line&&path.code!==state.line||previewLine&&previewLine!==path.code)continue;
    const q=(path.offset+now*.045/path.distance)%2;
    const a=path.at(q>1?2-q:q),[x,y]=screen(a.x,a.y);
    if(x<-20||y<-20||x>ww+20||y>hh+20||plot.some(p=>Math.hypot(x-p.x,y-p.y)<21))continue;
    // Vehicles pass behind text and station symbols.
    if(hitBoxes.some(({box:b})=>x>b[0]-7&&x<b[2]+7&&y>b[1]-4&&y<b[3]+4))continue;
    const near=visible.reduce((d,n)=>Math.min(d,Math.hypot(x-n.x,y-n.y)-n.r),22);
    f.globalAlpha=clamp(near/11,0,1);
    if(f.globalAlpha>.03)vehicle(f,x,y,a.angle+(q>1?Math.PI:0),palette[path.code],clamp(v.k*1.46,.53,1.1));
    f.globalAlpha=1
   }
   if(state.estimate){
    const {a,b,q}=state.estimate;
    let o=db[a];const edge=index.get(edgeKey(a,b));
    if(q&&edge){edge.measure??=pathMeasure(samplePath(edge.d));o=edge.measure.at(edge.a===a?q:1-q)}
    const [x,y]=screen(o.x,o.y);
    const spread=18+(100-(state.estimate.confidence??50))*.4;
    dot(f,x,y,spread,'#ffbd3328');f.strokeStyle='#ffd989a0';f.lineWidth=1;f.stroke();
    dot(f,x,y,19,'#ffbd3355');dot(f,x,y,11,'#fff');dot(f,x,y,8,'#ed9200');dot(f,x,y,3,'#271802')
   }else if(state.anchor){
    const o=db[state.anchor.id],[u,vv]=screen(o.x,o.y);
    dot(f,u,vv,19,'#4397ff42');dot(f,u,vv,10,'#eefaff');dot(f,u,vv,7.4,'#297dff');dot(f,u-2,vv-2,2.1,'#97ddff')
   }
   const point=playback.tick(now);
   if(point&&!point.arrived&&point.time>0){
    const [x,y]=screen(point.x,point.y);
    vehicle(f,x,y,point.angle,palette[point.stage.line]||'#a9d6ff',clamp(.94+v.k*.36,1,1.5),point.stage.kind)
   }
   if(hover){let [x,y]=screen(hover.x,hover.y);f.strokeStyle='#fff';f.lineWidth=2;f.beginPath();f.arc(x,y,11,0,6.29);f.stroke()}
  }
  requestAnimationFrame(frame)
 }
 function update(opts){
  state=opts;dirty=true;markers=[];focusCodes.clear();focusEdges.clear();previewLine=null;hideHover();
  if(state.route){
   let legs=state.route.legs;
   for(const leg of legs)leg.codes.forEach((a,i)=>{
    focusCodes.add(db[a].id);if(i)focusEdges.add(edgeKey(a,leg.codes[i-1]));
   });
   markers=[db[legs[0].codes[0]].id,db[legs.at(-1).codes.at(-1)].id];
  }
  playback.set(state,state.route&&!state.follow?itinerary(state.route,db,index):null)
 }
 function hideHover(){
  hover=null;spotHover=null;label.hidden=true;dirty=true
 }
 function tip(x,y,obj,place){
  label.hidden=!obj;
  if(!obj)return;
  const primary=state.ja?'ja':'en',alt=state.ja?'en':'ja';
  label.replaceChildren();
  const strong=document.createElement('strong');strong.textContent=(place||obj)[primary];label.append(strong);
  const small=document.createElement('small');small.textContent=(place?obj[primary]:obj[alt])+'  ·  '+obj.codes.join('  ');label.append(small);
  label.style.left=clamp(x-label.offsetWidth/2,8,ww-label.offsetWidth-8)+'px';
  label.style.top=(y<99?y+21:y-label.offsetHeight-20)+'px'
 }
 function spot(x,y){
  return spots.find(({box:[a,b,c,d]})=>x>a&&x<c&&y>b&&y<d)?.a||null
 }
 function at(x,y){
  let best=hitBoxes.find(({box:[a,b,c,d]})=>x>a&&x<c&&y>b&&y<d);
  let close=mobile()?20:13,s=null;
  for(const n of visible){
   let d=Math.hypot(n.x-x,n.y-y);
   if(d<close){close=d;s=n.s}
  }return s&&close<9?s:best?.s||s
 }
 function pos(e){let r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 function prep(){
  let [[x,y],[a,b]=[x,y]]=[...pointers.values()];drag={x:(x+a)/2,y:(y+b)/2,d:Math.max(1,Math.hypot(x-a,y-b)),...{view:{...v}}}
 }
 c.onpointerdown=e=>{if(e.button>0)return;cancelAnimationFrame(anim);c.setPointerCapture(e.pointerId);pointers.set(e.pointerId,pos(e));moving=pointers.size>1;prep();hideHover();c.style.cursor='grabbing'};
 c.onpointermove=e=>{
  const [x,y]=pos(e);
  if(!pointers.has(e.pointerId)){if(e.pointerType==='mouse'){let a=spot(x,y),s=a?null:at(x,y);if(hover!==s||spotHover!==a){hover=s;spotHover=a;dirty=true;tip(x,y,a?db[a.code]:s,a)}c.style.cursor=s||a?'pointer':'grab'}return}
  pointers.set(e.pointerId,[x,y]);const [[a,b],[j,h]=[a,b]]=[...pointers.values()];
  let dx=(a+j)/2,dy=(b+h)/2,v0=drag.view,k=clamp(v0.k*Math.max(1,Math.hypot(j-a,h-b))/drag.d,.068,2.6);
  if(Math.hypot(dx-drag.x,dy-drag.y)>4)moving=true;
  if(moving){manual=true;v=constrain({x:dx-(drag.x-v0.x)*k/v0.k,y:dy-(drag.y-v0.y)*k/v0.k,k});dirty=true}
 };
 c.onpointerleave=hideHover;
 c.onpointerup=c.onpointercancel=e=>{
  if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
  c.style.cursor='grab';if(!moving&&e.type==='pointerup'){const a=spot(...pos(e)),s=at(...pos(e));if(a)onPlace(a);else if(s)onSelect(s)}if(pointers.size)prep()
 };
 c.onwheel=e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY*(e.ctrlKey?.009:.00165),-.65,.65)),...pos(e),false)};
 c.ondblclick=e=>{if(!at(...pos(e)))zoom(1.6,...pos(e))};
 c.onkeydown=e=>{let diff={ArrowLeft:[80,0],ArrowRight:[-80,0],ArrowUp:[0,80],ArrowDown:[0,-80]}[e.key];if(diff){manual=true;e.preventDefault();renderTo({...v,x:v.x+diff[0],y:v.y+diff[1]})}else if('+-='.includes(e.key))zoom(e.key==='-'?.75:1.33)};
 new ResizeObserver(resize).observe(c);resize();document.fonts.ready.then(()=>dirty=true);requestAnimationFrame(frame);
 return {update,home:(...a)=>{manual=false;home(...a)},fit:(...a)=>{manual=true;fit(...a)},autoFit:(...a)=>{if(!manual)fit(...a)},get manual(){return manual},focus,zoom,peek:k=>{previewLine=k;dirty=true},refresh:()=>dirty=true}
}
