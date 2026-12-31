// Coordinates are metres east and south of the local origin.
export const portrait={x:14,y:9,z:14,d:160,yaw:.52,tilt:.68}
export const landscape={x:7,y:2,z:6,d:122,yaw:.35,tilt:.66}
export const route=[[47.4,30.6],[35.8,28.9],[21.4,24.3],[14.1,13.7],[6.5,2],[-3.4,-13.1],[-8.9,-18],[-10,-24.5]]
export const stripes=[[14.1,13.7,-3.4,-13.1,7],[4.7,-19.1,19.4,-16.1,6],[-23.3,-11.4,-26.7,5.9,7],[23,12.5,25.3,-3.8,6],[-18.4,15.1,9.6,20.9,7]]
export const places=[
 ['Shibuya Crossing','Hachikō Exit to QFRONT',6.5,2,0],
 ['Hachikō Exit','Station plaza',47.4,30.6,0],
 ['Hachikō statue','Meeting point',11.6,48.9,0],
 ['QFRONT','North side of the crossing',-12,-41,46],
 ['MAGNET','Northeast corner',39,-40,34],
 ['Shibuya 109','Dōgenzaka',-148,-12,34],
 ['Shibuya Sky','Scramble Square',147.6,117.4,230],
 ['Shibuya Parco','Udagawachō',-159,-279,100],
 ['Shibuya Stream','South of the station',226,253,180],
 ['Hikarie','East of the station',276,50,183]
].map(([name,note,x,z,h])=>({name,note,x,z,h}))
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export function trace(ctx,p){
 ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1])
}
export function roads(c,city,day){
 c.fillStyle=day?'#b8bcc0':'#344664';c.fillRect(-510,-510,1020,1020)
 c.lineCap='round';c.lineJoin='round'
 for(let pass=0;pass<2;pass++)for(const [type,p] of city.r){
  const size={major:15,road:9,street:5,path:1.3,rail:3.2,water:9}[type]
  if(!pass&&size<4)continue
  c.lineWidth=size+(pass?0:2)
  c.strokeStyle=type==='water'?'#3287ac':type==='rail'?(day?'#49586a':'#161a37'):type==='path'||!pass?(day?'#dee0d9':'#536583'):(day?'#778493':'#1a2946')
  trace(c,p);c.stroke()
 }
 c.lineCap='butt'
 for(const [type,p] of city.r){
  if(!['major','road','rail'].includes(type))continue
  c.strokeStyle=type==='rail'?'#80869e':'#f3c281'
  c.lineWidth=.24;trace(c,p);c.stroke()
  if(type==='major'){
   c.save();c.setLineDash([3,4]);c.strokeStyle='#dbebfc';c.translate(0,-3.6);c.stroke();c.translate(0,7.2);c.stroke();c.restore()
  }
 }
 c.fillStyle=day?'#798593':'#1d2c47'
 trace(c,[-29,-11,5,-18,24,-12,27,14,9,23,-23,14]);c.fill()
 if(!day){
  for(const [x,z,r,tint] of [[-11,-23,29,'#33bdfc77'],[-35,-19,24,'#ff369e66'],[33,-9,25,'#ffa66266'],[-37,13,26,'#fa785055'],[22,33,18,'#aa85ff55']]){
   const gradient=c.createRadialGradient(x,z,0,x,z,r);gradient.addColorStop(0,tint);gradient.addColorStop(1,'#00000000')
   c.fillStyle=gradient;c.fillRect(x-r,z-r,r*2,r*2)
  }
 }
 for(const [x,z,a,b,w] of stripes){
  const len=Math.hypot(a-x,b-z)
  c.save();c.translate(x,z);c.rotate(Math.atan2(b-z,a-x));c.fillStyle=day?'#fffdf5':'#bccde0'
  for(let i=.25;i<len-.2;i+=1.25)c.fillRect(i,-w/2,.65,w)
  c.restore()
 }
}
export function path(c){
 c.lineJoin=c.lineCap='round';trace(c,route.flat())
 for(const [width,color] of [[3,'#00ffed44'],[1.7,'#008684'],[.96,'#53ffe8'],[.27,'#eeffff']]){
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 for(const [x,z] of [route[0],route.at(-1)]){
  c.beginPath();c.arc(x,z,1.45,0,Math.PI*2);c.fillStyle='#22bcb3';c.fill();c.strokeStyle='white';c.lineWidth=.55;c.stroke()
 }
}
export function rng(){let seed=2402;return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}

// The extra lift clears the 99.7 m tower on the western approach.
export function flight(start,t){
 const a=Math.sin(t*Math.PI)**2
 return {yaw:start.yaw+2*Math.PI*t,d:start.d+166*a,tilt:start.tilt+(.48+Math.max(0,.7-start.tilt))*Math.pow(a,.52)+.27*Math.exp(-(((t-.84)/.093)**2))}
}
