// Three.js supplies scene colour, hardware depth and unjittered motion vectors.
// Resolve into a pair of display sized histories, then sharpen only the final image.
// WebGPU only. No dependency on a proprietary driver, model or remote service.
import {RenderTarget,DepthTexture,HalfFloatType,Matrix4,WebGPUCoordinateSystem} from 'three/webgpu'
import {mrt,output,velocity} from 'three/tsl'

const common=`
struct Params {
  prevFromClip:mat4x4f,
  outputSize:vec2f, offset:vec2f,
  near:f32, far:f32, history:f32, sharp:f32,
  split:f32, glow:f32, rain:f32, age:f32
}
@group(0) @binding(0) var<uniform> p:Params;
@group(0) @binding(1) var smoothTex:sampler;
@group(0) @binding(2) var color:texture_2d<f32>;
@group(0) @binding(3) var previous:texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) index:u32)->@builtin(position) vec4f {
  let xy=vec2f(f32((index<<1u)&2u),f32(index&2u));
  return vec4f(xy*2.-1.,0.,1.);
}
fn luma(c:vec3f)->f32 {return dot(c,vec3f(.23,.68,.09));}
`
const resolve=common+`
@group(0) @binding(4) var depth:texture_depth_2d;
@group(0) @binding(5) var motion:texture_2d<f32>;
fn distanceZ(z:f32)->f32 {return p.near*p.far/(p.far-z*(p.far-p.near));}
@fragment fn fs(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let uv=pos.xy/p.outputSize;
  let dims=vec2i(textureDimensions(color));
  let coord=uv*vec2f(dims)-p.offset;
  let b=vec2i(floor(coord));
  var lo=vec3f(100.);var hi=vec3f(0.);
  var sum=vec3f(0.);var scale=0.;
  let px=clamp(b,vec2i(0),dims-1);
  let z=textureLoad(depth,px,0);
  let centerZ=distanceZ(z);
  // Weighted 3x3 reconstruction in perceptual space. Negative outer lobe
  // recovers fine lines. Local extrema bound ringing around neon signs.
  for(var j=-1;j<=1;j++){
    for(var i=-1;i<=1;i++){
      let q=b+vec2i(i,j);
      let samplePoint=clamp(q,vec2i(0),dims-1);
      let c=sqrt(max(textureLoad(color,samplePoint,0).rgb,vec3f(0.)));
      let d=vec2f(q)+.5-coord;
      let d2=dot(d,d);
      let shape=max(0.,1.-d2*.44);
      let w=shape*shape*(1.-.99*d2);
      sum+=w*c;scale+=w;
      lo=min(lo,c);hi=max(hi,c);
    }
  }
  let now=clamp(sum/max(scale,.001),lo,hi);
  let vel=textureLoad(motion,px,0).xy*vec2f(.5,-.5);
  let source=uv-vel;
  let previousPosition=p.prevFromClip*vec4f(uv*vec2f(2.,-2.)+vec2f(-1.,1.),z,1.);
  // Under perspective projection clip w equals positive view distance.
  let expectedZ=previousPosition.w*centerZ;
  let valid=all(source>vec2f(0.))&&all(source<vec2f(1.))&&p.history>.5&&expectedZ>0.;
  if(!valid){return vec4f(now,centerZ);}
  let old=textureSampleLevel(previous,smoothTex,source,0.);
  let dz=abs(expectedZ-old.a)/max(1.,expectedZ);
  let depthTrust=1.-smoothstep(.008,.055,dz);
  let velocityPixels=length(vel*p.outputSize);
  let speed=smoothstep(0.,15.,velocityPixels);
  let pad=vec3f(.009)+.025*(hi-lo);
  let safe=clamp(old.rgb,lo-pad,hi+pad);
  let disagreement=abs(luma(old.rgb)-luma(now));
  // A stationary silhouette may alternate between roof and sky at a
  // subpixel edge. Use the local range to distinguish that from a cut.
  let edge=smoothstep(.08,.45,luma(hi-lo));
  let still=1.-smoothstep(.02,1.8,velocityPixels);
  let trust=1.-(.82-.58*edge)*smoothstep(.11,.55,disagreement);
  let keep=mix(depthTrust,1.,still);
  // Increase persistence as more samples arrive, then cap persistence.
  let ageWeight=p.age/(p.age+.43);
  let factor=min(ageWeight,mix(mix(.84,.57,speed)*trust,.93,still))*keep*(1.-.19*p.rain);
  return vec4f(mix(now,safe,factor),centerZ);
}`
const present=common+`
fn sampleHistory(q:vec2f)->vec3f {return textureSampleLevel(previous,smoothTex,q,0.).rgb;}
fn highlights(q:vec2f)->vec3f {let c=sampleHistory(q);return c*max(luma(c)-.68,0.);}
@fragment fn fs(@builtin(position) pos:vec4f)->@location(0) vec4f {
 let inv=1./p.outputSize;
 let uv=pos.xy*inv;
 let dx=vec2f(inv.x,0.);let dy=vec2f(0.,inv.y);
 let mid=sampleHistory(uv);let a=sampleHistory(uv+dx);let b=sampleHistory(uv-dx);let c=sampleHistory(uv+dy);let d=sampleHistory(uv-dy);
 let lo=min(min(a,b),min(c,d));let hi=max(max(a,b),max(c,d));
 let span=hi-lo;
 let gain=p.sharp*(1.-.84*smoothstep(.10,.59,luma(span)));
 let residual=(mid-(a+b+c+d)*.25)*gain;
 let limit=min(vec3f(.078),span*.24+.014);
 var sharp=max(vec3f(0.),mid+clamp(residual,-limit,limit));
 let halo=highlights(uv+dx*3.5)+highlights(uv-dx*3.5)+highlights(uv+dy*3.5)+highlights(uv-dy*3.5);
 sharp+=halo*p.glow;
 var linear=sharp*sharp;
 if(p.split>0.&&uv.x<p.split){
   linear=textureSampleLevel(color,smoothTex,uv-p.offset/vec2f(textureDimensions(color)),0.).rgb;
 }
 let gamma=select(1.055*pow(max(linear,vec3f(0.)),vec3f(1./2.4))-.055,linear*12.92,linear<=vec3f(.0031308));
 return vec4f(gamma,1.);
}`

