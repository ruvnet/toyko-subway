import {searchIndex} from './search.js'
import initLite,{RvLite} from './vendor/rvlite.js'
import {unpack} from './rvf.js'
import {service} from './service.js'
import {network} from './connections.js'
let db,lookup,trip,linked
const send=x=>self.postMessage(x)
async function directions(data){
 const raw=await fetch('./service.rvf').then(r=>r.arrayBuffer())
 const {service:feed}=await unpack(raw,['service'])
 const g=network(data),table=service(data,feed)
 return {g,table}
}
async function related(data){
 await initLite()
 const graph=RvLite.default()
 for(const [i,l] of data.lines.entries()){
  for(const n of new Set(l[5].flat()))graph.add_triple('<urn:s:'+n+'>','<urn:on:line>','<urn:l:'+i+'>')
 }
 const grouped=new Map()
 for(const row of graph.sparql('SELECT ?s ?p ?o WHERE { ?s ?p ?o }').bindings){
  const i=Number(row.s.value.split(':').at(-1)),l=Number(row.o.value.split(':').at(-1))
  if(!grouped.has(l))grouped.set(l,[])
  grouped.get(l).push(i)
 }
 graph.free()
 return grouped
}
self.onmessage=async({data:r})=>{
 try{
  db??=fetch('./transit.json').then(r=>r.json())
  const data=await db
  if(r.q){
   lookup??=searchIndex(data.nodes.map(([en,ja],i)=>({en,ja,id:String(i),codes:[]})))
   const search=await lookup
   send({q:r.q,ids:search.find(r.q).map(Number),state:search.state})
  }else if(r.near){
   linked??=related(data)
   const groups=await linked
   send({near:r.near,ids:[...new Set(r.lines.flatMap(l=>groups.get(l)||[]))].filter(i=>r.hubs.includes(i))})
  }else{
   trip??=directions(data)
   const {g,table}=await trip
   if(r.board!=null)send({board:r.board,rows:table.board(r.board,r.day)})
   else {
    const legs=g.plan(r.a,r.b,new Set(r.m),r.fast,{blocked:new Set(r.blocked),day:r.day,table:r.timed?table:null})
    if(legs)for(const t of legs)if(t.l!=null){t.price=table.price(t,g);if(t.run)delete t.run.trip}
    send({seq:r.seq,legs})
   }
  }
 }catch{trip=null;send({error:true,seq:r.seq,board:r.board,q:r.q,near:r.near})}
}
