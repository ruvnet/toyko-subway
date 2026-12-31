import fs from 'node:fs'
import assert from 'node:assert/strict'
import {frame as animate,readPixels,dev,errors,uploads} from './dawn.mjs'
const {scene3D}=await import('./scene.js')
const city=JSON.parse(fs.readFileSync(new URL('../../dist/shibuya/city.json',import.meta.url)))
const g=await scene3D(city,false,()=>errors.push('device lost'))
assert.equal(g.backend,'WebGPU')
const preset=process.env.MODE||'quality',ref=preset==='ref', dpr=ref?2:1
const w=224*dpr,h=392*dpr
g.resize(w,h,1)
const name=process.env.OUT||'/tmp/'+preset
fs.mkdirSync(name,{recursive:true})
for(let i=0;i<20;i++){
 const f=Math.max(0,i-7)
 animate()
 const pose={x:9,y:8,z:8,d:145-f*.32,tilt:.48,yaw:.44+f*.0034}
 if(i>=17){pose.x=-18;pose.yaw=-.19}
 g.draw(pose,1+f/30,false,false,null,preset==='old'?true:ref?false:preset)
 await dev.queue.onSubmittedWorkDone()
 const {canvas,img}=await readPixels()
 fs.writeFileSync(name+'/'+i+'.png',canvas.toBuffer('image/png'))
 if(!i)console.log(w,h,g.backend,g.info(),uploads,errors.length,new Set(img.data).size)
 if(preset!=='old'||i>0)assert(new Set(img.data).size>140)
 assert(uploads>=6)
 if(!ref)assert(g.info().includes('Temporal'))
 assert.deepEqual(errors,[])
}
process.exit(0)
