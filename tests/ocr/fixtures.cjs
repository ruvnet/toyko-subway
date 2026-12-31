const vm=require('vm'),fs=require('fs');
const world={ console, Date, WebAssembly:process.argv[2]?{...WebAssembly,validate:()=>false,instantiate:WebAssembly.instantiate.bind(WebAssembly),Memory:WebAssembly.Memory,Module:WebAssembly.Module,Instance:WebAssembly.Instance,Table:WebAssembly.Table}:WebAssembly, fetch:async path=>new Response(fs.readFileSync('../../dist/ocr/'+path)),Response, URL,TextEncoder,TextDecoder,performance,setTimeout,clearTimeout,WorkerGlobalScope:class{},location:{href:'https://local.test/ocr/reader.js'}};
world.self=world;world.importScripts=(...paths)=>paths.forEach(p=>vm.runInContext(fs.readFileSync('../../dist/ocr/'+p,'utf8'),world,{filename:p}));vm.createContext(world);
world.importScripts('reader.js');
(async()=>{
let n=0,ok=0;
for(const file of fs.readdirSync('.').filter(n=>n.endsWith('.pgm'))){
const data=fs.readFileSync(file);
const [head,w,h]=/^P5\n(\d+) (\d+)\n255\n/.exec(data.subarray(0,30).toString());
const gray=data.slice(head.length);
const pixels=Uint8ClampedArray.from({length:gray.length*4},(_,i)=>i%4===3?255:gray[i>>2]);
world.postMessage=r=>{n++;if(r.text===file.split('_')[0])ok++;else console.log(file,r)};
await world.onmessage({data:{width:+w,height:+h,pixels,id:n}});
}
console.log(ok,n); if(n!==45||ok<44)process.exitCode=1;
})();
