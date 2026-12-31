import {outings,alternatives} from './atlas.js';
import {guides} from './guides.js';
let restricted,key;
function constrained(options){
 if(!options||(!options.noWalk&&!options.avoid?.length))return route;
 const next=JSON.stringify([options.noWalk,options.avoid]);
 if(key!==next){restricted=alternatives(net,planner,options);key=next}
 return restricted
}
import {discovery} from './discover.js';
import {searchIndex} from './search.js';
import {planner,graphNetwork} from './routing.mjs';
import initLite,{RvLite} from './vendor/rvlite.js';
let query,route,graph,net;
let session,poi;
async function start(n){
  let stats={};
  net=n;
  const [search,linked]=await Promise.all([searchIndex(n.stations),initLite().then(()=>{
    graph=RvLite.default();const result=graphNetwork(n,graph);stats.triples=graph.triple_count();return result;
  }).catch(e=>{console.warn(e);return n})]);
  net=linked;route=planner(linked);
  query=search.find;
  try{poi=discovery(n.stations,graph,search.placeIndex)}catch{poi=discovery(n.stations,graph)}
  stats.terms=poi.count;stats.joined=poi.joined;
  if(poi.joined)stats.triples=graph.triple_count();
  return {...stats,...search.state};
}
self.onmessage=async({data:{id,op,args}})=>{
  try{
    if(op==='init')session=start(args[0]);
    const stats=await session;
    const result=op==='outings'?outings(net,guides,constrained(args[0]),args[0]):op==='rehearsal'?await (await import('./probe.js')).rehearsal(args[0]):op==='probe'?await (await import('./probe.js')).probe():op==='init'?stats:op==='search'?query(...args):op==='route'?constrained(args[3])(...args):op==='discover'?poi.search(args[1],new Map(route.reach(args[0]))):route.reach(args[0]);
    postMessage({id,result});
  }catch(e){postMessage({id,error:String(e)})}
}
