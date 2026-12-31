// Compare a deterministic 20 frame trajectory against a 2x per axis render.
// MAE uses display luma on the 0 to 255 scale. Lower is closer to reference.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import assert from 'node:assert/strict'
const paths=process.argv.slice(2)
assert.ok(paths.length>=2,'node metrics.mjs /tmp/ref /tmp/native /tmp/quality …')
async function read(path,frame,d){
 const w=224*d,h=392*d,c=createCanvas(w,h).getContext('2d')
 const img=await loadImage(path+'/'+frame+'.png')
 assert.equal(img.width,w);assert.equal(img.height,h)
 c.drawImage(img,0,0)
 const {data:p}=c.getImageData(0,0,w,h)
 const out=new Float32Array(224*392)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4
  out[Math.floor(y/d)*224+Math.floor(x/d)]+=(p[i]*.2126+p[i+1]*.7152+p[i+2]*.0722)/(d*d)
 }
 return out
}
function mae(a,b){
 let sum=0
 for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-(b?b[i]:0))
 return sum/a.length
}
const reference=paths.shift()
const ref=[]
for(let i=0;i<20;i++)ref.push(await read(reference,i,2))
for(const dir of paths){
 let frame,error
 const result={first:0,still:0,moving:0,staticVariation:0,motionDeltaError:0,cut:0}
 for(let i=0;i<20;i++){
  const prev=frame,prior=error
  frame=await read(dir,i,1);error=frame.map((v,k)=>v-ref[i][k])
  if(!i)result.first=mae(error)
  if(i>=3&&i<8){result.still+=mae(error)/5;result.staticVariation+=mae(frame,prev)/5}
  if(i>=8&&i<=16){result.moving+=mae(error)/9;result.motionDeltaError+=mae(error,prior)/9}
  if(i===17)result.cut=mae(error)
 }
 for(const key in result)result[key]=+result[key].toFixed(3)
 console.log(dir,result)
}
