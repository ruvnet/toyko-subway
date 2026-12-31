// Local service day in Japan. HARUKA major stations, March 14 2026 timetable.
// https://www.westjr.co.jp/travel-information/en/train-usage-guide/howto/pdf/haruka_timetable.pdf
import {holidays} from './holidays.js'
const clock=s=>Math.floor(s/100)*60+s%100
const times=s=>s.split(' ').map(Number).map(clock)
const half=(a,n)=>Array.from({length:n},(_,i)=>clock(a)+i*30)
const forward=[
 times('545 621 644 713 748 822 845').concat(half(930,23)),
 times('616 647 715 745 816 847 913').concat(half(958,23)),
 times('622 653 720 751 825 852 919').concat(half(1003,20),times('2003 2033 2103')),
 times('637 707 737 810 840 904 932').concat(half(1017,14),times('1720 1750 1820 1850 1920 1950 2020 2050 2121')),
 times('710 741 819 851 913 936 1005 1054 1124 1150').concat(half(1220,10),times('1723 1756 1826 1859 1925 1959 2025 2059 2127 2159'))]
const backward=[
 times('631 727 756 841 912 942 1016').concat(half(1044,12),times('1643 1716 1746 1816 1846 1916 1946 2016 2046 2125 2216')),
 times('721 809 842 921 950 1020').concat(half(1050,16),times('1849 1919 1949 2020 2049 2119 2159 2250')),
 times('737 825 900 932 1001').concat(half(1031,22),times('2131 2210 2303')),
 times('742 832 906 937 1007').concat(half(1036,22),times('2136 2215 2308')),
 times('811 859 934').concat(half(1004,21),times('2032 2103 2132 2203 2242 2332'))]
