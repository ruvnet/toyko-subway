// Optional offscreen Dawn smoke test. The canvas bridge implements pixel upload and readback.
import {create,globals} from 'webgpu'
import {createCanvas,Image} from '@napi-rs/canvas'
import fs from 'node:fs'
Object.assign(globalThis,globals)
globalThis.self=globalThis;let animation;globalThis.requestAnimationFrame=f=>{animation=f;return 1};globalThis.cancelAnimationFrame=()=>{}
Object.defineProperty(navigator,'gpu',{value:create([])})
export let target,dev,errors=[],uploads=0
const context={
 configure({device,format,usage}){
  dev=device;this.format=format;this.usage=usage
  dev.addEventListener('uncapturederror',e=>{errors.push(e.error.message);console.error(e.error.message)})
 },
 getCurrentTexture(){
  const {width,height}=this.canvas
  if(target?.width!==width||target.height!==height)
    target=dev.createTexture({size:[width,height],format:this.format,usage:this.usage})
  return target
 }
}
globalThis.Image=class extends Image{
 set src(value){super.src=fs.readFileSync(new URL('../../dist/shibuya/'+value,import.meta.url))}
}
globalThis.fetch=async path=>new Response(fs.readFileSync(new URL('../../dist/shibuya/'+path,import.meta.url)))
globalThis.document={createElement:()=>createCanvas(32,32),createElementNS:()=>{
 const c={width:300,height:150,style:{},getContext:()=>context,addEventListener(){}}
 context.canvas=c;return c
}}
GPUQueue.prototype.copyExternalImageToTexture=function({source,flipY},dst,{width,height}){
 const px=source.getContext('2d').getImageData(0,0,width,height).data
 const data=new Uint8Array(px.length)
 for(let i=0;i<height;i++)data.set(px.subarray(i*width*4,(i+1)*width*4),(flipY?height-1-i:i)*width*4)
 this.writeTexture(dst,data,{bytesPerRow:width*4},[width,height]);uploads++
}
export function frame(){animation(performance.now())}
export async function readPixels(){
 const {width:w,height:h}=target
 const stride=Math.ceil(w/64)*256
 const buffer=dev.createBuffer({size:stride*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ})
 const enc=dev.createCommandEncoder()
 enc.copyTextureToBuffer({texture:target},{buffer,bytesPerRow:stride},[w,h])
 dev.queue.submit([enc.finish()])
 await buffer.mapAsync(GPUMapMode.READ)
 const canvas=createCanvas(w,h),ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h)
 const raw=new Uint8Array(buffer.getMappedRange())
 const channels=context.format.startsWith('bgra')?[2,1,0,3]:[0,1,2,3]
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<4;c++)img.data[(y*w+x)*4+c]=raw[y*stride+x*4+channels[c]]
 ctx.putImageData(img,0,0);buffer.unmap();buffer.destroy()
 return {canvas,img}
}
