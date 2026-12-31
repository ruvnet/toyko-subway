// Route positions are offsets, never station names. A loop can visit a stop twice.
export function snapshot(legs){
 const path=[legs[0].path[0]],sections=[]
 for(const leg of legs){
  const start=path.length-1
  if(leg.path[0]!==path[start]||leg.path.length<2)throw Error('Disconnected trip')
  path.push(...leg.path.slice(1))
  sections.push({start,end:path.length-1,l:leg.l??null,express:!!leg.express})
 }
 return {path,sections,at:0,changes:sections.slice(1).map(z=>path[z.start]),boarding:false}
}
export function restore(value,nodes,g){
 const r=value
 if(!Array.isArray(r?.path)||r.path.length<2||r.path.length>4096||
    !r.path.every(i=>Number.isInteger(i)&&nodes[i])||!Number.isInteger(r.at)||r.at<0||r.at>=r.path.length-1||
    !Array.isArray(r.changes)||!r.changes.every(i=>Number.isInteger(i)&&r.path.includes(i)))return null
 if(!r.sections){
  // Existing rides lack line IDs. Only infer a line if it is unique.
  let start=0
  r.sections=[]
  for(let end=1;end<r.path.length;end++)if(r.changes.includes(r.path[end])||end===r.path.length-1){
   const candidates=[...g.at[r.path[start]]].filter(l=>r.path.slice(start,end+1).every(i=>g.at[i].has(l)))
   r.sections.push({start,end,l:candidates.length===1?candidates[0]:null,unknown:candidates.length!==1})
   start=end
  }
 }
 if(!Array.isArray(r.sections)||!r.sections.length||r.sections.at(-1)?.end!==r.path.length-1)return null
 for(let j=0;j<r.sections.length;j++){
  const z=r.sections[j]
  if(!z||!Number.isInteger(z.end)||z.start!==(j?r.sections[j-1].end:0)||z.end<=z.start||z.end>=r.path.length)return null
  if(z.l!==null&&(!Number.isInteger(z.l)||!r.path.slice(z.start,z.end+1).every(i=>g.at[i].has(z.l))))return null
 }
 r.boarding=!!r.boarding&&r.at>0&&r.sections.some(z=>z.start===r.at)
 return r
}
export const current=r=>r.sections.find(z=>z.end>r.at)
export function remainder(r){
 return r.sections.filter(z=>z.end>r.at).map(z=>({l:z.l,path:r.path.slice(Math.max(z.start,r.at),z.end+1),express:z.express}))
}
export function suggest(r,pts,pos,acc,stamp,previous,speed){
 if(!pos||!(acc>0&&acc<=35)||speed>4||r.boarding)return null
 let first=Infinity,second=Infinity,index=-1
 for(let j=r.at;j<r.path.length;j++){
  const [x,y]=pts[r.path[j]],d=Math.hypot(x-pos[0],y-pos[1])
  if(d<first){second=first;first=d;index=j}else second=Math.min(second,d)
 }
 if(index<=r.at+1||first>80||second-first<=2*acc)return null
 const since=previous?.index===index&&stamp>=previous.since&&stamp-previous.since<=24000?previous.since:stamp
 return {index,since,ready:stamp-since>=4500}
}
export function routeString({a,b,fast,timed,nozomi,m}){
 return [a,b,+fast,+timed,+nozomi,[...m].sort().join('')].join('.')
}
export function parseRoute(text,nodes){
 const z=/^(\d{1,5})\.(\d{1,5})\.([01])\.([01])\.([01])\.([JWMBPELCXRD]{1,11})$/.exec(text)
 if(!z||!nodes[+z[1]]||!nodes[+z[2]]||+z[1]===+z[2])return null
 return {a:+z[1],b:+z[2],fast:z[3]==='1',timed:z[4]==='1',nozomi:z[5]==='1',m:z[6]}
}
