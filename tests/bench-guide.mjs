// Run in the project root. The reference search and routing modules can be
// exported from fd231e5 to dist/base7.js and dist/base7.mjs for paired tests.
import {searchIndex} from '../dist/search.js';
import {planner} from '../dist/routing.mjs';
import {discovery} from '../dist/discover.js';
import net from '../dist/network.json' with {type:'json'};
import fs from 'node:fs';
const wasm={module_or_path:fs.readFileSync('dist/vendor/ruvector_wasm_bg.wasm')};
const index=await searchIndex(net.stations,wasm),route=planner(net);
const places=discovery(net.stations,null,index.placeIndex),times=new Map(route.reach('G18'));
const exact=net.stations.flatMap(s=>[s.en,s.ja,...s.codes]);
const terms=['sushi within 25 min','寿司25分以内','skytree','gardens','coffee','books','suhsi','anime','sakura'];
function bench(label,fn,items,n){
 for(let i=0;i<250;i++)fn(items[i%items.length]);
 const ms=[];
 for(let i=0;i<n;i++){
  const t=performance.now();fn(items[i%items.length]);ms.push(performance.now()-t)
 }
 ms.sort((a,b)=>a-b);
 console.log(label,{n,p50:ms[Math.floor(n*.5)],p95:ms[Math.floor(n*.95)]})
}
if(fs.existsSync('dist/base7.js')&&fs.existsSync('dist/base7.mjs')){
 const before=await (await import('../dist/base7.js')).searchIndex(net.stations,wasm);
 const old=(await import('../dist/base7.mjs')).planner(net);
 bench('old exact',before.find,exact,723*4);
 bench('old warm reach',q=>net.stations.map(s=>[s.id,old(q,s.id).minutes]).sort((a,b)=>a[1]-b[1]),['G18','G19','M08'],1000);
}
bench('new exact',index.find,exact,723*4);
bench('new warm reach',q=>route.reach(q),['G18','G19','M08'],1000);
bench('new place retrieval',q=>places.search(q,times),terms,1800);
