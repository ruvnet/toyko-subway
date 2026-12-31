import assert from 'node:assert/strict'
import data from '../dist/transit.json' with {type:'json'}
import feed from '../data/service.json' with {type:'json'}
import native from '../ios/App/stops.json' with {type:'json'}
import {network,stoppingPattern} from '../dist/connections.js'
import {service,jst,hm,haruka,observed} from '../dist/service.js'
import {matchRide} from '../dist/railRide.js'
const g=network(data),m=new Set('JMBWCXRPDEL'),table=service(data,feed)
const {nodes,lines}=data,day=jst(Date.parse('2026-12-14T08:00:00+09:00'))
assert.equal(day.minute,480);assert.equal(day.dow,0);assert.equal(day.date,'20261214')
assert(jst(Date.parse('2026-12-31T15:00:00Z')).holiday)
assert.equal(native.length,nodes.length)
assert.equal(new Set(native.map(n=>n.id)).size,nodes.length)
for(let [i,n] of nodes.entries())assert.equal(native[i].id,i<216?data.native[i]:'T'+i)
const seen=new Set([216])
let n=0
while(n!==seen.size){n=seen.size;for(const i of seen)for(const [j] of g.near[i])seen.add(j);for(const {path} of g.patterns)if(path.some(i=>seen.has(i)))for(const i of path)seen.add(i)}
assert.equal(seen.size,nodes.length)
for(const l of lines)assert.match(l[4],/^#[A-Fa-f0-9]{6}$/)
const H=[4202,4187,4152,4162,4401]
for(const a of H)for(const b of H)if(a!==b)for(const dow of [0,6]){
 const runs=haruka(a,b,{...day,minute:0,dow})
 assert.equal(runs.length,30)
 for(const [i,r] of runs.entries()){
  assert(r.dep<r.arr&&r.arr<1440)
  if(i)assert(r.dep>runs[i-1].dep&&r.arr>runs[i-1].arr)
 }
}
assert.equal(hm(haruka(4202,4401,{...day,minute:0})[0].arr),'07:10')
assert.equal(hm(haruka(4401,4202,{...day,minute:0})[0].arr),'08:11')
assert(!haruka(4401,4202,{...day,minute:1439}).length)
assert(!haruka(4401,4202,{...day,date:'20271231'}).length)
assert.equal(feed.bus.reduce((a,r)=>a+r[2].length,0),63329)
assert.equal(Object.keys(feed.rail).length,99)
let checked=0
for(const [l,v,trips] of feed.bus){
 const p=lines[l][5][v],b=p.length-1
 for(const [,t,j] of trips)assert.equal(feed.offsets[j].length,p.length)
 const r=table.bus(l,v,0,b,day)
 const arrivals=trips.filter(([cal,t])=>t>=day.minute&&table.runs(cal,day)).map(([,t,j])=>t+feed.offsets[j][b])
 assert.equal(r?.arr,arrivals.length?Math.min(...arrivals):undefined)
 if(r){checked++;assert(table.board(p[0],day).length);assert.equal(table.bus(l,v,b-1,b,day,r).arr,r.arr)}
}
assert(checked>200)
const when=Date.parse('2026-12-14T08:00:00Z')
const report={'dc:date':new Date(when).toISOString(),'dct:valid':new Date(when+30000).toISOString(),'odpt:railway':'odpt.Railway:Toei.Mita','odpt:trainInformationText':{ja:'運転見合わせ'}}
assert.equal(observed('TrainInformation',[report],feed,data,when)[0].halt,true)
assert.equal(observed('TrainInformation',[report],feed,data,when+30000).length,0)
const P=[[0,0],[500,0],[1100,0]],ride=(x,acc,time,last,still)=>matchRide([0,1,2],0,P,x,acc,time,last,still)
const near=ride([500,0],8,10);assert(!near.confirmed)
assert(ride([510,5],9,5050,near).confirmed)
assert(!ride([510,5],9,5050,near,false).confirmed)
assert(!ride([510,5],9,30000,near).confirmed)
assert.equal(ride(null,7,10).status,'poor')
assert.equal(ride([510,0],90,30).status,'poor')
assert.equal(ride([510,2300],10,30).status,'away')
for(const [term,expected] of [['USJ',4403],['KIX',4401],['HND',5512],['NRT',5374],['Dotonbori',5863]])assert.equal(g.search(term,m)[0].i,expected)
const hotel=stoppingPattern(g.plan(data.codes.G18,4403,m),lines)
assert.deepEqual(hotel.find(r=>r.express).path,[216,240,412,5298,4202,4187])
assert.equal(hotel.at(-1).path.at(-1),4403)
assert.equal(stoppingPattern(g.plan(216,4187,m),lines,false)[0].path.length,17)
const elapsed=[]
for(const [a,b,part] of [[216,4403,'Yumesaki'],[232,4403,'Tokaido Shinkansen'],[4152,4401,'HARUKA'],[4202,6954,'Kyoto City Bus'],[4152,6957,'Osaka City Bus'],[216,5374,'Narita Express'],[4152,5863,'Midosuji'],[4410,5351,'Relay Kamome']]){
 for(const [i,j] of [[a,b],[b,a]]){
  const t=performance.now(),legs=g.plan(i,j,m,true,{table,day})
  elapsed.push(performance.now()-t);assert(legs?.some(z=>lines[z.l]?.[2].includes(part)),i+' to '+j+' expected '+part)
  assert.equal(legs[0].path[0],i);assert.equal(legs.at(-1).path.at(-1),j)
  if(part==='HARUKA')assert(legs[0].run.arr>legs[0].run.dep)
  if(part==='Narita Express')assert.equal(table.price(legs[0],g),3140)
 }
}
const denied=lines.findIndex(l=>l[2]==='HARUKA')
assert(!g.plan(4152,4401,m,true,{table,day,blocked:new Set([denied])}).some(l=>l.l===denied))
const D=lines.find(l=>l[0]==='D')[5][0]
assert.equal(g.plan(D[1],D[0],new Set('D'))[0].path.length,4)
console.log({nodes:nodes.length,lines:lines.length,patterns:feed.bus.length,active:checked,journeys:elapsed.length,ms:elapsed.map(Math.round)})
