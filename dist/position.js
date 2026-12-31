// Work in a local tangent plane at the phone. Geometry is station track, not an entrance.
export function matchStation({coords:c,timestamp},geography,now=Date.now()){
 if(!c||![c.latitude,c.longitude,c.accuracy,timestamp].every(Number.isFinite)||c.accuracy<=0||Math.abs(c.latitude)>90||Math.abs(c.longitude)>180)return {status:'invalid',rows:[]};
 if(Math.abs(now-timestamp)>20000)return {status:'stale',rows:[]};
 if(c.accuracy>600)return {status:'weak',rows:[]};
 const dx=111320*Math.cos(c.latitude*Math.PI/180),dy=110960;
 const rows=Object.entries(geography).map(([id,paths])=>{
  let meters=Infinity;
  for(const points of paths)for(let j=1;j<points.length;j++){
   const a=points[j-1],b=points[j];
   const x=(a[1]-c.longitude)*dx,y=(a[0]-c.latitude)*dy;
   const u=(b[1]-a[1])*dx,v=(b[0]-a[0])*dy;
   const k=Math.max(0,Math.min(1,-(x*u+y*v)/(u*u+v*v||1)));
   meters=Math.min(meters,Math.hypot(x+k*u,y+k*v))
  }
  return {id,meters}
 }).sort((a,b)=>a.meters-b.meters);
 if(rows[0].meters>1500+c.accuracy)return {status:'far',rows:[]};
 const uncertain=rows[1].meters-rows[0].meters<Math.max(50,c.accuracy*2+15)||c.accuracy>120;
 return {status:uncertain?'ambiguous':'near',rows:rows.filter(r=>r.meters<=Math.max(420,rows[0].meters+2*c.accuracy+100)).slice(0,4)}
}
export function parseCode(raw,db,scan=false){
 let text=String(raw).normalize('NFKC').toUpperCase().replace(/[\s.\-‐·]+/g,'');
 if(scan)text=text.replace(/^([A-Z]B?)([O0-9IL]{2})$/,(_,a,b)=>a+b.replaceAll('O','0').replace(/[IL]/g,'1'));
 if(!/^([A-Z]|MB)\d{1,2}$/.test(text))return null;
 const k=text.replace(/^MB/,'Mb').replace(/^([A-Z]b?)(\d)$/,'$10$2');
 return db[k]?k:null
}
export function rideStops(route,db){
 const rows=[];
 for(const leg of route.legs)for(const code of leg.codes){
  const id=db[code].id;
  if(rows.at(-1)?.id===id){rows.at(-1).out=code;continue}
  rows.push({id,code,out:code,walk:leg.kind==='walk'})
 }
 return rows
}
// Conservative, foreground-only hint. Motion never selects a stop or supplies a position.
export function motionWindow(){
 let last=0,sum=0,samples=0,windowStart=null,moving=0,quiet=0,gravity;
 function reset(){sum=samples=moving=quiet=0;windowStart=null;gravity=undefined}
 return function feed(ms,a,withGravity=false){
  if(!a||![a.x,a.y,a.z].every(Number.isFinite))return 'missing';
  if(last&&ms-last>2600)reset();last=ms;
  let vec=[a.x,a.y,a.z];
  if(withGravity){
   gravity??=vec;
   gravity=vec.map((v,i)=>gravity[i]*.92+v*.08);
   vec=vec.map((v,i)=>v-gravity[i])
  }
  if(!windowStart)windowStart=ms;
  const energy=Math.hypot(...vec);
  samples++;sum+=Math.min(energy,5)**2;
  if(ms-windowStart<950)return null;
  const rms=Math.sqrt(sum/samples),elapsed=Math.min(1.5,(ms-windowStart)/1000);
  const count=samples;windowStart=ms;sum=samples=0;
  if(count<4)return 'missing';
  if(rms>.17&&rms<1.75){moving+=elapsed;quiet=0}
  else if(rms<.115)quiet+=elapsed;
  else {if(rms>=1.75)moving=0;quiet=0}
  if(moving>=18&&quiet>=6){reset();return 'possible'}
  if(quiet>=6)moving=0;
  return moving>=5?'moving':'listening'
 }
}
