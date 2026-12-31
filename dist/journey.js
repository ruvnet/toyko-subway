// Time is expressed in model minutes. Trains, walks and platform changes share one seek bar.
export const keyOf=(a,b)=>[a,b].sort().join('|');
export function samplePath(d){
 const list=d.match(/[MLQ]|[-+]?(?:\d+\.?\d*|\.\d+)/g);
 const pts=[];
 let j=0;
 const point=()=>[+list[j++],+list[j++]];
 while(j<list.length){
  const cmd=list[j++];
  if(cmd==='M'||cmd==='L')pts.push(point());
  else if(cmd==='Q'){
   const a=pts.at(-1),b=point(),c=point();
   for(let i=1;i<=6;i++){
    let t=i/6,u=1-t;
    pts.push([0,1].map(k=>u*u*a[k]+2*u*t*b[k]+t*t*c[k]))
   }
  }else throw new Error('Unsupported track command '+cmd)
 }
 return pts
}
export function pathMeasure(points){
 let distance=0;
 const segs=[];
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y,d=Math.hypot(dx,dy);
  if(!d)continue;
  segs.push({x,y,dx,dy,start:distance,angle:Math.atan2(dy,dx),d});distance+=d
 }
 function at(q){
  if(!segs.length)return {x:points[0][0],y:points[0][1],angle:0};
  const offset=Math.min(1,Math.max(0,q))*distance;
  let a=0,b=segs.length-1;
  while(a<b){const m=(a+b+1)>>1;if(segs[m].start<=offset)a=m;else b=m-1}
  const s=segs[a],v=(offset-s.start)/s.d;
  return {x:s.x+s.dx*v,y:s.y+s.dy*v,angle:s.angle}
 }
 return {at,distance}
}
export function itinerary(route,db,lookup){
 const spans=[];let total=0;
 function add(kind,a,b,line,dur,ps){
  const start=total;total+=dur;
  spans.push({kind,a,b,line,start,end:total,...pathMeasure(ps)})
 }
 for(const leg of route.legs){
  const {codes,line}=leg;
  if(leg.changeMinutes){
   const k=codes[0];add('change',k,k,line,leg.changeMinutes,[[db[k].x,db[k].y]])
  }
  for(let i=1;i<codes.length;i++){
   const a=codes[i-1],b=codes[i],e=lookup.get(keyOf(a,b));
   let points=e?samplePath(e.d):[a,b].map(k=>[db[k].x,db[k].y]);
   if(e&&e.a!==a)points.reverse();
   add(leg.kind,a,b,line||null,leg.minutes/(codes.length-1),points)
  }
 }
 function at(progress){
  const time=progress*total,stage=spans.find(p=>p.end>time)||spans.at(-1);
  let u=Math.max(0,Math.min(1,(time-stage.start)/(stage.end-stage.start)));
  if(stage.kind==='ride')u=u*u*(3-2*u);
  return {...stage.at(u),stage,time,arrived:progress>=1}
 }
 return {total,at,spans}
}
