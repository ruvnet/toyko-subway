import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {map2D} from './map.js'
import city from '../../dist/shibuya/city.json' with {type:'json'}
globalThis.document={createElement:()=>createCanvas(10,10)}
const image=await loadImage(readFileSync(new URL('../../dist/shibuya/neon.webp',import.meta.url)))
for(const flat of [true,false]){
 const g=map2D(city,flat,image)
 for(const [width,height] of [[390,844],[844,390],[1363,936]]){
  g.resize(width,height,1)
  for(const day of [false,true]){
   g.draw({x:7,z:6,y:2,d:128,tilt:.68,yaw:.44},1,day,false,[5,5])
   if(process.env.CAPTURE&&!flat&&!day)writeFileSync('/tmp/shibuya'+width+'.png',g.canvas.toBuffer('image/png'))
   const data=g.canvas.getContext('2d').getImageData(0,0,width,height).data
   assert(new Set(data).size>80)
   const a=g.project({x:10,z:16,h:0}),b=g.point(...a)
   assert(Math.abs(b[0]-10)+Math.abs(b[1]-16)<.01)
  }
 }
 console.log(g.backend,'6 frames and coordinate round trips passed')
}
