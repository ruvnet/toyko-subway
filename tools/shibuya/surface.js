import {rng,trace} from './city.js'
// Fixed lighting is painted once when the theme changes. No per-frame readbacks.
export function surface(c,city,day,wet){
 const random=rng()
 c.save()
 c.lineJoin='round'
 for(const [h,p] of city.b){
  if(Math.abs(p[0])>144||Math.abs(p[1])>144)continue
  trace(c,p);c.closePath()
  for(const size of [9,5,2,1]){
   c.strokeStyle=day?'#1a254025':'#01031439';c.lineWidth=size*.7;c.stroke()
  }
 }
 if(!day){
  c.globalCompositeOperation='screen'
  const colors=['#fdb65c','#ff446d','#417fff','#e57adf','#ffefb2','#63c3fe']
  for(const [x,z,angle,spread,n] of [[-8,-28,.22,20,165],[34,-10,1.1,20,140],[-40,-17,-.65,24,180],[-40,15,-1.2,17,85],[37,10,2,18,85],[6,-37,-.52,21,50]]){
   c.save();c.translate(x,z);c.rotate(angle)
   for(let k=0;k<n;k++){
    const offset=(random()-.5)*spread,len=4+random()*(wet?39:27),color=colors[Math.floor(random()*colors.length)]
    const grad=c.createLinearGradient(0,0,0,len)
    grad.addColorStop(0,color+'89');grad.addColorStop(.37,color+'45');grad.addColorStop(1,color+'00')
    c.fillStyle=grad;c.globalAlpha=wet?.48:.29;c.fillRect(offset,0,.06+random()*.69,len)
    c.fillStyle=color
    for(let q=0;q<12;q++){
     const p=random()
     c.globalAlpha=(1-p)*random()*(wet?.7:.45)
     c.fillRect(offset+random()*1.3,len*p,.1+random()*.65,.05+random()*.14)
    }
   }
   c.restore()
  }
  for(const [x,z] of [[-32,-10],[-32,6],[-47,-16],[-47,6],[-63,-16],[-63,5],[-19,12],[-11,-20],[3,-25],[21,-21],[29,-6],[31,15],[46,15],[16,22],[26,32],[6,41],[20,57],[-8,44],[28,-52]]){
   const g=c.createRadialGradient(x,z,0,x,z,9);g.addColorStop(0,'#ffa042a9');g.addColorStop(.42,'#ff87394a');g.addColorStop(1,'#ff8f3100')
   c.fillStyle=g;c.fillRect(x-9,z-9,18,18)
  }
 }
 c.restore()
 c.save();c.resetTransform()
 const noise=document.createElement('canvas');noise.width=noise.height=256
 const f=noise.getContext('2d'),img=f.createImageData(256,256)
 for(let i=0;i<img.data.length;i+=4){
  const tone=random()*255
  img.data.set([tone,tone,tone,255],i)
 }
 f.putImageData(img,0,0)
 c.globalCompositeOperation='overlay';c.fillStyle=c.createPattern(noise,'repeat')
 for(const [s,alpha] of [[1,.3],[3,.19],[9,.13]]){
  c.setTransform(s,0,0,s*.7,0,0);c.globalAlpha=alpha;c.fillRect(0,0,2048,2048)
 }
 c.restore()
}
export function imageAsset(name){
 return new Promise((resolve,reject)=>{
  const image=new Image()
  image.onload=()=>resolve(image);image.onerror=reject;image.src='./'+name
 })
}
export function facade(h,x,z,a,b){
 const len=Math.hypot(a-x,b-z),dist=Math.hypot(x,z)
 if(h===45.9&&dist<60&&(x-a)/len>.72){
  const left=Math.max(0,Math.min(1,(x+16.7)/17.7)),right=Math.max(0,Math.min(1,(a+16.7)/17.7))
  return [.003+right*.494,.503,(left-right)*.494,.494,1.55]
 }
 const facing=((a-x)*z-(b-z)*x)/len
 if(h<3||dist>180||len<1.5)return null
 if(h>12&&dist<87&&facing>0&&len>5){
  if(h===34.2&&x-a>10)return [.503,.503,.494,.494,1.42]
  if(x<0&&z<0&&dist<57)return [.003,.003,.494,.494,1.33]
  return (x>0||z>0)?[.515,.504,.475,.49,1.19]:[.005,.005,.49,.49,1.05]
 }
 const width=Math.min(.49,.49*len/Math.max(15,h))
 const height=Math.min(.49,.49*h/22)
 return [.504+(.49-width)*Math.abs(Math.cos(z)),.004+(.49-height)*Math.abs(Math.sin(x)),width,height,.66]
}
