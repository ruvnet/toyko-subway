import {current,remainder,routeString,parseRoute} from './railState.js'
import {ride} from './railRide.js'
import {layers} from './railLayers.js'
import {hm,jst} from './service.js'
import {guides} from './guides.js'
import {network,point,stoppingPattern} from './connections.js'
import {transitMap} from './transitMap.js'
let loaded
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export async function transit({ja,origin,target,q='',mode='',select,read,write,state,region,onMetro}){
 const priorHash=location.hash
 const d=document.createElement('dialog'),T=(a,b)=>ja?b:a
 d.id='transit';d.setAttribute('aria-label',T('Japan transport','日本の交通'));document.body.append(d)
 let map,pick,cleanup;d.onclose=()=>{cleanup?.();map?.destroy();d.remove();if(location.hash.startsWith('#area=')&&priorHash)history.replaceState(null,'',priorHash||location.pathname)}
 d.innerHTML='<button id="txClose">× '+T('Close','閉じる')+'</button><p>'+T('Loading the network…','読み込み中…')+'</p>'
 d.firstChild.onclick=()=>d.close();d.showModal()
 let data,g
 try{
  loaded??=fetch('./transit.json').then(r=>r.json()).then(data=>({data,g:network(data)}))
  ;({data,g}=await loaded)
 }catch{loaded=null;d.lastChild.textContent=T('Reconnect to load the map.','接続して再度お試しください。');return}
 if(!d.open)return
 const {nodes,lines,codes}=data
 const routeKey=new URLSearchParams(location.search).get('ride')
 const priorRide=routeKey==='g18usj'?[codes.G18,4403]:routeKey==='usj'?[216,4403]:routeKey==='kix'?[4152,4401]:null
 const areas=['東京','大阪','京都','神戸','奈良','広島','岡山','金沢','博多']
 const hub=city=>nodes.findIndex((n,i)=>n[1]===city&&i>=216)
 if(!areas.includes(region))region='東京'
 const all='JWMBPELCXRD'
 let area=region,chosen=false
 const s={vehicles:[],m:new Set(mode||all),ja,line:null,variant:0,stop:null,start:codes[origin]??null,end:codes[target]??null,legs:null}
 const $=q=>d.querySelector(q),modes={P:T('Metro + private','地下鉄・私鉄'),L:T('Regional bus','地域バス'),E:T('Airport express','空港特急'),D:T('Resort','リゾート'),R:T('JR North + Kyushu','JR北海道・九州'),J:T('JR East','JR東日本'),W:T('JR West','JR西日本'),C:T('JR Central','JR東海'),X:T('Local rail','地域鉄道'),M:T('Subway','地下鉄'),B:T('Toei Bus','都バス')},name=i=>esc(nodes[i][ja?1:0]),modeOf=i=>lines[g.at[i].values().next().value][0]
 const operator=i=>[...new Set([...g.at[i]].map(l=>modes[lines[l][0]]))].join(' / ')
 const cityOf=i=>['関西空港','りんくうタウン','日根野'].includes(nodes[i][1])?'大阪':areas.reduce((a,b)=>dist(i,hub(a))<dist(i,hub(b))?a:b)
 const dist=(a,b)=>Math.hypot(g.pts[a][0]-g.pts[b][0],g.pts[a][1]-g.pts[b][1])
 const favorite=new Set(read('railSaved',[]).filter(i=>Number.isInteger(i)&&nodes[i]))
 const button=(a,label,i='',cl='')=>'<button class="'+cl+'" data-t="'+a+'" data-n="'+i+'">'+label+'</button>'
 const chip=l=>'<b class="txBadge" style="--c:'+lines[l][4]+'">'+esc(lines[l][0]==='B'?lines[l][3]:lines[l][1])+'</b>'
 const title=l=>lines[l][0]==='B'?'Toei · '+esc(lines[l][1]):esc(lines[l][ja?3:2])
 const lineBtn=l=>button('line',chip(l)+title(l),l,'txLine')
 const stopBtn=i=>button('stop',name(i)+'<small>'+operator(i)+' · '+[...g.at[i]].slice(0,4).map(l=>esc(lines[l][modeOf(i)==='B'?3:1])).join(' / ')+(nodes[i][4]?' · #'+esc(nodes[i][4]):'')+'</small>',i,'txStop')
 const credits='<details><summary>'+T('Coverage and sources','収録範囲と出典')+'</summary><p>'+T('Selected corridors only. ODPT Toei bus GTFS, train boards, fares and vehicle reports. JR West HARUKA timetable from March 2026. Other services may lack schedules or fares. Lines connect station centers. Dashed bus segments lack road shapes. Walking links use straight distances. Check entrances, service and direction before travel.','一部区間のみ。都営の時刻・運賃・動態情報、はるかの時刻を一部収録。駅間は模式表示。破線は形状未収録。徒歩は直線距離。乗り場と運行状況をご確認ください。')+'</p><p>2026.12.14 · Adapted from <a href="https://api-public.odpt.org/api/v4/odpt:BusroutePattern?odpt:operator=odpt.Operator:Toei" target="_blank" rel="noopener">東京都交通局 / ODPT</a> BusroutePattern, BusstopPole and <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">MLIT N02 2025</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · <a href="https://www.jreast.co.jp/E/info/map_a4ol.pdf" target="_blank" rel="noopener">JR East map</a> · <a target="_blank" rel="noopener" href="https://www.westjr.co.jp/travel-information/en/plan-your-trip/routes-schedule/">JR West</a> · <a target="_blank" rel="noopener" href="https://github.com/eng213035/gachi-open-datasets/tree/main/station-master">Wikidata station labels</a>. <a href="https://www.westjr.co.jp/travel-information/en/train-usage-guide/howto/pdf/haruka_timetable.pdf" target="_blank" rel="noopener">HARUKA</a> · <a href="./companion.zip">iOS + watchOS source</a>. Mine Line excluded. IR Ishikawa and Ainokaze Toyama connections are partial.</p></details>'
 d.innerHTML='<div class="txBar">'+button('close','‹ '+T('Metro','地下鉄'))+'<input id="txSearch" autocomplete="off" type="search" aria-label="'+T('Search transport','交通検索')+'" placeholder="'+T('Station, line or bus','駅・路線・バス')+'">'+button('scan',T('Scan','撮影'))+'</div><div class="txModes"></div><div class="txCities"></div><div class="txGeo"><canvas aria-label="'+T('Japan rail and bus map','鉄道・バス地図')+'"></canvas><div class="txZoom">'+button('plus','＋')+button('minus','−')+button('fit','⛶')+button('gps','◎')+'</div></div><div class="txDock"><button class="txGrip" data-t="size" aria-label="Expand or collapse station list"><i></i></button><section class="txPane"></section></div><div class="txFoot">'+button('list',T('Lines','路線'))+button('plan',T('Trip','経路'))+button('live',T('Live','運行'))+button('saved',T('Saved','保存'))+button('close',T('Subway map','地下鉄図'))+'</div>'
 const pane=$('.txPane'),input=$('input')
 const cities=$('.txCities')
 cities.innerHTML=areas.map(a=>button('area',name(hub(a)),a)).join('')
 const status='<a class="txStatus" href="https://global.trafficinfo.westjr.co.jp/en/" target="_blank" rel="noopener">'+T('JR West service updates ↗','JR西日本 運行情報 ↗')+'</a>'
 const levels=['low','mid','high']
 function size(n){d.dataset.height=levels[n];$('.txGrip').setAttribute('aria-expanded',String(n===2))}
 size(1)
 let sy=0
 $('.txGrip').onpointerdown=e=>{sy=e.clientY;e.target.setPointerCapture(e.pointerId)}
 $('.txGrip').onpointerup=e=>{if(Math.abs(e.clientY-sy)>16){size(e.clientY>sy?0:2);sy=-1}}
 function cityTabs(){
  history.replaceState(null,'','#area='+encodeURIComponent(area))
  for(const el of cities.children)el.setAttribute('aria-pressed',String(el.dataset.n===area))
  const btn=cities.querySelector('[aria-pressed=true]');if(btn) cities.scrollLeft=btn.offsetLeft-cities.offsetLeft-70
 }
 function tabsInit(){
  for(const b of $('.txZoom').children)b.setAttribute('aria-label',({plus:'Zoom in',minus:'Zoom out',fit:'Fit',gps:'Nearby'})[b.dataset.t])
  cityTabs()
 }
 tabsInit()
 function tabs(){
  const x=$('.txModes').scrollLeft
  $('.txModes').innerHTML=[...all].map((key,i)=>'<button data-t="toggle" data-n="'+key+'" style="--c:'+['#ace552','#72c3ff','#ffb873','#57e6cb','#cbb4ff','#ff9f90','#81f1bd','#ebdf93','#bad2ff','#b5d1fa','#ffadd0'][i]+'" aria-pressed="'+s.m.has(key)+'">'+modes[key]+'</button>').join('')
  $('.txModes').scrollLeft=x
 }
 function panel(html){pane.innerHTML=html+status+credits;pane.scrollTop=0;tabs();map.paint()}
 function reset(){s.line=s.legs=s.stop=null;s.variant=0;input.value=''}
 const destinations={4403:['Universal Studios Japan','ユニバーサル・スタジオ・ジャパン'],355:['Tokyo Disneyland','東京ディズニーランド'],6954:['Kiyomizu dera','清水寺'],5863:['Dotonbori','道頓堀'],6955:['Yasaka Shrine','八坂神社'],6957:['Osaka Aquarium Kaiyukan','海遊館'],18:['Sensoji Temple','浅草寺']}
 const coords=i=>nodes[i][3]+','+nodes[i][2]
 const link=(url,text)=>'<a class="railLink" href="'+url+'" target="_blank" rel="noopener noreferrer">'+text+' ↗</a>'
 const walkTo=(i,j)=>link('https://www.google.com/maps/dir/?api=1&travelmode=walking&'+(i==null?'':'origin='+coords(i)+'&')+'destination='+(typeof j==='number'?coords(j):encodeURIComponent(j)),i==null?T('Walk here','ここまで歩く'):typeof j==='number'?T('Walking directions','徒歩案内'):T('Walk to ','徒歩で ')+esc(j))
 const lastMile=i=>destinations[i]?walkTo(i,destinations[i][ja?1:0]):''
 const notes={
  216:T('Follow the blue Tokaido Shinkansen signs. Check your train number and platform on the departure board.','東海道新幹線の案内に従い、列車番号とホームを確認。'),
  4187:T('Follow JR conventional line signs for Osaka. Check the stopping pattern before boarding.','JR在来線の大阪方面へ。停車駅を確認。'),
  4152:T('For Universal City, look for the Osaka Loop Line toward Nishikujo. Check whether your train continues to Sakurajima.','大阪環状線西九条方面へ。桜島行き直通か確認。'),
  4168:T('Take the Yumesaki Line toward Sakurajima. Stay aboard if already on that service.','桜島方面のゆめ咲線へ。直通列車は乗換不要。'),
  4403:T('Leave via the gates toward Universal CityWalk. Follow signs to the park entrance.','改札を出てユニバーサル・シティウォーク経由でパーク入口へ。')
 }
 const nativeId=i=>i<216?data.native[i]:'T'+i
 const native=(path,changes)=>path.length>100?'':('<a class="railLink" href="tokyoride://trip?stops='+path.map(nativeId).join(',')+'&changes='+changes.map(nativeId).join(',')+'">'+T('Open iPhone companion','iPhone アプリで開く')+'</a>')
 const quick=ids=>'<div class="railStrip">'+ids.map(i=>button('quick',i===4403?'USJ':i===4401?'KIX':i===5374?'NRT':i===5512?'HND':destinations[i]?destinations[i][ja?1:0]:name(i),i)).join('')+'</div>'
 let worker,seq=0,delay,scanModule,watchKey='',day=null,timed=false
 const runner=ride({g,s,nodes,write,read,T,notify:rideUpdate})
 const live=layers(data,s,liveUpdate)
 const strip=document.createElement('div')
 strip.className='rideStrip';strip.setAttribute('aria-live','polite')
 $('.txDock').insertBefore(strip,pane)
 let viewKey='',lastView=-1
 function refreshMap(r,focus){
  s.line=s.stop=null;s.start=r.path[r.at];s.end=r.path.at(-1);s.legs=remainder(r)
  s.legs.forEach(t=>{if(t.l!=null)s.m.add(lines[t.l][0])})
  if(focus)map.focus(s.legs[0].path)
  else map.paint()
 }
 function rideUpdate(){
  const r=runner.record
  strip.hidden=!r&&!runner.notice
  const next=r?.boarding?T('Change at ','乗換 '):T('Next · ','次 · ')
  const detail=r?.boarding?T('Confirm before continuing','移動前に確認'):runner.notice||T('Waiting for GPS','測位中')
  strip.innerHTML=r?'<div><strong>'+next+name(r.path[r.at+(r.boarding?0:1)])+'</strong><small>'+esc(!runner.active?T('Paused','一時停止'):detail)+' · '+(r.path.length-1-r.at)+'</small></div>'+button('ridePanel',runner.active?T('Ride','乗車中'):T('Resume','再開')):esc(runner.notice)+button('clearRide','×')
  const rp=$('#rideControls')
  if(!rp)return
  if(!r){rp.innerHTML=back()+T('Trip complete','到着しました')+(s.end!=null?lastMile(s.end):'');return}
  const key=[r.at,r.boarding,runner.active,runner.voice,runner.suggestion,watchKey].join('/')
  if(key===viewKey)return
  viewKey=key
  if(lastView!==r.at){refreshMap(r,false);lastView=r.at}
  rp.innerHTML=rideControls(r)
  pane.scrollTop=0
 }
 function rideControls(r){
  const z=current(r),i=r.path[r.at],j=r.path[r.at+1],finish=r.path[z.end],line=lines[z.l],color=line?.[4]||'#a5e7da'
  const label=z.unknown?T('Verify service','路線を確認'):line?chip(z.l)+title(z.l)+(z.express?' · Nozomi':''):T('Walk to connection','徒歩乗換')
  const ending=z.end===r.path.length-1,change=z.end===r.at+1&&!ending
  const nextStop=r.boarding?i:j,alternate=esc(nodes[nextStop][ja?0:1])
  const code=Object.keys(codes).find(c=>codes[c]===nextStop&&c[0]===line?.[1])
  const walk=!line&&!z.unknown,prev=r.sections[r.sections.indexOf(z)-1],after=r.sections[r.sections.indexOf(z)+1]
  const operatorAt=(leg,node)=>leg?.l==null?name(node):modes[lines[leg.l][0]]
  const walkStart=operatorAt(prev,i),walkEnd=operatorAt(after,finish)
  const remaining=z.end-r.at
  const counter=walk?T('Walk ≈ ','徒歩 約 ')+Math.round(dist(i,finish))+' m':remaining+T(remaining===1?' stop to ':' stops to ','駅で')+(ending?T('destination','目的地'):T('transfer','乗換'))
  const alert=live.blocked.has(z.l)||r.sections.some(q=>q.end>r.at&&live.blocked.has(q.l))
  let html=alert?'<div class="railWarn">'+T('A Toei suspension affects this ride.','運転見合わせ路線あり。')+button('replan',T('Find another route','迂回経路'),i)+'</div>':''
  if(runner.suggestion!=null){
   const k=runner.suggestion
   html+='<div class="railWarn">'+T('GPS suggests a later stop. Check the sign.','通過の可能性。駅名を確認。')+button('jump',T('I am at ','現在地 ')+name(r.path[k]),k)+'</div>'
  }
  html+='<div class="rideBoard" style="--route:'+color+'"><div class="rideHead">'+label+'<span>'+T('Leg ','区間 ')+(r.sections.indexOf(z)+1)+' / '+r.sections.length+'</span></div><div class="rideLabel">'+(r.boarding?T('TRANSFER HERE','ここで乗換'):change?T('NEXT · CHANGE HERE','次は乗換'):r.at+2===r.path.length?T('NEXT · DESTINATION','次は目的地'):T('NEXT STOP','次の駅'))+'</div><div class="rideName">'+(code?'<b>'+esc(code)+'</b>':'')+'<strong>'+name(nextStop)+'</strong></div><div class="rideSub" lang="'+(ja?'en':'ja')+'">'+alternate+'</div>'
  html+='<div class="ridePath"><span>'+(walk?walkStart:name(i))+'</span><i></i><span>'+(walk?walkEnd:name(finish))+'</span></div><div class="rideCount">'+counter+' · '+T('Final stop ','目的地 ')+name(r.path.at(-1))+'</div></div>'
  const following=after
  if(change&&following)html+='<div class="rideConnection">'+T('Then ','次に ')+(following.l==null?T('walk','徒歩'):chip(following.l)+title(following.l))+' → '+name(r.path[following.end])+'</div>'
  const primary=r.boarding?button('board',line?T('I boarded','乗車しました'):T('Start walking','徒歩開始'),'','go'):button('confirm',walk?T('Finished walk','徒歩完了'):T('At next stop','次の駅に到着'),'','go')
  html+='<div class="railTools rideMain">'+(runner.active?primary+button('pauseRide',T('Pause','一時停止')):button('resumeRide',T('Resume','再開'),'','go'))+button('voice',(runner.voice?'✓ ':'')+T('Voice','音声'))+button('clearRide',T('End','終了'))+'</div>'
  if(!line&&!z.unknown)html+=walkTo(i,finish)
  if(r.boarding&&r.path.at(-1)===4403&&notes[i])html+='<p class="railHint">'+notes[i]+'</p>'
  html+='<div class="railTools">'+button('recover',T('Missed a stop?','乗り過ごした？'))+button('legMap',T('Show leg','区間を表示'))+button('fullMap',T('Full trip','全行程'))+'</div>'
  html+='<p>'+T('Keep this page visible. Confirm transfers and underground stops manually.','画面を表示したまま利用。地下駅や乗換は手動で確認。')+'</p>'
  html+=native(r.path.slice(r.at),r.changes)+lastMile(r.path.at(-1))+'<h3>'+T('Remaining stops','残りの駅')+'</h3>'
  for(const leg of remainder(r)){
   html+='<div class="rideRoute">'+(leg.l!=null?chip(leg.l)+title(leg.l):T('Connection','乗換'))+'</div>'+leg.path.slice(1).map(stopBtn).join('')
  }
  return html
 }
 function ridePanel(){
  const r=runner.record
  if(!r)return
  input.value='';pick=null;size(2);viewKey='';lastView=r.at
  refreshMap(r,true)
  panel('<div id="rideControls"></div>');rideUpdate()
 }
 function recover(){
  const r=runner.record
  if(!r)return
  runner.pause();rideUpdate();size(2)
  const nearby=s.position?g.pts.map(([x,y],i)=>[i,Math.round(Math.hypot(x-s.position[0],y-s.position[1]))]).filter(([i,m])=>m<1100&&i!==r.path.at(-1)).sort((a,b)=>a[1]-b[1]).slice(0,5):[]
  panel(button('ridePanel',T('‹ Return to ride','‹ 案内に戻る'))+'<h2>'+T('Get back on route','経路を修正')+'</h2><p>'+T('Ride paused. Match the station sign before continuing.','一時停止中。駅名標を確認。')+'</p><div class="railTools">'+button('otherOrigin',T('Search another station','別の駅を検索'),'','go')+button('replan',T('Replan from ','再探索 ')+name(r.path[r.at]),r.path[r.at])+'</div>'+(nearby.length?'<h3>'+T('Reroute from nearby','周辺から再探索')+'</h3>'+nearby.map(([i,m])=>button('replan',name(i)+' · '+m+' m<small>'+operator(i)+'</small>',i,'txStop')).join(''):'')+'<h3>'+T('Confirm a stop on this trip','この経路の現在駅を選択')+'</h3>'+r.path.map((i,k)=>button('correct',(k===r.at?'● ':'')+name(i)+'<small>'+esc(nodes[i][ja?0:1])+' · '+operator(i)+'</small>',k,'txStop')).join(''))
 }
 function replan(i){
  if(!runner.record)return
  runner.pause();rideUpdate()
  s.end=runner.record.path.at(-1);s.start=i;chosen=true;day=null;size(2)
  if(i!=null)trip()
  else{pick='start';reset();results();input.focus()}
 }
 const saved=read('journeys16',[])
 let trips=Array.isArray(saved)?saved.filter(x=>parseRoute(x,nodes)).slice(0,24):[]
 function selected(){return routeString({a:s.start,b:s.end,m:s.m,fast,timed,nozomi})}
 function restorePlan(x){
  const p=parseRoute(x,nodes)
  if(!p)return
  s.start=p.a;s.end=p.b;s.m=new Set(p.m);timed=p.timed;fast=p.fast;nozomi=p.nozomi
  chosen=true;day=null;area=cityOf(s.start);s.center=s.start;cityTabs();size(2);trip()
 }
 function savedPanel(){
  pick=null;reset();size(2)
  panel('<h2>'+T('Saved trips','保存した経路')+'</h2>'+(trips.map((key,k)=>{
   const p=parseRoute(key,nodes)
   return '<div class="railSaved">'+button('restoreTrip',name(p.a)+' → '+name(p.b)+'<small>'+T('Replan now','現在時刻で再探索')+'</small>',k,'txStop')+button('removeTrip',T('Remove','削除'),k)+'</div>'
  }).join('')||'<p>'+T('Plan a journey and choose Save trip.','経路検索で保存できます。')+'</p>')+button('offline',T('Save offline map','地図をオフライン保存'),'','txLine')+'<p id="railOffline" role="status"></p><h3>'+T('Saved stops','保存した駅')+'</h3>'+([...favorite].map(stopBtn).join('')||T('Tap ☆ at a station.','駅の☆で保存。')))
 }
 async function sharePlan(){
  const url=new URL(location.pathname,location.origin)
  url.searchParams.set('trip',selected());url.hash='transit'
  const out=$('#railShare')
  try{
   if(navigator.share){await navigator.share({title:'Japan Transit',url:url.href});return}
   await navigator.clipboard.writeText(url.href);out.textContent=T('Trip link copied','リンクをコピーしました')
  }catch(e){if(e.name!=='AbortError')out.innerHTML='<input aria-label="Trip URL" readonly value="'+esc(url.href)+'">'}
 }
 async function offline(btn){
  const out=$('#railOffline')
  btn.disabled=true;out.textContent=T('Preparing offline map…','準備中…')
  try{
   const reg=await navigator.serviceWorker.register('./sw.js')
   const worker=reg.active||(await navigator.serviceWorker.ready).active
   const channel=new MessageChannel()
   const timer=setTimeout(()=>{channel.port1.close();out.textContent=T('Retry with a connection','接続して再試行');btn.disabled=false},90000)
   channel.port1.onmessage=({data:x})=>{
    if(x.progress){out.textContent=T('Verified ','検証済み ')+x.progress+' / '+x.total;return}
    clearTimeout(timer);channel.port1.close();btn.disabled=false
    out.textContent=x.ready?T('Offline map saved · ','保存済み · ')+(x.size/1e6).toFixed(1)+' MB':T('Offline save failed. Retry online.','接続して再試行。')
   }
   worker.postMessage('save',[channel.port2])
  }catch{btn.disabled=false;out.textContent=T('Offline storage unavailable in this browser.','オフライン保存は利用できません。')}
 }
 function liveUpdate(){
  const el=$('[data-t=live]')
  if(el)el.setAttribute('aria-pressed',String(live.on))
  const target=$('#reports')
  if(target)target.innerHTML=!live.on?'':('<p>'+T('Toei · last reported stops · yellow trains, mint buses','都営 · 最終報告地点 · 黄は電車、緑はバス')+'</p><strong>'+(live.busy?T('Updating…','更新中…'):s.vehicles.length+' '+T('reports','件'))+'</strong>'+(live.errors.length?'<p>'+T('Unavailable or stale · ','取得不可 · ')+live.errors.join(' / ')+'</p>':'')+live.notices.map(z=>'<p>'+chip(z.l)+esc(!ja&&z.msg.includes('１５分以上の遅延はありません')?'No reported delay of 15 minutes or more':z.msg)+'</p>').join(''))
  const sr=$('#stationReports')
  if(sr)sr.innerHTML=s.vehicles.filter(z=>z.a===s.stop&&z.until>Date.now()).slice(0,5).map(z=>'<div class="railRow">'+chip(z.l)+T('Reported ','報告 ')+new Date(z.at).toLocaleTimeString('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit'})+(z.b!=null?' → '+name(z.b):'')+(z.delay>0?' · +'+Math.ceil(z.delay/60)+' min':'')+'</div>').join('')
  const key=[...live.blocked].sort().join(',')
  if(key!==watchKey){watchKey=key;if($('#railPlan'))trip(false);else if($('#rideControls'))rideUpdate()}
  map.paint()
 }
 function showLive(){
  size(2);pick=null
  panel(back()+'<h2>'+T('Service updates','運行情報')+'</h2>'+button('liveToggle',live.on?T('Disable Toei updates','都営の更新を停止'):T('Enable Toei updates','都営の更新を開始'),'','go')+'<p>'+T('Refresh every 45 seconds while open. Exclude suspended Toei lines. No location is sent to ODPT.','表示中は45秒ごとに更新。運転見合わせ路線を除外。位置情報は送信しません。')+'</p><div id="reports"></div>'+link('https://traininfo.jreast.co.jp/train_info/e/','JR East')+link('https://traininfo.jr-central.co.jp/shinkansen/pc/en/index.html','JR Central')+link('https://www.tokyometro.jp/en/unkou/index.html','Tokyo Metro'))
  liveUpdate()
 }
 function submit(r){
  if(!worker){
   worker=new Worker(new URL('./railWorker.js',import.meta.url),{type:'module'})
   worker.onmessage=({data:x})=>{
    if(!d.open)return
    if(x.q){const slot=$('#similar');if(slot&&input.value===x.q&&!x.error){const ids=x.ids.filter(i=>g.visible(i,s.m)).slice(0,6);if(ids.length){slot.previousElementSibling.textContent=T('Similar stops','類似の駅');slot.nextElementSibling.hidden=true;slot.innerHTML=ids.map(stopBtn).join('')}};return}
    if(x.near){if(s.stop===x.near-1&&$('#direct')&&x.ids?.length)$('#direct').innerHTML='<h3>'+T('On these lines','同一路線の駅')+'</h3>'+quick(x.ids.filter(i=>i!==s.stop));return}
    if(x.board!=null){
     const el=$('#board')
     if(el&&s.stop===x.board)el.innerHTML=x.rows?.length?'<h3>'+T('Scheduled · Japan time','時刻表 · 日本時間')+'</h3>'+x.rows.map(z=>'<div class="railRow"><b>'+hm(z.dep)+'</b>'+chip(z.l)+(z.no?'HARUKA '+z.no+' · ':'')+esc(z.dest)+(z.price?' · ¥'+z.price:'')+'</div>').join(''):'<p>'+T('No further departures in the available schedules today.','本日これ以降の時刻データはありません。')+'</p>'
     return
    }
    if(x.seq===seq&&$('#railPlan'))renderLegs(x.error?null:x.legs,x.error)
   }
   worker.onerror=()=>{worker?.terminate();worker=null;if($('#railPlan'))renderLegs(null,true);if($('#board'))$('#board').textContent=T('Schedule unavailable','時刻表を取得できません')}
  }
  worker.postMessage(r)
 }
 const hubs=[216,232,235,5374,5512,4152,4187,4202,4403,4401,5863,4162,355,4295]
 function scan(){
  const file=document.createElement('input');file.type='file';file.accept='image/*';file.capture='environment'
  file.onchange=async()=>{
   if(!file.files.length)return
   panel(back()+'<p id="scanState">'+T('Reading station letters and codes on this device…','駅名と駅番号を端末で読み取り中…')+'</p>')
   const el=$('#scanState')
   try{
    scanModule=await import('./ocr/scan.js')
    const img=await createImageBitmap(file.files[0]),c=document.createElement('canvas')
    const scale=Math.min(1,1300/Math.max(img.width,img.height));c.width=img.width*scale;c.height=img.height*scale
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close()
    const raw=await scanModule.readSign(c);c.width=c.height=1
    if(!el.isConnected)return
    const candidates=[...raw.matchAll(/[A-Z]\s?\d\d/gi)].map(m=>m[0].replace(/\s/g,'').toUpperCase()).filter(k=>codes[k]!=null)
    const word=raw.match(/[A-Za-z]{3,}/g)?.sort((a,b)=>b.length-a.length)[0]
    if(!candidates.length&&!word)throw Error()
    input.value=candidates[0]||word;results();size(2)
   }catch{el.textContent=T('Try a closer photo of a station code or type the name.','駅番号を近くから撮影するか、駅名を入力してください。')}
  };file.click()
 }
 function results(){
  s.line=s.stop=s.legs=null
  clearTimeout(delay)
  const list=input.value.trim()?g.search(input.value.trim(),s.m):[]
  const center=s.center??s.start
  const nearby=center!=null?[center,...g.near[center].sort((a,b)=>a[1]-b[1]).map(x=>x[0])]:[]
  const local=[...new Set(nearby.flatMap(i=>[...g.at[i]]))].filter(l=>s.m.has(lines[l][0]))
  let html=pick?'<h3>'+ (pick==='start'?T('Choose origin','出発駅を選択'):T('Choose destination','到着駅を選択'))+'</h3>':''
  if(input.value.trim()){
   html+='<h3>'+T('Matches','検索結果')+' · '+list.length+'</h3>'+list.slice(0,100).map(({i,l})=>i!=null?stopBtn(i):lineBtn(l)).join('')
   if(!list.length&&input.value.trim().length>=3){html+='<div id="similar"></div>';delay=setTimeout(()=>submit({q:input.value}),260)}
   if(!list.length)html+='<p>'+T('Try enabling more layers or search by route code.','表示路線を増やすか番号で検索してください。')+'</p>'
  }else{
   if(!pick&&chosen&&s.start!=null&&s.start!==center)html+=button('plan',T('Trip from ','出発 ')+name(s.start)+' → '+(s.end==null?'…':name(s.end)),'','txLine');if(!pick)html+='<div class="txTitle">'+button('stop',name(center)+'  ›',center)+button('pickTo',T('Where to?','行き先'),null,'go')+'</div>'
   if(!pick&&area==='東京')html+='<a class="shibuyaLink" href="shibuya/view.html"><b>3D</b>'+T('Explore Shibuya Crossing','渋谷スクランブル交差点')+'</a>'
   html+=quick(area==='東京'?[5374,5512,355,4403,18]:[4403,4401,5863,6954,6957,216])
   if(local.length)html+='<h3>'+T('Connecting lines','乗換路線')+'</h3>'+local.map(lineBtn).join('')
   for(const key of (area==='東京'?all:'WPLECDRXJMB'))if(s.m.has(key))html+='<details class="railGroup" data-mode="'+key+'"><summary>'+modes[key]+' · '+lines.filter(l=>l[0]===key).length+'</summary></details>'
  }
  panel(html)
 }
 const back=()=>button('list','‹ '+T('Browse','路線一覧'))
 function station(i,pan=true){
  area=cityOf(i);cityTabs();s.center=i
  s.m.add(modeOf(i))
  reset();s.stop=i
  if(pan)map.around(i)
  const sub=Object.keys(codes).find(c=>codes[c]===i)
  let html=back()+'<h2>'+name(i)+'</h2><p>'+esc(nodes[i][ja?0:1])+' · '+operator(i)+(nodes[i][4]?' #'+esc(nodes[i][4]):'')+'</p><div class="txActions">'+button('from',T('From here','ここから'),i)+button('to',T('To here','ここまで'),i)+button('save',favorite.has(i)?'★':'☆',i)+(sub?button('guide',T('Station','駅情報'),sub):'')+'</div>'
  html+='<div id="stationReports"></div><div id="board">'+T('Checking timetables…','時刻表を確認中…')+'</div>'+lastMile(i)+walkTo(null,i)
  for(const x of guides.filter(x=>codes[x.code]===i))html+='<details><summary>'+esc(ja?x.ja:x.en)+'</summary>'+esc(ja?x.jstory||x.story:x.story)+walkTo(i,ja?x.ja:x.en)+'</details>'
  html+='<div id="direct"></div>'
  html+=[...g.at[i]].map(lineBtn).join('')
  const links=g.near[i].slice().sort((a,b)=>a[1]-b[1])
  if(links.length)html+='<h3>'+T('Nearby · straight distance','周辺・直線距離')+'</h3>'+links.map(([j,m])=>button('near',name(j)+' · '+m+' m<small>'+modes[modeOf(j)]+' · '+[...g.at[j]].map(l=>esc(lines[l][modeOf(j)==='B'?3:1])).join(' / ')+'</small>',j,'txStop')).join('')
  panel(html);liveUpdate();submit({board:i,day:jst()});submit({near:i+1,lines:[...g.at[i]],hubs})
 }
 function line(l,v){
  const [mode,,,,,paths,shapes]=lines[l],near=s.stop??s.start
  if(v==null)v=paths.map((p,i)=>[p.length+(p.includes(near)?1000:0),i]).sort((a,b)=>b[0]-a[0])[0][1]
  reset();s.m.add(mode);s.line=l;s.variant=v
  let ids=mode==='M'?[...new Set(paths.flat())]:paths[v]
  if(mode!=='B'&&ids[0]===ids.at(-1))ids=ids.slice(0,-1)
  if(mode==='M')ids.sort((a,b)=>Object.keys(codes).find(k=>k[0]===lines[l][1]&&codes[k]===a)?.localeCompare(Object.keys(codes).find(k=>k[0]===lines[l][1]&&codes[k]===b))||0)
  let html=back()+'<h2>'+chip(l)+title(l)+'</h2>'
  if(mode==='B')html+='<select aria-label="'+T('Direction and branch','方面と系統')+'">'+paths.map((p,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+(i+1)+' · '+name(p[0])+' → '+name(p.at(-1))+' ('+p.length+')</option>').join('')+'</select>'+(!shapes[v].length?'<p>'+T('Stop connections only','停留所間を直線表示')+'</p>':'')
  html+='<h3>'+ids.length+' '+T('stops','駅・停留所')+'</h3>'+ids.map(stopBtn).join('')
  panel(html);map.fit()
  if($('select'))$('select').onchange=e=>line(l,+e.target.value)
 }
 let fast=true,fitPlan=true,nozomi=true
 function trip(fit=true){
  reset();pick=null;fitPlan=fit
  for(const i of [s.start,s.end])if(i!=null)s.m.add(modeOf(i))
  const field=(i,t,a)=>button(a,t+' · '+(i==null?T('Choose stop','選択'):name(i)),'','txField')
  let html='<div class="railPair">'+field(s.start,T('From','出発'),'pickFrom')+button('swap','⇅')+field(s.end,T('To','到着'),'pickTo')+'</div>'
  if(s.start!=null&&s.end!=null&&s.start!==s.end){
   html+='<div class="railTools">'+button('speed',fast?T('✓ Shinkansen','✓ 新幹線'):T('No Shinkansen','新幹線なし'))+button('timed',(timed?'✓ ':'')+T('Timetable','時刻表'))+'</div>'
   const when=day||jst()
   if(timed)html+='<label class="railDate">'+T('Depart JST','出発 日本時間')+' <input id="when" type="datetime-local" value="'+when.date.replace(/(....)(..)(..)/,'$1-$2-$3')+'T'+hm(when.minute)+'"></label>'+button('now',T('Now','現在'))
   panel(html+'<div id="railPlan" aria-live="polite">'+T('Finding connections…','探索中…')+'</div>')
   if($('#when'))$('#when').onchange=e=>{const n=Date.parse(e.target.value+'+09:00');if(Number.isFinite(n)){day=jst(n);trip(false)}}
   submit({seq:++seq,a:s.start,b:s.end,m:[...s.m],fast,timed,day:when,blocked:[...live.blocked]})
  }else panel(html+'<p>'+T('Choose an origin or use nearby stops.','出発地を選択してください。')+'</p>'+button('gps',T('◎ Nearby','◎ 現在地'))+quick([4403,4401,5374,5512,355,6954]))
 }
 function renderLegs(legs,error){
  s.legs=error&&!timed?g.plan(s.start,s.end,s.m,fast,{blocked:live.blocked}):legs
  s.legs=stoppingPattern(s.legs,lines,nozomi)
  const el=$('#railPlan')
  let html=error?'<p>'+T('Schedule unavailable.','時刻表を取得できません。')+'</p>':''
  if(live.blocked.size)html+='<p>'+T('Suspended · excluded ','運転見合わせ · 除外 ')+[...live.blocked].map(chip).join(' ')+'</p>'
  if(!s.legs?.length){el.innerHTML=html+'<p>'+T('No route with these settings. Check time and layers.','経路なし。時刻と路線表示を確認してください。')+'</p>';return}
  const service=s.legs.filter(t=>t.l!=null),path=[s.start,...s.legs.flatMap(t=>t.path.slice(1))]
  if(service.some(t=>t.express||stoppingPattern([t],lines)[0].express))html+=button('stopping',nozomi?T('✓ Nozomi · switch to Kodama','✓ のぞみ · こだまに変更'):T('✓ Kodama · switch to Nozomi','✓ こだま · のぞみに変更'),'','txLine')
  html+='<div class="railTools">'+button('startRide',runner.record?T('Replace ride','乗車を変更'):T('Start ride','案内開始'),'','go')+service.map(t=>chip(t.l)).join(' › ')+'</div>'
  html+='<div class="tripActions">'+button('pinTrip',trips.includes(selected())?T('★ Saved','★ 保存済み'):T('☆ Save trip','☆ 経路保存'))+button('shareTrip',T('Share route','経路共有'))+button('flipTrip',T('Return','帰路'))+'</div><div id="railShare" role="status"></div>'
  html+='<p>'+T('Route outline · verify transfers and ticket prices. Express and regional buses show key stops only.','経路候補 · 乗換・料金は要確認。特急・地域バスは主要駅のみ。')+(timed?T(' Waits included for Toei buses and HARUKA. Other legs use estimates.',' 都バスとはるかの待ち時間を含む。その他は概算。'):'')+'</p>'
  if(service.length&&service.every(t=>t.price))html+='<strong>'+T('Separate tickets','個別切符')+' · ¥'+service.reduce((a,t)=>a+t.price,0)+'</strong>'
  html+=walkTo(null,s.start)
  if(s.end===4403&&s.start===codes.G18)html+='<p>'+T('From your hotel, walk to Tawaramachi G18. Start ride once you reach the station.','宿泊先から田原町駅 G18 まで徒歩。駅で案内を開始。')+'</p>'
  for(const {l,path,d,k,run,price,express} of s.legs){
   if(s.end===4403&&notes[path[0]]&&l!=null)html+='<p class="railHint">'+notes[path[0]]+'</p>'
   const dest=k==null||lines[l][0]==='D'?'':T(' toward ',' 方面 ')+name(g.patterns[k].path.at(-1))
   html+='<details open class="txLeg"><summary>'+(l==null?T('Walk ≈ ','徒歩 約 ')+d+' m':chip(l)+title(l)+(express?' · '+T('Nozomi','のぞみ'):'')+dest+(price?' · ¥'+price:''))+'</summary>'+(run?'<b>'+hm(run.dep)+' → '+hm(run.arr)+(run.no?' · #'+run.no:'')+' JST</b><br>':'')+name(path[0])+' → '+name(path.at(-1))+(l==null?walkTo(path[0],path.at(-1)):nodes[path[0]][4]?' · #'+esc(nodes[path[0]][4]):'')+(path.length>2?'<details><summary>'+T('Intermediate stops','途中の駅')+' · '+(path.length-2)+'</summary>'+path.slice(1,-1).map(stopBtn).join('')+'</details>':'')+'</details>'
  }
  if(s.end===4403)html+='<p>'+notes[4403]+'</p>'
  html+=lastMile(s.end)+native(path,s.legs.slice(1).map(t=>t.path[0]))+link('https://www.google.com/maps/dir/?api=1&travelmode=transit&origin='+coords(s.start)+'&destination='+coords(s.end),T('Check full schedule and fares','時刻と運賃を確認'))
  el.innerHTML=html
  if(fitPlan)map.fit();else map.paint()
 }
 function openArea(a){
  area=a;write('area',a);reset();s.m=new Set(all)
  const i=hub(a)
  s.center=i
  if(!chosen&&s.end==null)s.start=i
  s.home=a==='東京'?lines.find(l=>l[1]==='JY')[5][0]:a==='大阪'?lines.find(l=>l[3]==='大阪環状線')[5][0]:[i]
  cityTabs();size(1);results();if(s.home.length>1)map.focus(s.home);else map.around(i)
 }
 function fix(){
  s.position=state.position?point([0,0,...state.position]):null
  $('.txZoom [data-t=gps]').classList.toggle('fixed',!!s.position)
  runner.fix(s.position,state.position?.[2],state.railTime,state.railSpeed);map.paint()
 }
 function gps(){
  if(!s.position){panel('<p>'+T('No fresh GPS fix. Check location access and Automatic GPS in Metro settings.','位置情報と地下鉄図の自動測位設定を確認してください。')+'</p>'+back());return}
  const nearby=g.pts.map(([x,y],i)=>[i,Math.round(Math.hypot(s.position[0]-x,s.position[1]-y))]).filter(([i,m])=>m<=1800&&g.visible(i,s.m)).sort((a,b)=>a[1]-b[1]).slice(0,12)
  reset()
  if(nearby.length)map.locate(s.position)
  panel(back()+'<h3>'+T('Nearby · GPS ±','周辺 · GPS ±')+Math.round(state.position[2])+' m</h3>'+(nearby.map(([i,m])=>button('stop',name(i)+' · '+m+' m<small>'+operator(i)+'</small>',i,'txStop')).join('')||T('No stops within 1.8 km.','1.8 km以内の駅はありません。')))
 }
 map=transitMap($('canvas'),data,g,s,i=>{if(pick){s[pick]=i;chosen=true;pick=null;size(2);trip()}else {size(1);station(i,false)}})
 document.addEventListener('railfix',fix);cleanup=()=>{document.removeEventListener('railfix',fix);runner.pause();live.stop();worker?.terminate();clearTimeout(delay);scanModule?.dispose()};rideUpdate();fix()
 pane.addEventListener('toggle',e=>{const el=e.target;if(el.open&&el.dataset.mode&&el.children.length===1)el.insertAdjacentHTML('beforeend',lines.map((l,i)=>l[0]===el.dataset.mode?lineBtn(i):'').join(''))},true)
 input.onfocus=()=>{size(1);if(!input.value&&!pick)results()}
 d.onpointerdown=e=>{if(document.activeElement===input&&e.target.closest('[data-t]'))e.preventDefault()};input.oninput=results;input.onkeydown=e=>{if(e.key==='Enter'){input.blur();pane.scrollTop=0}}
 d.onclick=e=>{
  const b=e.target.closest('[data-t]');if(!b)return
  const a=b.dataset.t,n=b.dataset.n,i=+n
  input.blur()
  switch(a){
   case 'recover':recover();break
   case 'correct':if(runner.record){const destination=runner.record.path.at(-1);runner.correct(i);if(runner.record){runner.start();ridePanel()}else{size(1);station(destination)}}break
   case 'replan':replan(i);break
   case 'otherOrigin':replan(null);break
   case 'legMap':refreshMap(runner.record,true);break
   case 'fullMap':map.fit();break
   case 'board':runner.board();if(runner.record)refreshMap(runner.record,true);break
   case 'pinTrip':{
    const key=selected(),exists=trips.includes(key),next=exists?trips.filter(x=>x!==key):[key,...trips].slice(0,24)
    if(write('journeys16',next)){trips=next;b.textContent=exists?T('☆ Save trip','☆ 経路保存'):T('★ Saved','★ 保存済み')}
    else $('#railShare').textContent=T('Storage unavailable','保存できません')
    break
   }
   case 'restoreTrip':restorePlan(trips[i]);break
   case 'removeTrip':trips.splice(i,1);write('journeys16',trips);savedPanel();break
   case 'offline':offline(b);break
   case 'flipTrip':day=null;[s.start,s.end]=[s.end,s.start];trip();break
   case 'shareTrip':sharePlan();break
   case 'live':showLive();break
   case 'liveToggle':live.toggle();showLive();break
   case 'scan':scan();break
   case 'quick':s[pick||'end']=i;chosen=true;size(2);trip();break
   case 'startRide':if(s.legs){runner.start(s.legs);ridePanel()}break
   case 'ridePanel':if(!runner.active)runner.start();ridePanel();break
   case 'voice':runner.voiceToggle();break
   case 'jump':runner.advance(i);break
   case 'confirm':runner.advance();break
   case 'pauseRide':runner.pause();rideUpdate();break
   case 'resumeRide':runner.start();break
   case 'clearRide':runner.clear();reset();size(1);results();break
   case 'timed':timed=!timed;trip(false);break
   case 'now':day=null;trip(false);break
   case 'close':onMetro();d.close();break
   case 'area':pick=null;openArea(n);break
   case 'stopping':nozomi=!nozomi;trip(false);break
   case 'speed':fast=!fast;trip();break
   case 'gps':pick=null;size(1);gps();break
   case 'save':if(favorite.has(i))favorite.delete(i);else favorite.add(i);write('railSaved',[...favorite]);b.textContent=favorite.has(i)?'★':'☆';break
   case 'saved':savedPanel();break
   case 'size':if(sy!==-1)size(d.dataset.height==='mid'?2:1);sy=0;break
   case 'toggle':if(s.m.has(n)){s.m.delete(n);if(!s.m.size)s.m=new Set(all)}else s.m.add(n)
    if(s.legs&&[s.start,s.end].every(i=>s.m.has(modeOf(i))))trip();else results();break
   case 'plus':map.zoom(1.5);break
   case 'minus':map.zoom(1/1.5);break
   case 'fit':map.fit();break
   case 'near':s.m.add(modeOf(i));
   case 'stop':size(1);if(pick){s[pick]=i;chosen=true;pick=null;size(2);trip()}else station(i);break
   case 'guide':d.close();select(n);break
   case 'line':size(1);pick=null;line(i);break
   case 'from':case 'to':chosen=true;s[a==='from'?'start':'end']=i;if(a==='from'&&s.end===i)s.end=null;size(2);trip();break
   case 'swap':[s.start,s.end]=[s.end,s.start];trip();break
   case 'plan':size(2);pick=null;trip();break
   case 'pickFrom':case 'pickTo':pick=a==='pickTo'?'end':'start';reset();results();input.focus();break
   case 'list':size(1);pick=null;reset();results();break
  }
 }
 write('mobileHome','rail')
 const shared=new URLSearchParams(location.search).get('trip')
 if(!q&&!target&&parseRoute(shared,nodes)){restorePlan(shared);return}
 if(!q&&!target&&priorRide){timed=routeKey==='kix';s.start=priorRide[0];s.end=priorRide[1];chosen=true;s.center=s.start;cityTabs();size(2);trip();return}
 if(!q&&!target&&(area!=='東京'||!mode)){openArea(area);return}
 s.center=s.start??hub('東京')
 if(s.start!=null)map.around(s.start);else map.fit()
 if(q){input.value=q;results()}else if(target)trip();else results()
}
