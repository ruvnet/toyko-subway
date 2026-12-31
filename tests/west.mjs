import {network} from '../dist/connections.js'
import data from '../dist/transit.json' with {type:'json'}
import assert from 'node:assert/strict'
const {nodes,lines}=data,g=network(data),m=new Set('JMBWCX')
const byName=n=>nodes.findIndex((x,i)=>x[1]===n&&i>=216)
const west=lines.filter(l=>l[0]==='W')
assert.equal(west.length,54)
assert.equal(new Set(west.map(l=>l[3].split(' · ')[0])).size,50)
assert(!west.some(l=>l[3]==='美祢線'))
assert.equal(new Set(west.find(l=>l[3]==='大阪環状線')[5][0]).size,19)
assert.equal(g.search('KIX',m)[0].i,byName('関西空港'))
assert.equal(g.search('USJ',m)[0].i,byName('ユニバーサルシティ'))
const seen=new Set([byName('東京')])
let count
do{
 count=seen.size
 for(const [mode,,,,,paths] of lines)if('JWCX'.includes(mode))for(const p of paths)if(p.some(i=>seen.has(i)))for(const x of p)seen.add(x)
}while(count!==seen.size)
for(let i=4152;i<5320;i++)assert(seen.has(i),nodes[i][0])
for(const [a,b,required] of [['東京','大阪','東海道新幹線'],['大阪','京都','東海道線'],['東京','広島','山陽新幹線'],['新大阪','博多','山陽新幹線'],['大阪','関西空港','関西空港線'],['大阪','奈良','関西線'],['京都','稲荷','奈良線'],['大阪','ユニバーサルシティ','桜島線'],['東京','金沢','北陸新幹線'],['広島','宮島口','山陽線']]){
 for(const [from,to] of [[a,b],[b,a]]){
  const legs=g.plan(byName(from),byName(to),m)
  const train=legs.filter(t=>t.l!=null).map(t=>lines[t.l][3])
  console.log(from,to,train.join(' / '))
  assert(train.includes(required));assert.equal(legs[0].path[0],byName(from));assert.equal(legs.at(-1).path.at(-1),byName(to))
 }
}
assert.equal(g.plan(byName('東京'),byName('大阪'),m,false),null)
console.log('All original JR West stops reachable by rail. 20 bidirectional journey checks passed.')
