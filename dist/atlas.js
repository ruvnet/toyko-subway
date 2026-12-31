import {graphFromEdges} from './vendor/sublinear/graph.js';
import {forwardPush} from './vendor/sublinear/push.js';

// Local diffusion ranks candidate visits. It never determines connectivity or time.
export function affinity(net,places,opts){
 const ids=new Map(net.stations.flatMap(s=>s.codes.map(k=>[k,s.id])));
 const edges=net.edges.filter(e=>!opts.avoid.includes(e.line)).map(e=>[ids.get(e.a),ids.get(e.b),1]);
 if(!opts.noWalk)for(const [a,b] of net.walk)edges.push([ids.get(a),ids.get(b),.35]);
 for(const p of places){
  edges.push(['p'+p.id,ids.get(p.code),1.2]);
  for(const c of p.c)edges.push(['p'+p.id,'c'+c,.4])
 }
 const graph=graphFromEdges(edges,{undirected:true});
 const seeds=new Map();
 function add(k,w){if(graph.indexOf(k)>=0)seeds.set(k,(seeds.get(k)||0)+w)}
 add(opts.origin,1);add(opts.end,1);add('c'+opts.interest,1.5);
 for(const id of opts.likes)add('p'+id,2);
 if(!seeds.size)add('cfood',1);
 const r=forwardPush(graph,seeds,{epsilon:1e-6,damping:.73});
 const score=id=>r.scores.get(graph.indexOf('p'+id))||0;
 const high=Math.max(.00001,...places.map(p=>score(p.id)));
 return {weight:id=>Math.sqrt(score(id)/high),pushes:r.pushes,residual:r.residualMass,converged:r.converged}
}
// Bounded trip search. Stops are distinct, budgets include the final leg.
export function outings(net,places,route,{origin,end,minutes,interest='all',likes=[],maxTransfers=8,avoid=[],noWalk=false}){
 const ids=new Map(net.stations.flatMap(s=>s.codes.map(k=>[k,s.id])));
 const rank=affinity(net,places,{origin,end,likes,interest,noWalk,avoid});
 const pool=places.filter(p=>p.id!=='Y22'&&(interest==='all'||(interest==='saved'?likes.includes(p.id):p.c.includes(interest))));
 const cache=new Map(),best=[];let tested=0;
 function leg(a,b){
  const key=a+':'+b;
  if(!cache.has(key)){
   const r=route(a,b,maxTransfers===0?'transfers':'balanced');
   cache.set(key,!r||r.legs.some(l=>avoid.includes(l.line)||noWalk&&l.kind==='walk')?null:
    {a,b,t:r.minutes,x:r.transfers,lines:r.legs.map(l=>l.line||'walk')})
  }
  return cache.get(key)
 }
 function search(at,path,used,changes,picks){
  if(picks.length){
   const last=leg(at,end);
   if(last&&changes+last.x<=maxTransfers&&used+last.t<=minutes){
    tested++;
    const total=used+last.t,transfers=changes+last.x;
    const score=picks.reduce((v,p)=>v+16*rank.weight(p.id),0)+100*picks.length+12*picks.filter(p=>likes.includes(p.id)).length+4*new Set(picks.flatMap(p=>p.c)).size-2*transfers-(path.reduce((n,l)=>n+l.t,0)+last.t)*.25;
    if(best.length<3||score>best.at(-1).score){
     const key=picks.map(p=>p.id).sort().join(','),prev=best.findIndex(b=>b.key===key);
     if(prev<0||score>best[prev].score){
      if(prev>=0)best.splice(prev,1);
      best.push({total,transfers,score,key,legs:[...path,last],ids:picks.map(p=>p.id)});
      best.sort((a,b)=>b.score-a.score||a.total-b.total);best.length=Math.min(3,best.length)
     }
    }
   }
  }
  if(picks.length===3)return;
  for(const p of pool){
   if(picks.includes(p)||used+p.m+10>minutes)continue;
   const b=ids.get(p.code),l=leg(at,b);
   if(!l||changes+l.x>maxTransfers||used+p.m+10+l.t>minutes)continue;
   search(b,[...path,l],used+p.m+10+l.t,changes+l.x,[...picks,p])
  }
 }
 search(origin,[],0,0,[]);
 return {best,tested,pushes:rank.pushes,residual:rank.residual,converged:rank.converged}
}
export function geographic(net,geo){
 const points=net.stations.map(s=>{
  const coords=geo[s.id].flat(),avg=i=>coords.reduce((n,c)=>n+c[i],0)/coords.length;
  return {...s,lat:avg(0),lon:avg(1)}
 });
 return points
}
export function alternatives(net,planner,settings){
 const {avoid=[],noWalk=false}=settings;
 return planner({...net,edges:net.edges.filter(e=>!avoid.includes(e.line)),walk:noWalk?[]:net.walk})
}
