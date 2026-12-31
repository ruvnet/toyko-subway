import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import city from '../../dist/shibuya/city.json' with {type:'json'}
import {flight,places,route,portrait,landscape} from './city.js'
import {makeClearance} from './clearance.js'

const protect=makeClearance(city)
const focus=p=>({x:p.x,z:p.z,y:p.h*.52,d:Math.max(100,p.h*1.8),yaw:.29,tilt:p.h>60?.76:1.03})
const buildings=city.b.map(([height,p])=>{
  const x=p.filter((_,i)=>!(i%2)),z=p.filter((_,i)=>i%2)
  return {height,p,xMin:Math.min(...x),xMax:Math.max(...x),zMin:Math.min(...z),zMax:Math.max(...z)}
})
// Independent winding number test on the actual eye position.
function inside(v) {
  const x=v.x+v.d*Math.cos(v.tilt)*Math.sin(v.yaw)
  const y=v.y+v.d*Math.sin(v.tilt)
  const z=v.z+v.d*Math.cos(v.tilt)*Math.cos(v.yaw)
  for(const {height,p,xMin,xMax,zMin,zMax} of buildings) {
    if(y>height+3 || x<xMin || x>xMax || z<zMin || z>zMax)continue
    let winding=0
    for(let i=0;i<p.length;i+=2) {
      const next=(i+2)%p.length
      const side=(p[next]-p[i])*(z-p[i+1])-(x-p[i])*(p[next+1]-p[i+1])
      if(p[i+1]<=z && p[next+1]>z && side>0) winding++
      if(p[i+1]>z && p[next+1]<=z && side<0) winding--
    }
    if(winding)return height
  }
  return 0
}

let samples=0, failures=0, maxStep=0
function check(v,dt=1/30) {
  const p=protect(Object.freeze(v),dt)
  assert.notEqual(p,v)
  assert.ok(Number.isFinite(p.d)&&Number.isFinite(p.tilt))
  for(const key of ['x','y','z','yaw'])assert.equal(p[key],v[key])
  assert.ok(Math.abs(p.d*Math.cos(p.tilt)-v.d*Math.cos(v.tilt))<1e-6)
  if(inside(v)) failures++
  assert.equal(inside(p),0,JSON.stringify(p))
  samples++
  return p
}
for(const base of [portrait,landscape]) {
  protect(base,0)
  for(let i=0;i<720;i++) {
    const v={...base,...flight(base,i/720)}
    assert.deepEqual(check(v),v)
  }
  let last
  for(let i=0;i<720;i++) {
    const v={...base,yaw:i*Math.PI/360},p=check(v)
    if(last)maxStep=Math.max(maxStep,Math.abs(last.tilt-p.tilt))
    last=p
  }
}
assert.ok(maxStep<.04)
assert.ok(failures>=19,'the regression must include actual tower intersections')
for(const [i,[x,z]] of route.entries()) {
  const t=i/(route.length-1)
  const v={x,y:1,z,d:69,tilt:1.33-.24*t,yaw:.72-.29*t}
  assert.deepEqual(check(v,0),v)
}
for(const p of places.slice(1)) {
  const v=focus(p)
  assert.deepEqual(check(v,0),v)
  for(let i=0;i<36;i++)check({...v,d:32,yaw:i*Math.PI/18,tilt:.32})
  for(const end of [portrait,landscape,...places.slice(1).map(focus)]) {
    const a={...v}
    for(let i=0;i<30;i++) {
      for(const k in a)a[k]+=(end[k]-a[k])*(1-Math.exp(-8/30))
      check({...a})
    }
  }
}
// Repeat a stationary pose to ensure damping does not feed back into itself.
const blocked={...portrait,yaw:319*Math.PI/180}
const safe=check(blocked,0)
assert.ok(safe.d>blocked.d)
for(let i=0;i<120;i++)assert.deepEqual(check(blocked),safe)
for(let i=0;i<60;i++)check(portrait)
assert.deepEqual(check(portrait),portrait)
// Check the second set of roofs directly. Place the eye at each
// horizontal vertex position and compare the clearance with actual mesh Y.
const mesh=readFileSync(new URL('../../dist/shibuya/crossing.bin',import.meta.url))
const offset=4*(1+mesh.readUInt32LE(0))
const data=new Float32Array(mesh.buffer,mesh.byteOffset+offset,(mesh.length-offset)/4)
let meshSamples=0
for(let i=0;i<data.length;i+=5) {
  const x=data[i],y=data[i+1],z=data[i+2]
  const tilt=.32,d=32
  const a=protect({x,y:0,z:z-d*Math.cos(tilt),d,tilt,yaw:0},0)
  assert.ok(a.d*Math.sin(a.tilt)>y+.5)
  meshSamples++
}
const t0=performance.now()
for(let i=0;i<10000;i++)protect({...portrait,yaw:i*.018},1/30)
const meanUs=(performance.now()-t0)/10
console.log({samples,meshSamples,unprotectedIntersections:failures,protectedIntersections:0,largestHalfDegreeOrbitPitchStep:+(maxStep*180/Math.PI).toFixed(2),meanMicroseconds:+meanUs.toFixed(2)})
