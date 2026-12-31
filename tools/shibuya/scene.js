import * as T from 'three/webgpu'
import {reconstruction} from './reconstruction.js'
import {imageAsset,facade,surface} from './surface.js'
import {activity} from './activity.js'
import {rng,clamp,roads,path} from './city.js'

function texture(w,h=w){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2
 return map
}
function paintWindows(map,day){
 const c=map.image.getContext('2d'),random=rng()
 c.fillStyle=day?'#bccad4':'#1d2942';c.fillRect(0,0,512,512)
 for(let j=0;j<16;j++)for(let i=0;i<32;i++){
  const x=i*16,y=j*32,r=random()
  c.fillStyle=day?['#657e96','#415f78','#87b1c5'][Math.floor(3*r)]:
    r<.42?'#283b58':r<.62?'#526589':r<.73?'#96bfdd':r<.83?'#f0cf9d':r<.95?'#e7effb':'#ffad6c'
  c.fillRect(x+1,y+3,14,21)
  c.fillStyle='#03193760';c.fillRect(x+1,y+3,14,4)
  c.fillStyle='#ffffff22';c.fillRect(x,y+26,16,2)
 }
 map.needsUpdate=true
}
function batch(){
 const vertices=[],uv=[],color=[],index=[]
 function add(x,y,z,u,v,f){vertices.push(x,y,z);uv.push(u,v);color.push(f,f,f)}
 return {
  wall(x,z,a,b,lo,hi,width,height,f,u=0,v=0){
   const n=vertices.length/3
   add(x,lo,z,u+width,v,f*.78);add(x,hi,z,u+width,v+height,f)
   add(a,hi,b,u,v+height,f);add(a,lo,b,u,v,f*.78)
   index.push(n,n+1,n+2,n,n+2,n+3)
  },
  roof(p,h,f){
   const n=vertices.length/3
   const pts=[]
   for(let i=0;i<p.length;i+=2){
    pts.push(new T.Vector2(p[i],p[i+1]));add(p[i],h,p[i+1],p[i]/30,p[i+1]/30,f)
   }
   for(const [a,b,c] of T.ShapeUtils.triangulateShape(pts,[]))index.push(n+c,n+b,n+a)
  },
  draw(scene,opts){
   const geo=new T.BufferGeometry()
   for(const [name,array,size] of [['position',vertices,3],['color',color,3],['uv',uv,2]])geo.setAttribute(name,new T.Float32BufferAttribute(array,size))
   geo.setIndex(index)
   const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,...opts}))
   scene.add(mesh);return mesh
  }
 }
}
async function loadDistrict(){
 const [data,image]=await Promise.all([
  fetch('./crossing.bin').then(r=>r.arrayBuffer()),imageAsset('crossing.webp')
 ])
 const count=new Uint32Array(data,0,1)[0]
 if(count!==15||data.byteLength!==(count+1)*4+6021*60)throw Error('Invalid landmark bundle')
 const skip=new Set(new Uint32Array(data,4,count))
 const raw=new T.InterleavedBuffer(new Float32Array(data,(count+1)*4),5)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.InterleavedBufferAttribute(raw,3,0))
 geometry.setAttribute('uv',new T.InterleavedBufferAttribute(raw,2,3))
 const map=texture(image.width,image.height);map.flipY=false
 map.image.getContext('2d').drawImage(image,0,0)
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map,side:T.DoubleSide}))
 return {mesh,skip}
}
function rooftops(){
 const map=texture(512),c=map.image.getContext('2d'),random=rng()
 c.fillStyle='#babac3';c.fillRect(0,0,512,512)
 for(let i=0;i<512;i+=32){
  c.fillStyle='#414b603a';c.fillRect(i,0,1,512);c.fillRect(0,i,512,1)
 }
 for(let i=0;i<18000;i++){
  c.fillStyle=random()>.5?'#f2f6ff33':'#17244522';c.fillRect(random()*512,random()*512,3,3)
 }
 for(let i=0;i<48;i++){
  const x=Math.floor(random()*16)*32,y=Math.floor(random()*16)*32
  c.fillStyle='#596172';c.fillRect(x-4,y+5,27,23)
  c.fillStyle='#e8e7df';c.fillRect(x,y,26,22)
  c.fillStyle='#424857';c.beginPath();c.arc(x+13,y+11,8,0,7);c.fill()
  c.fillStyle='#9fabb9';for(let k=4;k<20;k+=3)c.fillRect(x+4,y+k,18,1)
 }
 map.wrapS=map.wrapT=T.RepeatWrapping;return map
}
function blocks(scene,city,windows,atlas,roofTexture){
 const rand=rng(),walls=batch(),roofs=batch(),signs=batch()
 for(const [h,p] of city.b){
  const tint=.55+rand()*.52
  roofs.roof(p,h,tint)
  if(h>10&&Math.hypot(p[0],p[1])<200){
   // Low parapets and a couple of rooftop mechanical units.
   const cx=p.reduce((s,a,i)=>i%2?s:s+a,0)*2/p.length
   const cz=p.reduce((s,a,i)=>i%2?s+a:s,0)*2/p.length
   let inside=false,min=Infinity
   for(let j=0;j<p.length;j+=2){
    const x=p[j],z=p[j+1],a=p[(j+2)%p.length],b=p[(j+3)%p.length]
    if((z>cz)!=(b>cz)&&cx<x+(a-x)*(cz-z)/(b-z))inside=!inside
    const t=clamp(((cx-x)*(a-x)+(cz-z)*(b-z))/((a-x)**2+(b-z)**2),0,1)
    min=Math.min(min,Math.hypot(cx-x-t*(a-x),cz-z-t*(b-z)))
    roofs.wall(x,z,a,b,h,h+.46,0,0,1.22)
   }
   if(inside&&min>4){
    const m=Math.min(5,min*.56),q=[cx-m,cz-m,cx+m,cz-m,cx+m,cz+m,cx-m,cz+m]
    roofs.roof(q,h+2.8,1.36)
    for(let j=0;j<8;j+=2)roofs.wall(q[j],q[j+1],q[(j+2)%8],q[(j+3)%8],h,h+2.8,0,0,.34+j/12)
   }
  }
  for(let i=0;i<p.length;i+=2){
   const x=p[i],z=p[i+1],a=p[(i+2)%p.length],b=p[(i+3)%p.length]
   const dx=a-x,dz=b-z,len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len
   const light=(.76+.26*nz-.18*nx)*tint
   walls.wall(x,z,a,b,0,h,len/58,h/58,light,rand(),0)
   if(atlas){
    const region=facade(h,x,z,a,b)
    if(region){
     const [u,v,w,y,f]=region
     signs.wall(x+nx*.084,z+nz*.084,a+nx*.084,b+nz*.084,0,h,w,y,f,u,v)
    }
   }
  }
 }
 windows.wrapS=windows.wrapT=T.RepeatWrapping
 const buildings=walls.draw(scene,{map:windows}),tops=roofs.draw(scene,{map:roofTexture,color:0x50607e})
 const ads=signs.draw(scene,{map:atlas})
 return day=>{tops.material.color.set(day?0xe2e3e2:0x586887);ads.visible=!day&&!!atlas;buildings.material.color.setScalar(day?1.15:1)}
}
export async function scene3D(city,forceWebGL,onLoss){
 const renderer=new T.WebGPURenderer({antialias:false,alpha:false,forceWebGL,outputBufferType:T.HalfFloatType,powerPreference:'low-power'})
 await renderer.init()
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.38,2000)
 const backend=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
 const canvas=renderer.domElement
 renderer.onDeviceLost=onLoss
 canvas.addEventListener('webglcontextlost',onLoss,{once:true})
 const [image,district]=await Promise.all([imageAsset('neon.webp').catch(()=>null),loadDistrict().catch(()=>null)])
 const atlas=image?texture(image.width,image.height):null
 if(atlas){atlas.image.getContext('2d').drawImage(image,0,0);atlas.needsUpdate=true}
 const windows=texture(512)
 const landmarks=new T.Group(),roofTexture=rooftops()
 scene.add(landmarks)
 if(district)scene.add(district.mesh)
 const cityGroup=blocks(scene,{b:city.b.filter((b,i)=>!district?.skip.has(i))},windows,atlas,roofTexture)
 const centre=district?blocks(landmarks,{b:city.b.filter((b,i)=>district.skip.has(i))},windows,atlas,roofTexture):null
 const animate=activity(T,scene)
 function changeBlocks(day){
  paintWindows(windows,day);cityGroup(day)
  if(centre){centre(day);landmarks.visible=!day;district.mesh.visible=day}
 }
 let resolver=null,metrics='',prior=null
 if(backend==='WebGPU'){
  try{resolver=await reconstruction(renderer,scene,camera)}
  catch(e){console.warn('Reconstruction unavailable',e)}
 }
 const planes=[1000,128].map((size,i)=>{
  const map=texture(i?1536:1536),mesh=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map,transparent:!!i,depthWrite:!i}))
  mesh.renderOrder=i?-20:0;mesh.rotation.x=-Math.PI/2;mesh.position.y=i?.035:0;scene.add(mesh)
  return (day,wet)=>{
   const c=map.image.getContext('2d'),s=map.image.width/size
   c.setTransform(s,0,0,s,map.image.width/2,map.image.height/2)
   roads(c,city,day);if(i){surface(c,city,day,wet);path(c);c.save();c.globalCompositeOperation="destination-in";const fade=c.createRadialGradient(0,0,45,0,0,64);fade.addColorStop(0,"white");fade.addColorStop(1,"transparent");c.fillStyle=fade;c.fillRect(-64,-64,128,128);c.restore()}
   map.needsUpdate=true
  }
 })
 const here=new T.Mesh(new T.SphereGeometry(1.05,16,10),new T.MeshBasicMaterial({color:0x16ffe0}))
 scene.add(here)
 const ring=new T.Mesh(new T.RingGeometry(1.25,1.58,32),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}))
 ring.rotation.x=-Math.PI/2;here.add(ring)
 const sky=texture(8,256),skyC=sky.image.getContext('2d')
 scene.background=sky
 const rainPos=new Float32Array(6*700),rand=rng()
 for(let i=0;i<rainPos.length;i+=6){
  const x=(rand()-.5)*70,y=(rand()-.5)*70,z=-rand()*60
  rainPos.set([x,y,z,x+.22,y-1,z],i)
 }
 const rainSeed=rainPos.slice(),rainGeo=new T.BufferGeometry()
 rainGeo.setAttribute('position',new T.BufferAttribute(rainPos,3))
 const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xcde9ff,transparent:true,opacity:.38,fog:false}))
 camera.add(rain);scene.add(camera)
 const vector=new T.Vector3(),caster=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0)
 let lastTheme='',lastRain=null
 return {canvas,backend,get temporal(){return !!resolver},
  reset(){resolver?.reset()},
  resize(w,h,d){renderer.setSize(Math.round(w*d),Math.round(h*d),false);camera.aspect=w/h;camera.updateProjectionMatrix()},
  draw(v,t,day,wet,walker,options=false){
   const themeChange=lastTheme!==day||wet!==lastRain
   if(lastTheme!==day||wet!==lastRain){
    changeBlocks(day);planes.forEach(p=>p(day,wet));lastRain=wet
    const g=skyC.createLinearGradient(0,0,0,140)
    g.addColorStop(0,day?'#439cd6':'#12275d');g.addColorStop(.6,day?'#a2d6ed':'#6568a3');g.addColorStop(1,day?'#d7e5ea':'#efa68a')
    skyC.fillStyle=g;skyC.fillRect(0,0,8,256);sky.needsUpdate=true
    scene.fog=new T.FogExp2(day?0xbed0de:0x253a63,.0023);lastTheme=day
   }
   scene.fog.density=(wet?.0023:.00155)*Math.min(1,160/v.d)
   const d=v.d*Math.cos(v.tilt)
   camera.position.set(v.x+d*Math.sin(v.yaw),v.y+v.d*Math.sin(v.tilt),v.z+d*Math.cos(v.yaw))
   camera.lookAt(v.x,v.y,v.z)
   rain.visible=wet
   if(wet){
    for(let i=1;i<rainPos.length;i+=6){
     const y=35-((rainSeed[i]+35+t*(16+2*(i%5)))%70)
     rainPos[i]=y;rainPos[i+3]=y-1
    }
    rainGeo.attributes.position.needsUpdate=true
   }
   here.visible=!!walker;if(walker)here.position.set(walker[0],1.18,walker[1])
   animate(t,day,wet)
   renderer.info.reset()
   let label=''
   if(options&&resolver){
    const cut=themeChange||!prior||Math.hypot(v.x-prior.x,v.y-prior.y,v.z-prior.z)>Math.max(6,.12*v.d)||
      Math.abs(Math.sin((v.yaw-prior.yaw)*.5))>.09||Math.abs(v.tilt-prior.tilt)>.15||Math.abs(Math.log(v.d/prior.d))>.16
    const opts=typeof options==='object'?options:{scale:options==='fast'?.6:options==='quality'?.83:1}
    try{
     label='Temporal · '+resolver.draw({...opts,day,wet,cut})+' · '
    }catch(e){
     console.warn('Using native rendering',e);resolver.dispose();resolver=null
     renderer.render(scene,camera)
    }
   }else{
    resolver?.reset()
    renderer.render(scene,camera)
   }
   prior={...v}
   metrics=label+(day&&district?'PLATEAU · ':'')+(renderer.info.render.drawCalls+(label?2:0))+' calls · '+renderer.info.render.triangles.toLocaleString()+' triangles'
  },
  project(p){vector.set(p.x,p.h+.4,p.z).project(camera);return [vector.x,vector.y,vector.z]},
  point(x,y){caster.setFromCamera({x,y},camera);const hit=caster.ray.intersectPlane(floor,vector);return hit?[hit.x,hit.z]:null},
  info(){return metrics},
  dispose(){renderer.onDeviceLost=()=>{};resolver?.dispose();renderer.dispose()}
 }
}
