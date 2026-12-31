// RVF v1, single META segment, canonical Bytes file metadata.
// Implements the segment.rs and metadata.rs wire layouts in ruvnet/RuVector.
export function crc32c(bytes){
 let c=0xffffffff;for(const v of bytes){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0x82f63b78:0)}return (~c)>>>0
}
export async function unpack(bytes,keys=['geography','guide','network']){
 const u=new Uint8Array(bytes),v=new DataView(u.buffer),n=Number(v.getBigUint64(16,true)),d=new TextDecoder();
 const check=x=>{if(!x)throw Error('Invalid Tokyo RVF snapshot')};
 check(v.getUint32(0,true)===0x52564653&&u[4]===1&&u[5]===7&&n<=u.length-64&&n>80);
 const end=64+n-40;
 check(crc32c(u.subarray(64,64+n))===v.getUint32(40,true)&&d.decode(u.slice(64,72))==='RVFMETA\0'&&d.decode(u.slice(end,end+8))==='RVFDONE\0');
 const sha=new Uint8Array(await crypto.subtle.digest('SHA-256',u.slice(64,end)));
 check(sha.every((b,i)=>b===u[end+8+i]));
 let pos=104;const out={};
 for(const key of keys){
  const len=v.getUint16(pos,true);pos+=2;check(d.decode(u.slice(pos,pos+len))===key);pos+=len;
  check(u[pos++]===2);const count=v.getUint32(pos,true);pos+=4;check(pos+count<=end);
  out[key]=JSON.parse(d.decode(u.slice(pos,pos+count)));pos+=count
 }
 check(pos===end&&(keys.length===1||out.network.stations.length===216&&out.guide.length===35));
 return out
}
