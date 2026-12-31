export const norm=x=>x.normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f\s.・()\-]/g,'').toLowerCase()
export const point=([,,lon,lat])=>[(lon-139.75)*90400,(35.68-lat)*111000]
export function network({nodes,lines,walk,codes}){
 const pts=nodes.map(point),at=nodes.map(()=>new Set()),links=nodes.map(()=>[]),near=nodes.map(()=>[]),grid=new Map(),key=(x,y)=>x*10000+y
 const patterns=[]
 lines.forEach(([mode,,,,,paths],l)=>paths.forEach((path,v)=>{
  const k=patterns.push({l,v,path})-1
  path.forEach((a,i)=>{
   at[a].add(l)
   if(!i)return
   const b=path[i-1]
   // A directional bus pattern is a sequence. A repeated stop cannot skip a loop.
   if(mode==='B'||mode==='D') links[b].push({a,k,l,i})
   else {links[b].push({a,l});links[a].push({a:b,l})}
  })
 }))
 const bus=i=>'BL'.includes(lines[at[i].values().next().value]?.[0])
 function join(i,j,d){near[i].push([j,d]);near[j].push([i,d])}
 pts.forEach(([x,y],i)=>{
  const gx=Math.floor(x/650),gy=Math.floor(y/650)
  for(let a=gx-1;a<=gx+1;a++)for(let b=gy-1;b<=gy+1;b++)
   for(const j of grid.get(key(a,b))||[]){
    const d=Math.round(Math.hypot(x-pts[j][0],y-pts[j][1]))
    if(d<=(bus(i)||bus(j)?(bus(i)&&bus(j)?150:275):nodes[i][1]===nodes[j][1]?640:220))join(i,j,d)
   }
  if(!grid.has(key(gx,gy)))grid.set(key(gx,gy),[])
  grid.get(key(gx,gy)).push(i)
 })
 for(const [i,j] of walk)if(!near[i].some(([a])=>a===j))join(i,j,Math.round(Math.hypot(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1])))
 const tags=nodes.map((n,i)=>[norm(n[0]),norm(n[1])])
 for(const [c,i] of Object.entries(codes))tags[i].push(norm(c))
 const names=lines.map(l=>l.slice(1,4).map(norm))
 for(const [ja,extra] of Object.entries({'関西空港':['KIX','Kansai International Airport'],'ユニバーサルシティ':['USJ','Universal Studios Japan'],'大阪':['Umeda'],'嵯峨嵐山':['Arashiyama'],'三ノ宮':['Kobe Sannomiya'],'大阪城公園':['Osaka Castle'],'稲荷':['Fushimi Inari']})){
  const i=nodes.findIndex(n=>n[1]===ja)
  if(i>=0)tags[i].push(...extra.map(norm))
 }
 for(const [i,keys] of Object.entries({18:['sensoji','浅草寺'],355:['Tokyo Disneyland','Tokyo DisneySea','東京ディズニーランド'],4403:['ユニバーサルスタジオジャパン'],5374:['NRT','Narita Airport','成田国際空港'],5373:['NRT T2','NRT T3'],5512:['HND','Haneda','羽田空港'],6039:['HND T3'],5863:['Dotonbori','道頓堀'],6954:['Kiyomizudera','清水寺'],6955:['Gion','祇園'],6957:['Kaiyukan','海遊館']}))tags[i]?.push(...keys.map(norm))
 const high=lines.map(l=>l[3].includes('新幹線'))
 const visible=(i,m)=>[...at[i]].some(l=>m.has(lines[l][0]))
 function search(str,m){
  const q=norm(str),out=[]
  function score(list){return Math.min(...list.map(x=>x===q?0:x.startsWith(q)?1:x.includes(q)?2:3))}
  names.forEach((n,l)=>{if(m.has(lines[l][0])&&score(n)<3)out.push({l,s:score(n)})})
  tags.forEach((n,i)=>{if(visible(i,m)&&score(n)<3)out.push({i,s:score(n)})})
  return out.sort((a,b)=>a.s-b.s)
 }
 function plan(start,end,m,allowFast=true,{blocked,day,table}={}){
  if(!visible(start,m)||!visible(end,m))return null
  if(day&&table&&[start,end].includes(4401)&&m.has('E')){
   const l=lines.findIndex(x=>x[2]==='HARUKA')
   const run=table.express(start,end,day)
   if(run&&l>=0&&!blocked?.has(l)){
    const p=lines[l][5][0],a=p.indexOf(start),b=p.indexOf(end)
    return [{l,path:a<b?p.slice(a,b+1):p.slice(b,a+1).reverse(),run}]
   }
  }
  const best=new Map(),heap=[]
  const boarded=new Map()
  function push(a,cost,prev,e){
   const key=a+':'+(!e?'':e.l==null?'w':e.k==null?'r'+e.l:e.k+'/'+e.i)
   if((best.get(key)??Infinity)<=cost)return
   best.set(key,cost)
   let i=heap.length;while(i&&heap[(i-1)>>1].cost>cost){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
   heap[i]={a,cost,key,prev,e}
  }
  push(start,0)
  while(heap.length){
   const p=heap[0],tail=heap.pop()
   if(heap.length){
    let i=0,j
    while((j=i*2+1)<heap.length){
     if(j+1<heap.length&&heap[j+1].cost<heap[j].cost)j++
     if(heap[j].cost>=tail.cost)break
     heap[i]=heap[j];i=j
    }
    heap[i]=tail
   }
   if(best.get(p.key)<p.cost)continue
   if(p.a===end){
    const legs=[]
    for(let r=p;r.prev;r=r.prev){
     const {l,k,i,d}=r.e,t=legs[0]
     if(l!=null&&t?.l===l&&t.k===k&&(k==null||i+1===t.i)){t.path.unshift(r.prev.a);t.i=i;if(r.e.run)t.run={...r.e.run,arr:t.run.arr}}
     else legs.unshift({l,k,i,d,run:r.e.run,path:[r.prev.a,r.a]})
    }
    return legs
   }
   const first=!boarded.has(p.a)
   if(first)boarded.set(p.a,true)
   for(const e of links[p.a]){
    if(blocked?.has(e.l)||!m.has(lines[e.l][0])||!allowFast&&high[e.l])continue
    const same=e.l===p.e?.l&&(e.k==null||e.k===p.e.k&&e.i===p.e.i+1)
    if(!first&&!same)continue
    // Weighted stop count, not timetable minutes. Penalize each boarding.
    const meters=Math.hypot(pts[p.a][0]-pts[e.a][0],pts[p.a][1]-pts[e.a][1])
    const [type,,name]=lines[e.l]
    if(name==='HARUKA'&&![start,end].includes(4401))continue
    let cost=p.cost+(same?0:high[e.l]?51:9)+(e.k==null?high[e.l]?1.8+meters/3600:type==='E'?1+meters/1650:type==='L'?2+meters/450:1.25+meters/1000:1.45+meters/520)
    let edge=e
    if(table&&day&&(type==='B'||name==='HARUKA')){
     const when={...day,minute:day.minute+Math.ceil(p.cost)},src=same?p.e.run:null
     const run=type==='B'?table.bus(e.l,patterns[e.k].v,e.i-1,e.i,when,src):table.express(p.a,e.a,when,src)
     if(!run)continue
     cost=run.arr-day.minute;edge={...e,run}
    }
    push(e.a,cost,p,edge)
   }
   if(p.e?.d==null)for(const [a,d] of near[p.a])if(visible(a,m))push(a,p.cost+2+d/55,p,{d})
  }
  return null
 }
 return {at,pts,near,search,visible,plan,patterns}
}

// Select a stopping pattern only when both ends are served. Geometry stays in the base network.
export function stoppingPattern(legs,lines,nozomi=true){
 const ids=new Set([216,240,412,5298,4202,4187])
 return legs?.map(t=>{
  if(!nozomi||lines[t.l]?.[2]!=='Tokaido Shinkansen'||!ids.has(t.path[0])||!ids.has(t.path.at(-1)))return t
  return {...t,express:true,path:t.path.filter(i=>ids.has(i))}
 })
}
