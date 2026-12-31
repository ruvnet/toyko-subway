import {network} from '../dist/connections.js'
import d from '../dist/transit.json' with {type:'json'}
import assert from 'node:assert/strict'
const g=network(d),m=new Set('JMB'),{nodes,lines}=d
assert.deepEqual(['M','J','B'].map(c=>lines.filter(l=>l[0]===c).length),[13,25,150])
assert(g.at.every(s=>s.size))
assert.equal(new Set(lines.find(l=>l[1]==='JY')[5][0]).size,30)
let pairs=0
for(const [l,[mode,code,en,ja,col,paths,shapes]] of lines.entries()){
 if(mode==='B')assert.equal(paths.length,shapes.length)
 for(const path of paths){
  for(let i=1;i<path.length;i++){
   assert(g.at[path[i]].has(l)&&g.at[path[i-1]].has(l))
   pairs++
  }
 }
}
const id=n=>g.search(n,new Set('J')).find(x=>x.i!=null).i
const example=g.plan(id('Shibuya'),id('Shinagawa'),m)
assert.equal(lines[example[0].l][1],'JY')
const t=g.search('都０１',m).find(x=>x.l!=null).l
assert.equal(lines[t][1],'T01')
const bus=lines[t][5][0]
assert(g.plan(bus[0],bus[3],new Set('B')).some(r=>r.l!=null))
assert.equal(g.plan(id('Shibuya'),id('Tokyo'),new Set('B')),null)
const test=network({nodes:[['a','a',139,35],['b','b',139.02,35]],lines:[['B','b','bus','bus','',[[0,1]]]],codes:{},walk:[]})
assert.equal(test.plan(1,0,m),null)
assert(test.plan(0,1,m))
for(const [a,b] of [[d.codes.G18,id('Maihama')],[bus[5],id('Shinagawa')],[id('Tokyo'),d.codes.G18],[id('Shinjuku'),bus[7]],[id('Shibuya'),d.codes.G19]]){
 let p=g.plan(a,b,m);assert(p);assert.equal(p[0].path[0],a);assert.equal(p.at(-1).path.at(-1),b)
 console.log(nodes[a][0],nodes[b][0],p.map(r=>lines[r.l]?.[1]||'walk').join(' '))
 for(const r of p)if(r.k!=null){const path=g.patterns[r.k].path;assert.deepEqual(path.slice(r.i-1,r.i-1+r.path.length),r.path)}
}
console.log('Checks passed',pairs,'adjacencies')