const jitter=[[.0,-.167],[-.25,.167],[.25,-.389],[-.375,-.056],[.125,.278],[-.125,-.278],[.375,.056],[-.438,.389],[.062,-.463],[-.188,-.13],[.312,.204],[-.313,-.352],[.187,-.019],[-.063,.315],[.437,-.241],[-.469,.093]]
export async function reconstruction(renderer,scene,camera){
 const backend=renderer.backend,device=backend.device
 const format=navigator.gpu.getPreferredCanvasFormat()
 async function pipeline(code,label,format){
  const module=device.createShaderModule({code,label})
  return device.createRenderPipelineAsync({layout:'auto',label,
   vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format}]}})
 }
 const [mix,display]=await Promise.all([pipeline(resolve,'Temporal reconstruction','rgba16float'),pipeline(present,'Detail and presentation',format)])
 const params=new Float32Array(28)
 const buffer=device.createBuffer({size:params.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
 const sampler=device.createSampler({magFilter:'linear',minFilter:'linear'})
 const raw=new RenderTarget(1,1,{count:2,type:HalfFloatType,depthTexture:new DepthTexture(1,1)})
 raw.textures[0].name='output';raw.textures[1].name='velocity'
 const attachments=mrt({output,velocity})
 const previous=new Matrix4(),plain=new Matrix4(),current=new Matrix4(),inverse=new Matrix4()
 const history=[],groups=[]
 let w=0,h=0,index=0,valid=false
 function reset(){valid=false;index=0}
 function freeHistory(){for(const t of history)t.destroy();history.length=groups.length=0}
 function allocate(width,height,scale){
  const aw=Math.round(width*scale),ah=Math.round(height*scale)
  if(w!==width||h!==height){
   freeHistory();w=width;h=height
   for(let i=0;i<2;i++)history.push(device.createTexture({label:'Temporal history '+i,size:[w,h],format:'rgba16float',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}))
   reset()
  }
  if(raw.width!==aw||raw.height!==ah){raw.setSize(aw,ah);groups.length=0;reset()}
 }
 function bind(pipe,resources){
  return device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:resources.map((resource,binding)=>({binding,resource}))})
 }
 function setup(){
  const view=t=>backend.get(t).texture.createView()
  const common=[{buffer},sampler,view(raw.textures[0])]
  const depth=view(raw.depthTexture),motion=view(raw.textures[1])
  const views=history.map(t=>t.createView())
  for(let i=0;i<2;i++)groups.push({view:views[i],
   mix:bind(mix,[...common,views[1-i],depth,motion]),
   display:bind(display,[...common,views[i]])})
 }
 function run(encoder,pipe,view,group){
  const pass=encoder.beginRenderPass({colorAttachments:[{view,loadOp:'clear',storeOp:'store',clearValue:[0,0,0,1]}]})
  pass.setPipeline(pipe);pass.setBindGroup(0,group);pass.draw(3);pass.end()
 }
 function draw({scale=.75,sharp=.62,split=0,day=false,wet=false,cut=false}){
  allocate(renderer.domElement.width,renderer.domElement.height,scale)
  if(cut)reset()
  const [jx,jy]=valid?jitter[(index-1)%jitter.length]:[0,0]
  camera.coordinateSystem=WebGPUCoordinateSystem
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  plain.copy(camera.projectionMatrix)
  current.multiplyMatrices(plain,camera.matrixWorldInverse)
  inverse.copy(current).invert()
  if(!valid)previous.copy(current)
  inverse.premultiply(previous).toArray(params)
  params.set([w,h,jx,jy,camera.near,camera.far,+valid,sharp,split,day?.012:.052,+wet,index],16)
  device.queue.writeBuffer(buffer,0,params)
  previous.copy(current)
  const aspect=camera.aspect
  velocity.setProjectionMatrix(plain)
  try{
   camera.setViewOffset(raw.width,raw.height,jx,jy,raw.width,raw.height)
   renderer.setRenderTarget(raw);renderer.setMRT(attachments)
   renderer.render(scene,camera)
  }finally{
   renderer.setMRT(null);renderer.setRenderTarget(null)
   camera.aspect=aspect;camera.clearViewOffset();velocity.setProjectionMatrix(null)
  }
  if(!groups.length)setup()
  const g=groups[index%2]
  const encoder=device.createCommandEncoder({label:'Resolve and present'})
  run(encoder,mix,g.view,g.mix)
  run(encoder,display,renderer.getContext().getCurrentTexture().createView(),g.display)
  device.queue.submit([encoder.finish()])
  valid=true;index++
  return raw.width+' × '+raw.height+' to '+w+' × '+h
 }
 return {draw,reset,dispose(){raw.dispose();buffer.destroy();freeHistory()}}
}
