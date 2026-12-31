import fs from 'node:fs'
import assert from 'node:assert/strict'
import {frame as animate,readPixels,dev,errors,uploads} from './dawn.mjs'
const {scene3D}=await import('./scene.js')
const city=JSON.parse(fs.readFileSync(new URL('../../dist/shibuya/city.json',import.meta.url)))
const g=await scene3D(city,false,()=>errors.push('device lost'))
assert.equal(g.backend,'WebGPU')
for(const [w,h,day,wet,yaw,tilt,d] of [[390,844,false,false,.52,.68,160],[844,390,true,true,.35,.66,123],[420,820,false,false,2.7,1.1,270]]){
 g.resize(w,h,1)
 for(let frame=0;frame<(process.env.HIGH?4:1);frame++){
 animate();g.draw({x:w<h?14:7,y:w<h?9:2,z:w<h?14:6,d,yaw,tilt},1+frame/30,day,wet,day?[2,2]:null,!!process.env.HIGH)
 await dev.queue.onSubmittedWorkDone()
 }
 const {canvas,img}=await readPixels()
 if(process.env.CAPTURE)fs.writeFileSync('frame'+w+'.png',canvas.toBuffer('image/png'))
 console.log(w,h,g.backend,g.info(),uploads,errors.length,new Set(img.data).size)
 assert(new Set(img.data).size>140)
 assert(uploads>=6);if(day)assert(g.info().includes('PLATEAU'))
 assert.deepEqual(errors,[])
}
// With a cold history both halves use the same sample positions.
// Only the left portion should change when the divider is enabled.
if(process.env.HIGH){
 const pose={x:14,y:9,z:14,d:160,yaw:.52,tilt:.68}
 g.resize(390,844,1)
 async function sample(split){
  g.reset();animate()
  g.draw(pose,1,false,false,null,{scale:.6,sharp:.8,split})
  await dev.queue.onSubmittedWorkDone()
  const {img}=await readPixels()
  assert.match(g.info(),/Temporal · 234 × 506 to 390 × 844/)
  return img.data
 }
 const a=await sample(0),b=await sample(.5)
 let left=0,right=0
 for(let i=0;i<a.length;i+=4){
  const delta=Math.abs(a[i+1]-b[i+1])
  if((i/4)%390<195)left+=delta
  else right+=delta
 }
 assert.ok(left>50000);assert.equal(right,0)
 assert.deepEqual(errors,[])
 console.log('Split comparison passed with an identical enhanced half')
}
process.exit(0)