function patch(rows,t){
 return rows.map((r,i)=>{const a=r.slice();for(const [idx,s] of t[i])a.splice(idx,times(s).length,...times(s));return a})
}
const weekendF=patch(forward,[[[4,'749 820']],[[4,'814 845']],[[2,'722 751 819 850']],[[0,'638 709 738 807 832 903'],[21,'1718 1748 1818 1848 1918 1948 2018 2048 2118']],[[0,'710 747 815 840 904 934 1004 1050 1121'],[20,'1720 1755 1824 1854 1924 1954 2024 2052 2123 2155']]])
const weekendB=patch(backward,[[[0,'640 741 808 843 916 941'],[19,'1644 1714 1744 1815 1845 1916 1945']],[[0,'720 818 849 920 951'],[22,'1848 1919 1950 2019 2050 2120 2159 2250']],[[0,'732 830 901 931'],[24,'2001 2031 2101 2131 2210 2303']],[[0,'738 835 906 936'],[24,'2006 2036 2106 2136 2215 2308']],[[0,'802 902 934'],[23,'2004 2032 2103 2132 2203 2242 2332']]])
export function jst(now=Date.now()){
 const d=new Date(now+32400000),date=d.toISOString().slice(0,10).replaceAll('-',''),dow=(d.getUTCDay()+6)%7
 return {date,dow,holiday:holidays.has(date),minute:d.getUTCHours()*60+d.getUTCMinutes()}
}
export const hm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
export function haruka(a,b,day=jst()){
 const ids=[4202,4187,4152,4162,4401],f=ids.indexOf(a)<ids.indexOf(b),holiday=day.dow>=5||day.holiday
 if(!ids.includes(a)||!ids.includes(b)||a===b||day.date<'20260314'||day.date>'20270312')return []
 if(!f)ids.reverse()
 const set=f?(holiday?weekendF:forward):(holiday?weekendB:backward)
 const arrival=b!==4162?set[ids.indexOf(b)]:f?
  (holiday?times('636 707 736 805 831 901 931').concat(half(1015,14),half(1716,9)):times('636 705 735 807 839 903 931').concat(half(1015,13),times('1646 1717 1748 1818 1848 1918 1948 2019 2048 2118'))):
  (holiday?times('718 815 846 918 949').concat(half(1018,17),times('1849 1918 1948 2018 2048 2118 2157 2249')):times('720 808 840 919 948').concat(half(1018,14),times('1717 1748 1818 1848 1918 1948 2018 2048 2118 2157 2249')))
 return set[ids.indexOf(a)].map((dep,i)=>({dep,arr:arrival[i],no:2*i+(f?1:2)})).filter(r=>r.dep>=day.minute)
}
export function service(data,feed){
 const byStop=new Map(),byPath=new Map()
 for(const row of feed.bus){
  const [l,v]=row
  byPath.set(l+'/'+v,row)
  data.lines[l][5][v].forEach((i,p,a)=>{if(p<a.length-1){if(!byStop.has(i))byStop.set(i,[]);byStop.get(i).push([row,p])}})
 }
 function runs(id,{date,dow}){
  const [a,b,w,e]=feed.calendar[id]
  return e[date]?e[date]===1:date>=a&&date<=b&&w[dow]===1
 }
 let selectedDay='',cache=new Map()
 function departures(row,day){
  if(day.date!==selectedDay){selectedDay=day.date;cache.clear()}
  if(cache.has(row))return cache.get(row)
  const groups=new Map()
  for(const t of row[2])if(runs(t[0],day)){
   if(!groups.has(t[2]))groups.set(t[2],[])
   groups.get(t[2]).push(t)
  }
  const result=[...groups].map(([j,trips])=>[feed.offsets[j],trips.sort((a,b)=>a[1]-b[1])])
  cache.set(row,result);return result
 }
 function next(row,p,q,day,src){
  if(src){
   const [,t,j]=src.trip,offsets=feed.offsets[j]
   return {dep:t+offsets[p],arr:t+offsets[q],trip:src.trip,price:row[3]}
  }
  let best
  for(const [off,trips] of departures(row,day)){
   let lo=0,hi=trips.length
   while(lo<hi){const mid=(lo+hi)>>1;if(trips[mid][1]+off[p]<day.minute)lo=mid+1;else hi=mid}
   if(lo===trips.length)continue
   const trip=trips[lo],dep=trip[1]+off[p],arr=trip[1]+off[q]
   if(!best||arr<best.arr)best={dep,arr,trip,price:row[3]}
  }
  return best
 }
 function board(i,day=jst()){
  const out=[]
  for(const [row,p] of byStop.get(i)||[]){
   const [l,v]=row,path=data.lines[l][5][v],r=next(row,p,path.length-1,day)
   if(r)out.push({...r,l,v,dest:data.nodes[path.at(-1)][0]})
  }
  const prior=jst(Date.parse(day.date.replace(/(....)(..)(..)/,'$1-$2-$3')+'T00:00:00+09:00')-86400000)
  for(const [key,cal,dest,times] of feed.rail[i]||[]){
   for(const dep of times){
    if(dep<day.minute)continue
    const date=dep<180?prior:day
    if(!((date.holiday||date.dow===6)?['Holiday','SaturdayHoliday']:date.dow===5?['Saturday','SaturdayHoliday']:['Weekday']).includes(cal))continue
    out.push({dep,l:data.lines.findIndex(l=>l[2]===key),dest})
   }
  }
  for(const dest of [4202,4401])for(const r of haruka(i,dest,day).slice(0,2))out.push({...r,l:data.lines.findIndex(l=>l[2]==='HARUKA'),dest:data.nodes[dest][0]})
  return out.sort((a,b)=>a.dep-b.dep).slice(0,7)
 }
 function bus(l,v,i,j,day,src){
  const row=byPath.get(l+'/'+v)
  return row?next(row,i,j,day,src):undefined
 }
 function price(t,g){
  const [mode,tag,name]=data.lines[t.l],a=t.path[0],b=t.path.at(-1)
  if(mode==='B')return byPath.get(t.l+'/'+g.patterns[t.k].v)?.[3]
  if(mode==='M'&&'AISE'.includes(tag))return feed.fare[a+','+b]||feed.fare[b+','+a]
  if(name==='Narita Express'&&[a,b].includes(216)&&[a,b].some(i=>i===5373||i===5374))return 3140
  if(tag==='88')return 210
  if(tag==='KATE')return 1800
 }
 return {board,bus,price,runs,express:(a,b,when,src)=>haruka(a,b,when).find(r=>!src||r.no===src.no)}
}
const root='https://api-public.odpt.org/api/v4/odpt:'
export function observed(kind,items,feed,data,now=Date.now()){
 const out=[],key=x=>x?.split(':').at(-1).split('.').slice(1).join('.')
 for(const item of items){
  const at=Date.parse(item['dc:date']),until=Date.parse(item['dct:valid'])
  if(!(at<=now+15000&&until>now&&now-at<(kind==='Bus'?90000:310000)))continue
  const code=item['odpt:railway']?.split('.').at(-1),l=data.lines.findIndex(z=>z[0]==='M'&&z[2]===code)
  if(kind==='TrainInformation'){
   const msg=item['odpt:trainInformationText']?.ja||''
   if(l>=0)out.push({l,msg,at,until,halt:/運転を見合わせ|運転見合わせ|運転を休止/.test(msg)&&!/再開|解消/.test(msg)})
  }else{
   const bus=kind==='Bus',idx=bus?data.lines.findIndex(z=>z[0]==='B'&&z[1]===item['odpt:busroute']?.split('.').at(-1)):l
   const stop=dir=>bus?feed.poles[item['odpt:'+dir+'BusstopPole']?.split('.').slice(1).join('.')]:feed.st[key(item['odpt:'+dir+'Station'])]
   const a=stop('from'),b=stop('to')
   if(idx>=0&&a!=null)out.push({l:idx,a,b,at,until,delay:item['odpt:delay']})
  }
 }
 return out
}
export async function fetchLive(kind,feed,data,signal){
 const r=await fetch(root+kind+'?odpt:operator=odpt.Operator:Toei',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal})
 if(!r.ok)throw Error('Unavailable')
 return observed(kind,await r.json(),feed,data)
}
