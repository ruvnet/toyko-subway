import {roads,path,trace,rng,route,stripes} from './city.js'
// Orthographic software projection for devices without a working GPU context.
import {surface,facade} from './surface.js'
// Bake footprints and queued traffic into the ground texture. Walking
// silhouettes use one small atlas so they stay upright during a flight.
function street(ctx,day){
 const rand=rng(),people=[],atlas=document.createElement('canvas')
 atlas.width=512;atlas.height=96
 const a=atlas.getContext('2d'),coats=['#e28b53','#7f92a9','#cb4763','#a9c0d4','#333953','#f4d2a7','#253048','#4a4962']
 function glow(x,y,r,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color+'ac');g.addColorStop(1,color+'00')
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
 }
 function ellipse(c,x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
 }
 for(let i=0;i<16;i++){
  a.save();a.translate(16+i*32,48)
  a.strokeStyle='#161931';a.lineWidth=4;a.lineCap='round'
  const stride=(i%3+1)*2
  trace(a,[-stride,-3,0,-19,stride,-3]);a.stroke()
  ellipse(a,0,-25,7,10,coats[i%8]);ellipse(a,-3,-29,3,6,'#fffffc5b')
  ellipse(a,0,-36,4.3,5,'#231d2d');ellipse(a,-1,-38,3,1.5,'#baa496')
  if(i>=12){
   ellipse(a,0,-35,14,10,'#22253d')
   ellipse(a,0,-36,14,9,coats[(i+2)%8]);ellipse(a,-4,-39,6,4,'#fffffe4f')
  }
  a.restore()
 }
 // Deterministic scatter within each marked crossing.
 for(const [x,z,u,v,w] of stripes){
  const dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
  for(let j=0;j<len*1.35;j++){
   const t=.02+(j+rand())/(len*1.35)*.95,side=(rand()-.5)*(w-1)
   const X=x+t*dx-side*dz/len,Z=z+t*dz+side*dx/len
   if(people.some(p=>(p.x-X)**2+(p.z-Z)**2<.84))continue
   people.push({x:X,z:Z,sprite:Math.floor(rand()*16),size:1.59+rand()*.38})
   ellipse(ctx,X+.2,Z+.18,.58,.28,'#04031989')
   if(!day)ellipse(ctx,X-.3,Z-.15,.16,.38,'#08071766')
  }
 }
 for(const [x,z] of [[-18,-23],[-35,-21],[-43,-17],[-55,-17],[-17,36],[-21,51],[-13,28],[-7,34],[-31,10],[3,55],[18,54],[23,45],[27,37],[32,28],[40,26],[42,16],[21,-27],[24,-37],[26,-48]]){
  ellipse(ctx,x+.3,z+.1,2.5,1.8,'#08182c66')
  people.push({x,z,sprite:16+Math.floor(rand()*4),size:4.2+rand()*1.9})
 }
 for(let i=0;i<4;i++){
  a.save();a.translate(i*48,48)
  a.fillStyle='#624d4c';a.fillRect(22,21,3,26)
  for(let j=0;j<42;j++){
   const th=rand()*Math.PI*2,r=rand()*14,x=24+r*Math.sin(th),y=20-j*.065+r*Math.cos(th)*.82
   const shade=Math.floor(17+rand()*24+(day?28:0)+j*.6)
   ellipse(a,x,y,4+rand()*3,4+rand()*3,'rgb('+shade+','+(shade+37)+','+(shade+14)+')')
  }
  a.restore()
 }
 for(const [x,z] of [[-32,-10],[-32,6],[-47,-16],[-47,6],[-19,12],[-11,-20],[3,-25],[21,-21],[29,-6],[31,15],[46,15],[16,22],[26,32],[6,41],[20,57],[-8,44],[28,-52]]){
  people.push({x,z,sprite:20,size:5.9})
 }
 a.save();a.translate(216,48)
 a.fillStyle=day?'#627081':'#2a354b';a.fillRect(-1,9,2,39)
 if(!day){
  const g=a.createRadialGradient(0,10,0,0,10,11)
  g.addColorStop(0,'#ffda7fdd');g.addColorStop(1,'#ffad5000')
  a.fillStyle=g;a.fillRect(-11,0,22,22)
 }
 ellipse(a,0,10,3.7,1.6,day?'#ccd3dc':'#ffffdb')
 a.restore()
 for(const dir of [-1,1])for(let i=0;i<5;i++){
  const x=-dir*(32+i*6.55),z=dir===1?Math.max(-8.5,-5.9-i):6.13+Math.min(i,.5)*2
  ctx.save();ctx.translate(x,z);ctx.rotate(dir===1?.105:Math.PI+.04)
  ellipse(ctx,0,.25,3.21,1.64,'#0208199e')
  if(!day){
   ctx.save();ctx.scale(2,1);glow(2.26,0,2.36,'#ffdfaa');glow(-1.37,0,1.31,'#fb214e');ctx.restore()
  }
  ctx.fillStyle=['#dfd9bd','#353a4f','#b0bed4','#e7a338','#9094a3'][i]
  ctx.fillRect(-2.18,-.92,4.36,1.84)
  ctx.fillStyle='#192742';ctx.fillRect(-1.48,-.82,2.8,1.64)
  ctx.fillStyle=i%2?'#728099':'#e2e7ed';ctx.fillRect(-1.09,-.7,1.74,1.4)
  ctx.fillStyle='#ffbf4d';ctx.fillRect(-.42,-.29,.26,.58)
  for(const s of [-.74,.46]){
   ctx.fillStyle='#ff234e';ctx.fillRect(-2.18,s,.26,.33)
   ctx.fillStyle='#fffade';ctx.fillRect(1.9,s,.32,.33)
  }
  ctx.restore()
 }
 return {atlas,people}
}
export function map2D(city,flat=false,image=null){
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
 let scale,cos,sin,pitch,rise,v,w,h,dpr,cache
 const buildings=city.b.map(([height,p])=>{
  let x=0,z=0,r=0
  for(let i=0;i<p.length;i+=2){x+=p[i];z+=p[i+1]}
  x*=2/p.length;z*=2/p.length
  for(let i=0;i<p.length;i+=2)r=Math.max(r,Math.hypot(p[i]-x,p[i+1]-z))
  return {x,z,r,height,p,depth:0}
 })
 function local(x,z,y=0){x-=v.x;z-=v.z;return [(x*cos-z*sin)*scale,((x*sin+z*cos)*pitch-(y-v.y)*rise)*scale]}
 function build(day){
  const detail=document.createElement('canvas');detail.width=detail.height=1024
  const close=detail.getContext('2d');close.setTransform(8,0,0,8,512,512);roads(close,city,day);surface(close,city,day,false);const props=flat?null:street(close,day);close.globalCompositeOperation='destination-in';const fade=close.createRadialGradient(0,0,44,0,0,64);fade.addColorStop(0,'white');fade.addColorStop(1,'transparent');close.fillStyle=fade;close.fillRect(-64,-64,128,128)
  const layer=document.createElement('canvas');layer.width=layer.height=1536
  const ctx=layer.getContext('2d');ctx.setTransform(1.536,0,0,1.536,768,768)
  roads(ctx,city,day)
  // Contact darkening beyond the central detail tile.
  if(!flat){
   ctx.lineJoin='round';ctx.strokeStyle=day?'#1a243737':'#000c2868';ctx.lineWidth=3
   ctx.beginPath()
   for(const {p} of buildings){
    ctx.moveTo(p[0],p[1])
    for(let j=2;j<p.length;j+=2)ctx.lineTo(p[j],p[j+1])
    ctx.closePath()
   }
   ctx.stroke()
  }
  const facade=document.createElement('canvas');facade.width=128;facade.height=256
  const f=facade.getContext('2d'),rand=rng()
  f.fillStyle=day?'#aab8c6':'#192642';f.fillRect(0,0,128,256)
  for(let i=0;i<128;i+=8)for(let j=0;j<256;j+=16){
   f.fillStyle=(day?['#678ca8','#6e8299','#465c73']:['#f8c389','#8eb0d8','#3b5274','#23355a','#2b4367'])[Math.floor(rand()*(day?3:5))]
   f.fillRect(i+1,j+2,6,10)
  }
  const top=document.createElement('canvas');top.width=top.height=384
  const roof=top.getContext('2d')
  roof.fillStyle=day?'#c6cbd0':'#39465d';roof.fillRect(0,0,384,384)
  for(let i=0;i<384;i+=24){
   roof.fillStyle='#03091c34';roof.fillRect(0,i,384,1);roof.fillRect(i,0,1,384)
   roof.fillStyle='#afcce020';roof.fillRect(0,i+1,384,1);roof.fillRect(i+1,0,1,384)
  }
  for(let i=0;i<2600;i++){roof.fillStyle=rand()>.5?'#ffffff0e':'#00000017';roof.fillRect(rand()*384,rand()*384,2,2)}
  for(let i=0;i<9;i++){
   const x=Math.floor(rand()*13)*24,y=Math.floor(rand()*14)*24
   roof.fillStyle='#03091774';roof.fillRect(x+4,y+7,44,19)
   roof.fillStyle=day?'#9499a5':'#222c40';roof.fillRect(x,y,43,20)
   roof.fillStyle=day?'#dadee0':'#67768c';roof.fillRect(x,y,43,16)
   roof.fillStyle='#e5f2ff99';roof.fillRect(x,y,42,1)
   for(let j=0;j<2;j++){
    roof.fillStyle='#151f34';roof.beginPath();roof.arc(x+8+j*14,y+8,5,0,Math.PI*2);roof.fill()
    roof.fillStyle='#69788d';roof.beginPath();roof.arc(x+8+j*14,y+8,2,0,Math.PI*2);roof.fill()
   }
   for(let j=0;j<6;j++){roof.fillStyle='#1a2639';roof.fillRect(x+30,y+2+j*2,10,1)}
  }
  return {day,layer,detail,props,pattern:c.createPattern(facade,'repeat'),roof:c.createPattern(top,'repeat')}
 }
 function drawBlocks(day){
  const visible=[],line=route.map(([x,z])=>local(x,z))
  if(cache.props&&scale>1.6){
   for(const obj of cache.props.people){
    const [x,y]=local(obj.x,obj.z)
    if(Math.abs(x)>w/2+scale*4||Math.abs(y)>h/2+scale*7)continue
    obj.screen=x;obj.depth=y;visible.push(obj)
   }
  }
  for(const b of buildings){
   const [x,y]=local(b.x,b.z),r=b.r*scale
   if(Math.abs(x)>w/2+r||y+r<-h/2||y-r-b.height*rise*scale>h/2)continue
   // Only lower the projected roof where a foreground volume would
   // conceal the route. Keep adjacent facades and distant skyline intact.
   b.lift=b.height*rise*scale
   if(!flat&&b.height>6&&y+r>0&&y-r<h/2+b.lift){
    let left=Infinity,right=-Infinity,base=Infinity
    for(let i=0;i<b.p.length;i+=2){
     const a=b.p[i]-v.x,d=b.p[i+1]-v.z,u=(a*cos-d*sin)*scale
     left=Math.min(left,u);right=Math.max(right,u)
     base=Math.min(base,((a*sin+d*cos)*pitch+v.y*rise)*scale)
    }
    let cut=Infinity
    if(left<scale*4&&right>-scale*4&&y>0&&b.height>v.y*1.5)cut=base-4*scale
    for(let i=1;i<line.length;i++){
     const [sx,sy]=line[i-1],[ex,ey]=line[i]
     if(Math.min(sx,ex)>right+scale||Math.max(sx,ex)<left-scale||Math.min(sy,ey)>y)continue
     cut=Math.min(cut,base-Math.max(sy,ey)-scale*1.7)
    }
    if(cut<b.lift)b.lift=Math.max(Math.min(b.lift,3*scale),cut)
   }
   b.depth=y;visible.push(b)
  }
  visible.sort((a,b)=>a.depth-b.depth)
  for(const item of visible){
   if(item.sprite!==undefined){
    const {screen:x,depth:y,size,sprite:i}=item
    const s=i<16?32:48,dx=i<16?i*32:(i-16)*48,dy=i<16?0:48
    const sh=size*scale*(.46+.63*rise),sw=size*scale*s/48
    c.drawImage(cache.props.atlas,dx,dy,s,48,x-sw/2,y-sh,sw,sh)
    continue
   }
   const {height,p,x,z,lift:dy}=item,roof=[]
   for(let i=0;i<p.length;i+=2){
    const [a,b]=local(p[i],p[i+1]),[u,t]=local(p[(i+2)%p.length],p[(i+3)%p.length])
    roof.push(a,b-dy)
    if(flat||a<=u)continue
    const len=Math.hypot(a-u,(b-t)/pitch)
    c.save();c.transform((a-u)/len,(b-t)/len,0,1,u,t-dy)
    const region=!day&&image&&facade(height,p[i],p[i+1],p[(i+2)%p.length],p[(i+3)%p.length])
    if(region&&region[2]>0){
     const [sx,sy,sw,sh]=region
     c.drawImage(image,sx*image.width,(1-sy-sh)*image.height,sw*image.width,sh*image.height,0,0,len+.5,dy)
    }else if(scale>1.8&&len>4){
     c.scale(scale/4,scale/4);c.fillStyle=cache.pattern
     c.fillRect(0,0,len*4/scale+.6,dy*4/scale)
     c.scale(4/scale,4/scale)
    }else{c.fillStyle=day?'#92a7b9':'#283d5b';c.fillRect(0,0,len+.6,dy)}
    if(b>t){c.fillStyle=day?'#09183951':'#06112933';c.fillRect(0,0,len,dy)}
    if(len>14&&dy>15){
     const shade=c.createLinearGradient(0,0,0,dy)
     shade.addColorStop(0,day?'#feeedc2e':'#7dbdff1c')
     shade.addColorStop(.59,'#04122d00');shade.addColorStop(1,day?'#12274361':'#09142c5e')
     c.fillStyle=shade;c.fillRect(0,0,len,dy)
     c.fillStyle='#11172570';c.fillRect(0,0,len,Math.min(2,.12*dy))
    }
    if(!region&&height>14&&Math.hypot(x,z)<125&&len>scale*8){
     c.fillStyle=['#c73379','#286ad3','#118c99','#7a47c4'][Math.floor(x*x+z*z)%4]
     c.fillRect(0,dy*.11,len,dy*.34)
     c.fillStyle='#fff';c.textAlign='center';c.font='bold '+Math.max(5,dy*.17)+'px sans-serif'
     c.fillText(height===45.9?'QFRONT':height===34.2?'MAGNET':x<0?'渋谷':'TOKYO',len/2,dy*.34,len*.9)
    }
    c.restore()
   }
   trace(c,roof);c.closePath()
   if(scale>2&&!flat){
    c.save();c.translate(roof[0],roof[1]);c.scale(scale/5,scale*pitch/5);c.rotate(v.yaw)
    c.fillStyle=cache.roof;c.fill();c.restore()
   }else{c.fillStyle=day?'#dedfe0':height>40?'#5f7498':'#435774';c.fill()}
   if(!flat&&scale>2&&dy>16){
    const g=c.createLinearGradient(0,item.depth-item.r*scale-dy,0,item.depth+item.r*scale-dy)
    g.addColorStop(0,day?'#fff8e745':'#759ebd39');g.addColorStop(1,day?'#19233c41':'#040a1e8c')
    c.fillStyle=g;c.fill();c.strokeStyle='#060c1e59';c.lineWidth=2.2;c.stroke()
   }
   c.strokeStyle=day?'#e7ebee':'#899eb8';c.lineWidth=.65;c.stroke()
  }
 }
 return {canvas,backend:flat?'Canvas 2D':'Canvas 3D',
  resize(a,b,d){w=a;h=b;dpr=d;canvas.width=w*d;canvas.height=h*d},
  draw(view,t,day,wet,walker){
   v=view;scale=h/(v.d*1.04);cos=Math.cos(v.yaw);sin=Math.sin(v.yaw)
   pitch=flat?1:Math.max(.55,Math.sin(v.tilt));rise=flat?0:Math.cos(v.tilt)
   if(!cache||day!==cache.day)cache=build(day)
   c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle=day?'#bccbd5':'#182d4b';c.fillRect(0,0,w,h)
   c.translate(w/2,h/2);c.save();c.translate(0,v.y*rise*scale);c.scale(scale,scale*pitch);c.rotate(v.yaw);c.translate(-v.x,-v.z)
   c.drawImage(cache.layer,-500,-500,1000,1000)
   if(scale>1.5)c.drawImage(cache.detail,-64,-64,128,128)
   c.restore();drawBlocks(day)
   if(!flat){
    const fog=c.createLinearGradient(0,-h/2,0,h/2)
    fog.addColorStop(0,day?'#daf0ff48':'#5e679145');fog.addColorStop(.38,'#7893ba00')
    fog.addColorStop(.7,'#04122a00');fog.addColorStop(1,'#05102465')
    c.fillStyle=fog;c.fillRect(-w/2,-h/2,w,h)
   }
   // Always project the route and progress marker last for navigation.
   c.save();c.translate(0,v.y*rise*scale);c.scale(scale,scale*pitch);c.rotate(v.yaw);c.translate(-v.x,-v.z)
   path(c)
   if(walker){
    c.fillStyle='#11677b';c.beginPath();c.arc(...walker,1.55,0,Math.PI*2);c.fill()
    c.lineWidth=.5;c.strokeStyle='#fff';c.stroke()
    c.fillStyle='#42ffeb';c.beginPath();c.arc(...walker,.77,0,Math.PI*2);c.fill()
   }
   c.restore()
  },
  project(p){const [a,b]=local(p.x,p.z,p.h);return [a*2/w,-b*2/h,0]},
  point(x,y){x*=w/2/scale;y=(-y*h/2/scale-v.y*rise)/pitch;return [v.x+x*cos+y*sin,v.z-x*sin+y*cos]},
  info(){return 'Reduced graphics'},dispose(){}
 }
}
