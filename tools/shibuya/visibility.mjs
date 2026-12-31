import city from '../../dist/shibuya/city.json' with {type:'json'}
import assert from 'node:assert/strict'
import {route,flight,portrait,landscape} from './city.js'
function visibility(x,y,z,d,tilt,yaw){
 const dx=Math.sin(yaw),dz=Math.cos(yaw)
 for(const [h,p] of city.b){
  if(h<=y||Math.hypot(p[0]-x,p[1]-z)>400)continue
  for(let i=0;i<p.length;i+=2){
   const ax=p[i]-x,az=p[i+1]-z,bx=p[(i+2)%p.length]-x,bz=p[(i+3)%p.length]-z
   const a=dz*ax-dx*az,b=dz*bx-dx*bz
   if(a*b>0||a===b)continue
   const t=a/(a-b),q=(ax+(bx-ax)*t)*dx+(az+(bz-az)*t)*dz
   if(q>0&&q<d*Math.cos(tilt)&&q*Math.tan(tilt)+y<h)return h
  }
 }
 return 0
}
for(const {x,y,z,d,yaw,tilt} of [portrait,landscape]){
 let misses=[]
 for(let i=0;i<360;i++){
  const pose=flight({d,yaw,tilt},i/360)
  const h=visibility(x,y,z,pose.d,pose.tilt,pose.yaw)
  if(h)misses.push([i,h])
 }
 assert.deepEqual(misses,[])
}
for(const [i,[x,z]] of route.entries())assert.equal(visibility(x,1,z,69,1.33-.24*i/(route.length-1),.72-.29*i/(route.length-1)),0)
console.log('720 orbital sight lines and 8 walk waypoints passed')

// Verify the full path clears the buildings in the portrait opening view.
const {x,y,z,d,tilt,yaw}=portrait
const eyeY=y+d*Math.sin(tilt)
for (const [px,pz] of route) {
 const dx=x+d*Math.cos(tilt)*Math.sin(yaw)-px, dz=z+d*Math.cos(tilt)*Math.cos(yaw)-pz
 assert.equal(visibility(px,.1,pz,Math.hypot(dx,dz,eyeY),Math.atan2(eyeY,Math.hypot(dx,dz)),Math.atan2(dx,dz)),0)
}
