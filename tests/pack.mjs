import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {guides} from '../dist/guides.js';
import {crc32c,unpack} from '../dist/rvf.js';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest();
const read=p=>fs.readFileSync('dist/'+p);
function encode(entries){
let meta=Buffer.alloc(40);meta.write('RVFMETA');meta.writeUInt16LE(1,8);meta.writeUInt16LE(1,10);meta.writeBigUInt64LE(1n,12);meta.fill(255,20,28);meta.writeUInt32LE(entries.length,32);
for(const [k,b] of entries){
 const h=Buffer.alloc(7+k.length);h.writeUInt16LE(k.length);h.write(k,2);h[2+k.length]=2;h.writeUInt32LE(b.length,3+k.length);meta=Buffer.concat([meta,h,b])
}
const payload=Buffer.concat([meta,Buffer.from('RVFDONE\0'),sha(meta)]),rvf=Buffer.alloc(64+64*Math.ceil(payload.length/64));
rvf.writeUInt32LE(0x52564653);rvf[4]=1;rvf[5]=7;rvf.writeBigUInt64LE(1n,8);rvf.writeBigUInt64LE(BigInt(payload.length),16);rvf.writeUInt32LE(crc32c(payload),40);payload.copy(rvf,64);
return rvf
}
const feed=fs.readFileSync('data/service.json')
const service=encode([['service',feed]])
assert.equal((await unpack(service,['service'])).service.bus.length,755)
fs.writeFileSync('dist/service.rvf',service)
const rvf=encode([['geography',read('stations.geo.json')],['guide',Buffer.from(JSON.stringify(guides))],['network',read('network.json')]])
assert.equal(crc32c(Buffer.from('123456789')),0xe3069283);
assert.deepEqual((await unpack(rvf)).guide,guides);
fs.writeFileSync('dist/tokyo.rvf',rvf);rvf[115]^=1;await assert.rejects(()=>unpack(rvf));
const files={};let size=0;
for(const p of fs.readdirSync('dist',{recursive:true}).sort()){
 if(fs.statSync('dist/'+p).isDirectory()||['sw.js','pack.json','mobile.html','phonecheck.html','companion.zip'].includes(p))continue;
 const b=read(p);size+=b.length;files[p]=sha(b).toString('hex')
}
const version=sha(JSON.stringify(files)).toString('hex').slice(0,16);
fs.writeFileSync('dist/pack.json',JSON.stringify({files,size,version}));console.log(version,size,Object.keys(files).length)
