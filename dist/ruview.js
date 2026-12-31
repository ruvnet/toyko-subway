// Port of ruvnet/RuView v2/crates/wifi-densepose-signal/src/hampel.rs
// MIT, copyright 2024 rUv. See vendor/LICENSE-RuView.txt. Input is acceleration magnitude.
function median(x){x.sort();let n=x.length>>1;return x.length%2?x[n]:(x[n-1]+x[n])/2}
export function hampel(input){
 const out=input.slice();
 for(let i=0;i<input.length;i++){
  const w=input.slice(Math.max(0,i-3),i+4),m=median(w);
  const sigma=1.4826*median(w.map(v=>Math.abs(v-m)));
  if(Math.abs(input[i]-m)>(sigma>1e-15?3*sigma:1e-15))out[i]=m
 }
 return out
}
export function motionSamples(send){
 const buf=new Float32Array(14);let n=0,last=-Infinity,base=0,gravity;
 return (e,ms)=>{
  if(ms-last<88)return;
  const a=e.acceleration,raw=!Number.isFinite(a?.x),v=raw?e.accelerationIncludingGravity:a;
  if(!v||![v.x,v.y,v.z].every(Number.isFinite))return;
  if(ms-last>1500){n=0;base=ms;gravity=null}
  last=ms;
  let {x,y,z}=v;
  if(raw){
   gravity??={x,y,z};gravity.x+=.18*(x-gravity.x);gravity.y+=.18*(y-gravity.y);gravity.z+=.18*(z-gravity.z);
   x-=gravity.x;y-=gravity.y;z-=gravity.z
  }
  buf[n++]=Math.min(8,Math.hypot(x,y,z));
  if(ms-base>=990||n===buf.length){if(n>=5)send(buf.slice(0,n));n=0;base=ms}
 }
}
