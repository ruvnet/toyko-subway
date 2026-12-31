import {outings,alternatives as restrictedPlanner} from './atlas.js';
import {studio} from './studio.js';
let restrictions={avoid:[],noWalk:false};
import {discovery} from './discover.js';
import {emblem,passing} from './motifs.js';
import {guides} from './guides.js';
import {locator} from './locator.js';
import {places,scene} from './places.js';
import {landmarks} from './landmarks.js';
import {icon} from './icons.js';
import {subwayMap,palette} from './map.js';
import {planner} from './routing.mjs';
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)],mobile=()=>matchMedia('(max-width:760px)').matches;
const net=await fetch('./network.json').then(r=>r.json()).catch(e=>{$('#error').hidden=false;$('#error').textContent='The map could not load. Check your connection and reload.';throw e});
const db=Object.create(null);for(let s of net.stations)for(let code of s.codes)db[code]=s;
const lines=Object.keys(net.lines);
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('tokyo2.'+k))??d}catch{return d}};
const write=(k,v)=>{try{localStorage.setItem('tokyo2.'+k,JSON.stringify(v));return true}catch{return false}};
let stats={},serial=0,request=0,revision=0,worker,pending=new Map(),fallbackRoute;
let basicGuide;
function fallback(op,args){
 if(op==='search'){let q=args[0].toLowerCase().replace(/[- ]/g,'');return net.stations.filter(s=>[s.en,s.ja,...s.codes].some(a=>a.toLowerCase().replace(/[- ]/g,'').includes(q))).sort((a,b)=>Number(b.en.toLowerCase()===q)-Number(a.en.toLowerCase()===q)).map(s=>s.id).slice(0,12)}
 fallbackRoute??=planner(net);
 if(op==='rehearsal')return import('./probe.js').then(m=>m.rehearsal(args[0]));
 if(op==='probe')return import('./probe.js').then(m=>m.probe());
 if(op==='outings')return outings(net,guides,restrictedPlanner(net,planner,args[0]),args[0]);
 if(op==='route')return args[3]?restrictedPlanner(net,planner,args[3])(...args):fallbackRoute(...args);
 if(op==='reach')return fallbackRoute.reach(args[0]);
 if(op==='discover'){
  basicGuide??=discovery(net.stations);
  return basicGuide.search(args[1],new Map(fallbackRoute.reach(args[0])))
 }
 return {};
}
async function call(op,...args){
 if(!worker)return fallback(op,args);
 try{return await new Promise((resolve,reject)=>{let id=++serial;pending.set(id,{resolve,reject});worker.postMessage({id,op,args})})}
 catch(e){console.warn(e);return fallback(op,args)}
}
try{
 worker=new Worker(new URL('worker.js',import.meta.url),{type:'module'});
 worker.onmessage=({data:{id,result,error}})=>{const f=pending.get(id);if(f){pending.delete(id);if(error)f.reject(error);else f.resolve(result)}};
 worker.onerror=e=>{worker?.terminate();worker=null;for(let f of pending.values())f.reject(e);pending.clear()};
 call('init',net).then(v=>{stats=v;if($('#about').open)about()})
}catch(e){worker=null}
const still=new URLSearchParams(location.search).has('still');
const state={autoGPS:read('autoGPS',true),station:db.G18,code:'G18',panel:'station',line:null,route:null,reach:null,collapsed:false,hidden:false,saved:new Set(read('saved',[]).filter(id=>db[id])),ja:read('ja',false),motion:!still&&read('motion',!matchMedia('(prefers-reduced-motion: reduce)').matches),walk:read('walk',true),grid:read('grid',true),labels:read('labels',true),trains:!still&&read('trains',true),sights:read('sights',true),bilingual:read('bilingual',true)};
let travel=new Map(),visitFrom=null,alternatives=null,resultsReady=Promise.resolve(),from='G18',to=null,mode='balanced',budget=20,times=[],field=null,cursor=-1,latest=[],timer,activePopup='',activeInput=null;
const tr=(en,ja)=>state.ja?ja:en;
const name=id=>tr(db[id].en,db[id].ja),other=id=>tr(db[id].ja,db[id].en);
const lineName=k=>tr(net.lines[k].en+' Line',net.lines[k].ja);
const fmt=(n,en,ja)=>state.ja?n+ja:n+' '+en+(n===1?'':'s');
const stamp=n=>tr(n+' min',n+'分');
const station=()=>state.station.id;
const panel=$('#panel'),pop=$('#popover'),searchArea=$('#searchArea');
const routeMap=subwayMap(net,db,s=>{hideFloat();if(state.panel==='route'){choose(s.id,field||(!from?'from':'to'))}else if(state.panel==='reach'&&s.id!==station())plan(station(),s.id);else select(s.id)},a=>{if(state.panel==='route')choose(a.code,field||(!from?'from':'to'));else showPlaces(a.key==='dome'?'M22b':a.id||a.code)});
const locationTools=locator({db,state,tr,name,select,render,routeMap,palette,toast:(...a)=>toast(...a),plan});
const btn=(act,ic,ttl,cls='',id='')=>'<button data-act="'+act+'" class="iconbtn '+cls+'" data-id="'+id+'" title="'+ttl+'" aria-label="'+ttl+'">'+icon(ic)+'</button>';
const tag=code=>'<span class="tag" style="--clr:'+palette[code[0]]+'">'+code+'</span>';
const disc=k=>'<span class="disc" style="--clr:'+palette[k]+'">'+k+'</span>';
const row=(id,act='select',caption='',codes=db[id].codes)=>'<button class="row" data-act="'+act+'" data-id="'+id+'"><span class="rowname"><strong>'+name(id)+'</strong><small>'+(caption||other(id))+'</small></span><span class="tags">'+codes.map(tag).join('')+'</span></button>';
const heading=(title,back='back')=>'<div class="heading">'+btn(back,'back',tr('Go back','戻る'))+'<h2>'+title+'</h2>'+btn('close','close',tr('Close','閉じる'))+'</div>';
const caption=()=>tr('Estimates use 2 min per stop, 4 min per transfer and 6 min per walking link. Waiting time and disruptions are excluded.','1駅2分、乗換4分、徒歩連絡6分で計算。待ち時間や遅延は含みません。');
const toast=s=>{clearTimeout(timer);$('#toast').textContent=s;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,2600)};
function clock(){
 $('#clock').innerHTML='<span>'+tr('Tokyo','東京')+'</span> '+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(Date.now())+' <small>JST</small>'
}
setInterval(clock,10000);
function applyMotion(){
 document.body.classList.toggle('animate',state.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
}
const txButton=()=>'<button class="txOpen" data-act="transit">'+tr('JR East · JR West + Bus','JR東日本・西日本 ＋ 都バス')+'</button>';
const railMenu=$('#railMenu');
function openRail(){
 const group=(keys,title)=>'<h3>'+title+'</h3><div class="railGrid">'+keys.map(k=>'<button data-act="railChoice" data-id="'+k+'" aria-pressed="'+(k===state.line)+'">'+disc(k)+tr(net.lines[k].en,net.lines[k].ja)+'</button>').join('')+'</div>';
 railMenu.innerHTML='<div class="heading"><h2 id="railTitle">'+tr('Subway lines','地下鉄路線')+'</h2>'+btn('railClose','close',tr('Close','閉じる'))+'</div><div class="sheet">'+txButton()+shibuyaLink()+group(lines.filter(k=>!'AISE'.includes(k)),tr('Tokyo Metro','東京メトロ'))+group(lines.filter(k=>'AISE'.includes(k)),tr('Toei Subway','都営地下鉄'))+'<button class="wide" data-act="railChoice" data-id="all">'+icon('full',18)+tr('Show all lines','全路線を表示')+'</button></div>';
 railMenu.showModal();railMenu.scrollTop=0
}
railMenu.onclick=e=>{if(e.target===railMenu)railMenu.close()};
function topbar(){
 $('main>.txOpen').textContent=tr('JR East · West + Bus','JR東日本・西日本 ＋ バス');
 applyMotion();
 let tab=['route','saved','places'].includes(state.panel)?state.panel:state.line&&mobile()?'rail':'explore';
 $('nav').innerHTML=[['explore',tr('Explore','探索')],['route',tr('Plan route','経路検索')],['rail',tr('Lines','路線')],['places',tr('City guide','街ガイド')],['saved',tr('Saved','保存済み')]].map(([a,label])=>'<button data-act="'+a+'" aria-label="'+label+'" title="'+label+'" aria-current="'+(a===tab?'page':'false')+'">'+icon(a==='rail'?'train':a)+'<span>'+label+'</span></button>').join('');
 $('#language').innerHTML=icon('globe',17)+' '+tr('EN','日本語')+' '+icon('down',15);
 $('#info').innerHTML=icon('info',20);clock();
 $('#lines').innerHTML='<button class="all '+(!state.line?'selected':'')+'" data-act="all">'+tr('All lines','全路線')+'</button><i></i>'+lines.map(k=>(k==='A'?'<i></i>':'')+'<button data-act="line" data-id="'+k+'" class="linebtn" aria-label="'+lineName(k)+'" aria-pressed="'+(k===state.line)+'" title="'+lineName(k)+'">'+disc(k)+'</button>').join('');
 $('#controls').innerHTML='<div>'+btn('layers','layers',tr('Map settings','地図設定'))+'</div><div>'+btn('in','plus',tr('Zoom in','拡大'))+btn('out','minus',tr('Zoom out','縮小'))+btn('fit','full',tr('Fit network','全体表示'))+'</div><div>'+btn('center','target',tr('Center selection','選択位置へ'))+'</div>';
 document.documentElement.lang=state.ja?'ja':'en'
}
function searchBox(){
 searchArea.innerHTML='<div class="searchBox">'+icon('search',21)+'<input maxlength="60" id="query" autocomplete="off" spellcheck="false" aria-label="'+tr('Search stations','駅名を検索')+'" data-field="lookup" placeholder="'+tr('Station, code or place','駅名・番号・スポット')+'"><kbd>/</kbd><button class="locate" data-act="locateMe" aria-label="'+tr('Find my station','現在駅を探す')+'">'+icon('gps',17)+'<span>'+(state.anchor?state.anchor.code:state.nearby||tr('Locate','現在地'))+'</span></button></div><div class="results" hidden></div>';
 searchArea.hidden=state.panel==='route';
}
const shibuyaLink=()=>'<a class="shibuyaLink" href="shibuya/view.html"><b>3D</b>'+tr('Explore Shibuya Crossing','渋谷スクランブル交差点')+'</a>'
function details(){
 const s=state.station,id=s.id,yes=state.saved.has(id),sceneName=scene(s);
 panel.style.setProperty('--scene','url('+sceneName+'.svg)');
 panel.style.setProperty('--station',palette[state.code[0]]);
 const badge='<span class="stationSign" aria-hidden="true"><b>'+state.code.replace(/\d/g,'')+'</b><strong>'+state.code.slice(-2)+'</strong></span>';
 let out='<div class="panorama"><img alt="" src="'+sceneName+'.svg">'+passing+btn('close','close',tr('Close station','駅情報を閉じる'),'imgClose')+'</div>'+
 '<div class="stationBody"><div class="nameLine"><span class="miniScene">'+passing+'</span>'+badge+'<div><h1>'+name(id)+'</h1><p lang="'+tr('ja','en')+'">'+other(id)+'<span class="quickLine">'+lineName(state.code[0])+'</span></p></div>'+btn('save','saved',yes?tr('Remove bookmark','保存を解除'):tr('Save station','駅を保存'),yes?'book on':'book',id)+'</div>'+
 '<div class="stationLines">'+s.codes.map(c=>'<button data-act="line" data-id="'+c[0]+'">'+tag(c)+lineName(c[0])+icon('next',15)+'</button>').join('')+'</div>'+
 (id==='G01'?shibuyaLink():'')+nearby(s)+'<button class="facility" data-lab="access">'+icon('map',16)+tr('Exits, elevators & service','出口・エレベーター・運行情報')+icon('next',15)+'</button>'+
 '<div class="actions"><button class="primary" data-act="route">'+icon('route')+tr('Plan route','経路検索')+'</button><button data-act="reach">'+icon('time',18)+tr('Travel time','到達圏')+'</button></div>'+
 (visitFrom&&visitFrom!==station()?'<button class="origin" data-act="fromvisit">'+icon('route',17)+tr('Route from ','出発駅 ')+name(visitFrom)+'</button>':'')+'</div>';
 const links=net.walk.flatMap(([a,b])=>db[a]===s?[b]:db[b]===s?[a]:[]);
 const around=new Map();
 for(const {a,b} of net.edges){if(db[a]!==s&&db[b]!==s)continue;let z=db[a]===s?b:a;const key=db[z].id;if(!around.has(key))around.set(key,[]);around.get(key).push(z)}
 out+='<div class="adjacent"><h3>'+tr('Adjacent stations','隣の駅')+'</h3>'+Array.from(around,([k,codes])=>'<button class="neighbor" data-act="select" data-id="'+codes[0]+'"><span class="tags">'+codes.map(tag).join('')+'</span><span class="rowname"><strong>'+name(k)+'</strong><small>'+other(k)+'</small></span>'+icon('next',16)+'</button>').join('')+'</div>';
 if(links.length)out+='<div class="adjacent"><h3>'+tr('Walking links','徒歩連絡')+'</h3>'+links.map(c=>row(c)).join('')+'</div>';
 return out
}
function lineSheet(){
 const k=state.line,seq=net.stations.flatMap(s=>s.codes).filter(c=>c[0]===k).sort();
 let main=seq.filter(c=>!c.startsWith('Mb')),branch=seq.filter(c=>c.startsWith('Mb'));
 const listing=ids=>ids.map(c=>'<button class="stop" data-act="select" data-id="'+c+'">'+tag(c)+'<span class="rowname"><strong>'+name(c)+'</strong><small>'+other(c)+'</small></span><span class="tags">'+db[c].codes.filter(i=>i!==c).map(i=>disc(i[0])).join('')+'</span></button>').join('');
 if(k==='E')main=['E28',...main];
 return heading(disc(k)+lineName(k))+'<div class="sheet"><p class="muted">'+('AISE'.includes(k)?tr('Toei Subway','都営地下鉄'):tr('Tokyo Metro','東京メトロ'))+' · '+fmt(seq.length,'station','駅')+'</p><div class="stoplist">'+listing(main)+(branch.length?'<h3>'+tr('Branch from Nakano-sakaue','中野坂上から分岐')+'</h3>'+listing(branch.reverse()):'')+'</div></div>';
}
function fieldLine(side,id){
 const label=side==='from'?tr('From','出発'):tr('To','到着');
 return '<label class="fieldrow '+side+'"><b></b><span>'+label+'</span><input data-field="'+side+'" maxlength="60" aria-label="'+label+'" value="'+(id?name(id):'')+'" placeholder="'+tr('Choose station','駅を選択')+'" autocomplete="off" spellcheck="false"></label>'
}
function directions(){
 let out=heading(tr('Plan route','経路検索')+'<button data-act="locateMe" class="rideToggle" aria-label="'+tr('Find my station','現在駅を探す')+'">'+icon('gps',16)+tr('Locate','現在地')+'</button>')+'<div class="sheet"><div class="routeEntry">'+fieldLine('from',from)+fieldLine('to',to)+btn('swap','swap',tr('Swap stations','入れ替え'))+'</div>'+txButton()+'<div id="suggest" class="results" hidden></div><div class="modes">'+[['balanced',tr('Quickest','時間順')],['transfers',tr('Fewest transfers','乗換順')],['stops',tr('Fewest stops','駅数順')]].map(([k,s])=>'<button title="'+({balanced:'Least estimated time',stops:'Fewest stops',transfers:'Fewest transfers'}[k])+'" data-act="mode" data-id="'+k+'" aria-pressed="'+(mode===k)+'"><span>'+s+'</span>'+(state.route&&alternatives?'<small>'+stamp(alternatives[k].minutes)+'</small>':'')+'</button>').join('')+'</div>';
 const r=state.route;
 if(restrictions.avoid.length||restrictions.noWalk)out+='<button class="wide" data-act="unrestrict">'+tr('Clear limits','制限を解除')+' · '+restrictions.avoid.join(' ')+(restrictions.noWalk?tr(' No walking links',' 徒歩連絡なし'):'')+'</button>';
 if(!r&&from&&to)return out+'<p class="note">'+tr('No route with these limits.','条件に合う経路がありません。')+'</p></div>';
 if(!r){
  const picks=[...new Set([...state.saved,'G01','G19','M08','G09','M17','G16','G18'])].filter(k=>k!==from&&k!==to).slice(0,6);
  return out+'<h3>'+tr('Choose on map or search','地図または検索で選択')+'</h3>'+picks.map(k=>row(k,'pick')).join('')+'</div>'
 }
 out+='<div class="triphead"><div><h2>≈ '+stamp(r.minutes)+'</h2><small>'+fmt(r.stops,'stop','駅')+' · '+fmt(r.transfers,'transfer','回乗換')+'</small></div>'+'<div class="tripTools"><button data-act="locateMe" class="rideToggle">'+icon('gps',17)+tr('Ride','乗車')+'</button>'+btn('share','share',tr('Copy route link','経路のリンクをコピー'),'book')+'</div></div>';
 if(db[to]?.id==='G01'||db[from]?.id==='G01')out+=shibuyaLink();
 out+='<button class="facility" data-lab="desk">'+icon('pulse',16)+tr('Ride desk · Alerts, fares & airports','乗車設定・運賃・空港')+'</button>';
 out+='<button class="facility" data-lab="access" >'+icon('layers',16)+tr('Service & alternative routes','運行情報・迂回経路')+icon('next',15)+'</button>';
 const changes=r.legs.slice(1).map(l=>db[l.codes[0]].id);
 const nativeIds=r.legs.flatMap(l=>l.codes.map(k=>db[k].id)).filter((k,i,a)=>k!==a[i-1]);
 out+='<details class="native"><summary>'+tr('iPhone companion · Preview','iPhone連携・試験版')+'</summary><p class="note">'+tr('Requires the separate iOS prototype. Sends only station and transfer IDs.','別途iOS試験アプリが必要。駅順のみ共有。')+'</p><a href="tokyoride://trip?stops='+nativeIds.join(',')+'&amp;changes='+changes.join(',')+'">'+tr('Open in Tokyo Ride','Tokyo Rideで開く')+'</a></details>';
 for(const leg of r.legs){
  const {codes,line:k}=leg;
  if(leg.kind==='walk'){out+='<div class="walk">'+icon('walk')+'<span>'+tr('Walk to ','徒歩で ')+name(codes[1])+' · '+stamp(leg.minutes)+'</span></div>';continue}
  if(leg.changeMinutes)out+='<div class="walk">'+icon('swap',16)+tr('Change trains','乗り換え')+' · '+stamp(leg.changeMinutes)+'</div>';
  out+='<div class="leg" style="--clr:'+palette[k]+'"><div class="legtop">'+disc(k)+'<div><strong>'+lineName(k)+'</strong><small>'+tr('Toward ','方面 ')+name(leg.toward)+'</small></div></div><div class="tripstops">';
  function journeyPoint(code){return '<button class="point" data-act="locate" data-id="'+code+'">'+name(code)+' '+tag(code)+'</button>'}
  out+=journeyPoint(codes[0])+(codes.length>2?'<details><summary>'+fmt(codes.length-1,'stop','駅')+' · '+stamp(leg.minutes)+'</summary>'+codes.slice(1,-1).map(journeyPoint).join('')+'</details>':'<small>'+fmt(1,'stop','駅')+' · '+stamp(leg.minutes)+'</small>')+journeyPoint(codes.at(-1))+'</div></div>'
 }
 return out+'<p class="note">'+caption()+'</p><button class="wide" data-act="fittrip">'+icon('full')+tr('Show whole route','経路全体を表示')+'</button></div>'
}
function reachSheet(){
 const within=times.filter(([id,t])=>t<=budget&&id!==station());
 state.reach=new Set([station(),...within.map(a=>a[0])]);
 return heading(tr('Travel time','到達圏'))+'<div class="sheet"><h2>'+tr('From ','出発駅 ')+name(station())+'</h2><div class="modes">'+[10,20,30,45,60].map(n=>'<button data-act="budget" data-id="'+n+'" aria-pressed="'+(budget===n)+'">'+n+'</button>').join('')+'</div><h3>'+fmt(within.length,'station','駅')+tr(' within ','、')+stamp(budget)+tr('','以内')+'</h3><p class="note">'+caption()+'</p>'+within.map(([id,t])=>row(id,'journey','≈ '+stamp(t))).join('')+'</div>'
}
const cats={all:['All','すべて'],food:['Food','グルメ','#ffac73'],history:['History','歴史','#ff92a5'],culture:['Culture','文化','#c4a1ff'],parks:['Parks','公園','#62e0b2'],shops:['Shops','買い物','#f8d572'],views:['Views','眺望','#81d7ff']};
let category='all',query='',picked=null,guideScroll=0;
const bookmarks=new Set(read('savedPlaces',[]));
const guideName=p=>tr(p.en,p.ja);
const link=(href,label)=>'<a href="'+href+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>';
function localLinks(id){
 return '<div class="localLinks">'+[['Restaurants','飲食店'],['Cafés','カフェ'],['Attractions','観光スポット']].map(([en,ja])=>link('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(db[id].ja+'駅 東京 周辺 '+ja),tr(en,ja))).join('')+'</div>'
}
function nearby(s){
 const p=guides.find(p=>db[p.code]===s);
 return '<button class="nearby" data-act="'+(p?'poi':'places')+'" data-id="'+(p?.id||'')+'">'+icon('places',21)+'<strong>'+(p?guideName(p):tr('Explore Tokyo','東京を探索'))+'</strong><small>'+tr('City guide','街ガイド')+'</small></button>'+localLinks(s.id)
}
function guideRow(p,i){
 const t=travel.get(db[p.code].id),c=cats[p.c[0]],art=places.find(a=>(a.key==='dome'?'M22b':a.code)===p.id);
 return '<button class="guideRow" data-act="poi" data-id="'+p.id+'" style="--tone:'+c[2]+'"><b>'+(i==null?'♥':i+1)+'</b><span>'+guideName(p)+'<small>'+name(p.code)+' · '+tr(...c)+'</small></span>'+(art?'<img alt="" src="'+landmarks[art.key]+'">':emblem(p.c[0]))+(i==null?'':'<em>'+(t?'≈ '+stamp(t):tr('Here','出発駅'))+'</em>')+icon('next',15)+'</button>'
}
const byPlace=new Map(guides.map(p=>[p.id,p]));
let guideMatch=null,guideSeq=0;
async function matchPlaces(){
 const seq=++guideSeq,origin=station(),value=query.trim();
 const result=value?await call('discover',origin,value):null;
 if(seq!==guideSeq||origin!==station()||value!==query.trim()||state.panel!=='places'||picked)return;
 guideMatch=result;
 const box=$('#guideRows');if(!box)return;
 box.innerHTML=guideRows();routeMap.update(state);fitGuide()
}
function guideRows(){
 const options=guideMatch?guideMatch.hits.map(id=>byPlace.get(id)):guides.slice().sort((a,b)=>travel.get(db[a.code].id)-travel.get(db[b.code].id));
 state.pins=options.filter(p=>category==='all'||p.c.includes(category));
 const limit=guideMatch?.limit,cap=limit==null?'':' ≤ '+stamp(limit);
 return '<div class="guideCount" aria-live="polite">'+tr(fmt(state.pins.length,'place','件')+' · Subway only',state.pins.length+'件 · 地下鉄のみ')+cap+'</div>'+ (state.pins.map(guideRow).join('')||'<button class="wide" data-act="places">'+tr('No matches · Show all','該当なし · すべて表示')+'</button>')
}
function placesSheet(){
 if(picked)return guideDetail(picked);
 return heading(tr('Tokyo city guide','東京街ガイド'))+'<div class="sheet cityGuide"><div class="fromHere">'+icon('time',18)+tr('From ','出発駅　')+'<strong>'+name(station())+'</strong></div><input type="search" id="placeQ" maxlength="90" aria-label="'+tr('Search places','スポット検索')+'" placeholder="'+tr('Try sushi within 25 min','例：寿司25分以内')+'"><div class="categories">'+Object.entries(cats).map(([k,c])=>'<button data-act="category" data-id="'+k+'" aria-pressed="'+(category===k)+'">'+tr(...c)+'</button>').join('')+'</div><div id="guideRows">'+guideRows()+'</div></div>'
}
function guideDetail(p){
 state.pins=[p];
 const id=db[p.code].id,t=travel.get(id),saved=bookmarks.has(p.id),extra=p.id==='Y22';
 const target=({Z11:'清澄白河駅 カフェ',T12:'深川不動堂',E12:'両国国技館',H04:'森美術館',G02:'表参道ヒルズ',G13:'かんだやぶそば'})[p.id]||p.ja;
 const dir='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(db[id].ja+'駅 東京')+'&destination='+encodeURIComponent(target+' 東京')+'&travelmode='+(extra?'transit':'walking');
 return heading(tr('City guide','街ガイド'),'guideBack')+'<div class="sheet guideDetail"><div class="guideHero" style="background-image:linear-gradient(0deg,#121c32,transparent),url('+scene(db[id])+'.svg)">'+passing+p.c.map(c=>'<span style="color:'+cats[c][2]+'">'+tr(...cats[c])+'</span>').join('')+'</div><div class="nameLine"><h2>'+guideName(p)+'</h2>'+btn('savePoi','saved',saved?tr('Unsave place','保存解除'):tr('Save place','保存する'),saved?'book on':'book',p.id)+'</div><small>'+tr(p.ja,p.en)+'</small><p>'+tr(p.story,p.jstory)+'</p><div class="guideTip">'+tr(p.tip,p.jtip)+'</div><div class="guideCount">'+tr('Visit ≈ ','滞在目安 ')+stamp(p.m)+' · '+tr('Travel excluded','移動別')+'</div><button class="wide" data-act="'+(t?'journey':'visit')+'" data-id="'+id+'">'+tag(p.code)+' '+(t?name(station())+' → ':'')+name(id)+(t?' ≈ '+stamp(t):tr(' station','駅'))+'</button><p class="note">'+tr('Subway only. Check opening days before visiting.','地下鉄区間のみ。休業日をご確認ください。')+'</p><div class="localLinks">'+link(dir,extra?tr('Next connection','乗り継ぎ'):tr('Walking map','徒歩ルート'))+link(p.url,tr('Visitor guide','観光情報'))+'</div>'+localLinks(id)+'<div class="guideCount">'+tr('Nearby by station location','駅の位置が近いスポット')+'</div>'+guides.filter(a=>a!==p).sort((a,b)=>distance(a)-distance(b)).slice(0,3).map(a=>guideRow(a,null).replace('♥','›')).join('')+'</div>';
 function distance(a){return Math.hypot(a.center[0]-p.center[0],.812*(a.center[1]-p.center[1]))}
}
function fitGuide(){
 if(picked)routeMap.focus(db[picked.code]);
 else if(state.pins.length===1)routeMap.focus(db[state.pins[0].code]);
 else if(state.pins.length)routeMap.autoFit(state.pins.map(p=>p.code),true,mobile()?20:54)
}
async function showPlaces(key='',filter='all'){
 if(state.panel!=='places'||!key){category=Object.hasOwn(cats,filter)?filter:'all';query='';guideMatch=null;guideSeq++;guideScroll=0}
 else if(!picked)guideScroll=panel.querySelector('.scroll').scrollTop;
 picked=guides.find(p=>p.id===key);
 page('places');const token=revision;
 const list=await call('reach',station());
 if(token!==revision)return;
 travel=new Map(list);render();fitGuide()
}
function visit(k){
 const a=station();
 page('station');state.station=db[k];state.code=k;visitFrom=a===station()?null:a;
 if(mobile())state.collapsed=false;
 render();routeMap.focus(state.station)
}
function savedSheet(){
 const all=[...state.saved];
 const pins=guides.filter(p=>bookmarks.has(p.id));
 return heading(tr('Saved','保存済み'))+'<div class="sheet">'+pins.map(p=>guideRow(p,null)).join('')+(all.length||pins.length?all.map(k=>'<div class="savedItem">'+row(k)+btn('save','saved',tr('Remove bookmark','保存を解除'),'on',k)+'</div>').join(''):'<div class="empty">'+icon('saved',36)+'<h2>'+tr('Keep stations handy','よく使う駅を保存')+'</h2><p>'+tr('Select the bookmark on a station to save it on this device.','駅のブックマークを押すと、この端末に保存されます。')+'</p><button class="wide" data-act="explore">'+tr('Explore stations','駅を探索')+'</button></div>')+'</div>'
}
function render(){
 hideFloat();topbar();searchBox();
 let sheet=state.panel;
 panel.className=sheet+(state.collapsed?' collapsed':'');
 panel.hidden=sheet==='empty';
 let content=({station:details,route:directions,saved:savedSheet,places:placesSheet,line:lineSheet,reach:reachSheet,empty:()=>''})[sheet]();
 panel.dataset.view=sheet==='places'&&picked?'detail':sheet;
 panel.innerHTML='<button class="grip" data-act="toggle" aria-expanded="'+(!state.collapsed)+'" aria-label="'+tr('Toggle station sheet','パネルを切り替え')+'"><i></i></button><div class="scroll">'+content+'</div>';
 if($('#placeQ')){
  const input=$('#placeQ');input.value=query;
  if(mobile()){
   searchArea.innerHTML='<div class="searchBox">'+icon('search',21)+'</div>';
   searchArea.firstElementChild.append(input);
   searchArea.firstElementChild.insertAdjacentHTML('beforeend',btn('clearPlaces','close',tr('Clear search','検索を消去')))
  }
 }
 const key=[panel.dataset.view,state.code,state.line,category,picked?.id,state.ja].join(':');
 if(state.motion&&key!==panel.dataset.key&& !matchMedia('(prefers-reduced-motion: reduce)').matches){
  panel.querySelector('.scroll').animate?.([{opacity:.5,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:285,easing:'cubic-bezier(.2,.8,.2,1)'})
 }
 panel.dataset.key=key;
 document.body.classList.toggle('noPanel',panel.hidden);document.body.classList.toggle('mini',state.collapsed);document.body.classList.toggle('isroute',sheet==='route');
 locationTools.refresh();routeMap.update(state);syncLink()
}
function page(p){revision++;visitFrom=null;state.panel=p;state.collapsed=mobile()&&p==='station';state.reach=null;state.route=null;state.line=null;field=null}
function select(k,zoom=true){
 if(!db[k])return;page('station');state.station=db[k];state.code=k;render();if(zoom)routeMap.focus(db[k])
}
function linePage(k){
 if(k===state.line){select(station(),false);return}
 page('line');state.line=k;render();routeMap.autoFit(net.stations.filter(s=>s.codes.some(c=>c[0]===k)).map(s=>s.id),true,mobile()?26:62);
}
async function plan(a,b,opts){
 if(opts)restrictions=opts;else if(state.panel!=='route'||a!==from||b!==to)restrictions={avoid:[],noWalk:false};
 page('route');from=a?db[a].id:null;to=b?db[b].id:null;
 if(from&&to&&db[from]===db[to]){to=null;toast(tr('Choose a different destination','別の到着駅を選択してください'))}
 let ver=revision;
 if(from&&to){
  const modes=['balanced','transfers','stops'];
  const trips=await Promise.all(modes.map(pref=>call('route',from,to,pref,restrictions)));
  if(ver!==revision)return;
  alternatives=Object.fromEntries(modes.map((m,i)=>[m,trips[i]]));state.route=alternatives[mode]
 }else alternatives=null;
 render();if(state.route)fitTrip();else {field=from?'to':'from';if(mobile()&&(from||to))routeMap.focus(db[from||to])}
}
function fitTrip(){if(state.route)routeMap.autoFit(state.route.legs.flatMap(l=>l.codes),true,mobile()?36:93)}
async function reachable(){
 page('reach');let ver=revision;let r=await call('reach',station());if(ver!==revision)return;times=r;render();routeMap.autoFit([...state.reach],true,mobile()?25:54)
}
function choose(k,fld){
 const id=db[k].id;
 if(fld==='from')plan(id,to);else if(fld==='to')plan(from,id);else select(k);
}
function save(k){
 const id=db[k].id;if(state.saved.has(id))state.saved.delete(id);else state.saved.add(id);
 const stored=write('saved',[...state.saved]);let y=panel.querySelector('.scroll')?.scrollTop||0;
 render();panel.querySelector('.scroll').scrollTop=y;
 toast(!stored?tr('Only saved for this session','このセッションのみ保存'):state.saved.has(id)?tr('Station saved','保存しました'):tr('Bookmark removed','保存を解除しました'))
}
function syncLink(){
 const hash=state.panel==='places'?'sights='+station()+(category==='all'?'':'&category='+category)+(picked?'&poi='+picked.id:''):state.route?'route='+[from,to,mode].join(','):state.line?'line='+state.line:'station='+state.code;
 history.replaceState(null,'','#'+hash)
}
function hideFloat(){
 pop.hidden=true;activePopup='';
 $$('.results').forEach(n=>n.hidden=true);activeInput=null;request++;
}
const directStations=new Set(net.stations.flatMap(s=>[s.en,s.ja,...s.codes]).map(k=>k.toLowerCase()));
async function suggestions(input){
 const q=input.value.trim(),side=input.dataset.field,box=side==='lookup'?$('#searchArea .results'):$('#suggest');
 if(side!=='lookup')field=side;
 activeInput=input;const seq=++request;cursor=-1;latest=[];
 const lookup=side==='lookup'&&q.length>=2&&!directStations.has(q.toLowerCase());
 const [ids,found]=await Promise.all([
  q?call('search',q):[...new Set([...state.saved,'G01','M08','G09','G16','G19','M17'])].slice(0,6),
  lookup?call('discover',station(),q):null
 ]);
 if(seq!==request||!input.isConnected)return;
 const hits=found?.hits.slice(0,4)||[];
 const matches=found?.limit!=null?[]:hits.length?ids.filter(id=>[db[id].en,db[id].ja,...db[id].codes].some(s=>s.toLowerCase().includes(q.toLowerCase()))):ids;
 const stationRows=matches.length?'<h3>'+tr(q?'Stations':'Quick access',q?'検索結果':'クイックアクセス')+'</h3>'+matches.map(id=>row(id,'result')).join(''):'';
 const placeRows=hits.length?'<h3>'+tr('Places from ','出発駅 ')+name(station())+tr(' · Subway only',' · 地下鉄のみ')+'</h3>'+hits.map((id,i)=>{
  const p=byPlace.get(id);
  return '<button class="row placeResult" data-act="poi" data-id="'+p.id+'">'+emblem(p.c[0])+'<span class="rowname"><strong>'+guideName(p)+'</strong><small>'+name(p.code)+' · '+(found.times[i]?'≈ '+stamp(found.times[i]):tr('Here','出発駅'))+'</small></span>'+tag(p.code)+'</button>'
 }).join(''):'';
 latest=[...matches,...hits.map(id=>'poi:'+id)];
 box.innerHTML=(q?txButton():'')+stationRows+placeRows+(latest.length?'':'<p class="note">'+(found?.limit!=null?tr('No places within this subway time. Try more minutes.','該当なし。時間を長くしてみてください。'):tr('No matches. Try a station name or code.','駅名や駅番号を入力してください。'))+'</p>');
 box.hidden=false;box.scrollTop=0;
}
function settings(key){
 if(activePopup===key){hideFloat();return}hideFloat();activePopup=key;
 pop.hidden=false;pop.className=key;
 if(key==='language'){pop.innerHTML='<button data-act="english" aria-pressed="'+!state.ja+'">English</button><button data-act="japanese" aria-pressed="'+state.ja+'">日本語</button>';return}
 pop.innerHTML='<h3>'+tr('Map settings','地図設定')+'</h3>'+[['autoGPS','Automatic GPS','自動測位'],['labels','Station labels','駅名'],['bilingual','Bilingual at high zoom','拡大時に日英表示'],['walk','Walking links','徒歩連絡'],['grid','City texture','街の地模様'],['sights','Landmarks','名所'],['trains','Illustrative trains','列車イラスト'],['motion','Motion','アニメーション']].map(([k,en,ja])=>'<button role="switch" aria-checked="'+state[k]+'" data-act="setting" data-id="'+k+'">'+tr(en,ja)+'<i></i></button>').join('')+'<a style="display:block;padding:10px;color:#82d9ff" target="_blank" rel="noopener" href="./TokyoSubway.svg">'+tr('Full map · all 13 lines ↗','全13路線図 ↗')+'</a><button data-act="info">'+tr('About this map','地図について')+icon('info',17)+'</button>'
}
function about(){
 let dialog=$('#about');
 dialog.innerHTML='<div class="heading"><h2>'+tr('About this map','地図について')+'</h2>'+btn('dismiss','close',tr('Close','閉じる'))+'</div><div class="sheet"><p>'+tr('The schematic covers 13 subway lines, 216 named stations and 291 station codes. JR and other railways are excluded. The starting station is Tawaramachi, G18.','東京メトロと都営地下鉄の全13路線、216駅名、291駅番号を収録。JR・私鉄は対象外です。初期位置は田原町駅です。')+'</p><p>'+caption()+'</p><p>'+tr('Dots with white centers mark interchanges. Dotted paths link differently named stations on foot. Some transfers require leaving the station. The city artwork and trains are illustrative. Use the route preview to scrub through a trip. Check current schedules before you travel.','白丸は乗換駅、点線は駅名の異なる駅の徒歩連絡です。一部乗換は地上経由です。街並みと列車はイメージです。プレビューで経路を確認できます。時刻表をご確認ください。')+'</p><p class="note">'+tr('Locate matches your device position to nearby subway tracks. It cannot identify a platform or depth. Scanning reads one code locally. In Ride mode, Track combines motion and device location. Blue marks a check in and amber indicates an estimate. Confidence is a signal score, not a probability. Keep the tab visible. Check station signs before getting off.','位置情報から近くの駅を検索します。ホームや深さは測定できません。駅番号は端末内で読み取ります。追跡は端末の位置情報と動きから推定します。青は確認駅、黄は推定位置。信頼度は確率ではありません。駅名標をご確認ください。')+'</p><div class="credits"><a href="https://www.tokyometro.jp/en/subwaymap/index.html" target="_blank" rel="noopener">Tokyo Metro</a><a href="https://www.kotsu.metro.tokyo.jp/eng/maps/" target="_blank" rel="noopener">Toei Subway</a><a href="TokyoSubway.svg" download>'+tr('Download SVG','SVGを保存')+'</a></div><p class="note">'+tr('Station positions adapted from Japan MLIT railway data, 2025.','国土交通省「国土数値情報（鉄道データ、2025年度）」を加工して作成。')+' <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">N02</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · <a href="ocr/NOTICE.txt" target="_blank" rel="noopener">OCR</a></p><h3>'+tr('On this device','端末内処理')+'</h3>'+[['RuVector WASM',stats.vectors?stats.vectors+' + '+(stats.terms||0)+' '+tr('terms','語'):'Text search'],['RVLite',stats.triples?stats.triples+' '+tr('triples','トリプル'):'Local graph'],['ruv-FANN',stats.neural||'Lexical ranking']].map(([a,b])=>'<div class="stat">'+a+'<span>'+b+'</span></div>').join('')+'<p class="note">'+tr('Search and routing run locally. Tap a station, drag to move, or pinch to zoom. Press / to search and Esc to close.','検索と経路計算は端末内で行います。駅をタップ、ドラッグで移動、ピンチで拡大できます。')+'</p></div>';
 if(!dialog.open)dialog.showModal()
}
function events(){
 const dock=$('#lines');
 dock.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')routeMap.peek(e.target.closest('.linebtn')?.dataset.id||null)});
 dock.addEventListener('pointerleave',()=>routeMap.peek(null));
 dock.addEventListener('focusin',e=>routeMap.peek(e.target.closest('.linebtn')?.dataset.id||null));
 dock.addEventListener('focusout',()=>routeMap.peek(null));
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b){if(mobile()&&state.collapsed&&e.target.closest('.nameLine'))panel.querySelector('.grip').click();return}
  const {act:a,id:k}=b.dataset,txQuery=activeInput?.value||'';
  if(a==='result'){let f=activeInput?.dataset.field||'lookup';hideFloat();choose(k,f);return}
  if(a==='language'||a==='layers'){settings(a);return}
  if(a==='setting'){state[k]=!state[k];write(k,state[k]);if(k==='autoGPS')locationTools.auto(true);applyMotion();routeMap.update(state);b.setAttribute('aria-checked',state[k]);return}
  hideFloat();
  switch(a){
   case 'transit':{
    railMenu.close()
    const q=b.closest('.results')?txQuery:''
    const mod=await import('./transit.js')
    if($('#transit'))return
    mod.transit({ja:state.ja,read,write,state,region:initialRegion||read('area','東京'),onMetro:()=>write('mobileHome','metro'),origin:state.panel==='route'?from:station(),target:state.panel==='route'&&!q?to:null,q,select});initialRegion=null
    break
   }
   case 'rail':openRail();break;
   case 'railClose':railMenu.close();break;
   case 'railChoice':railMenu.close();if(k==='all'){page('empty');render()}else if(k!==state.line)linePage(k);break;
   case 'english':case 'japanese':state.ja=a==='japanese';write('ja',state.ja);render();break;
   case 'home':mode='balanced';select('G18',false);routeMap.home();break;
   case 'explore':case 'back':select(state.code,false);routeMap.focus(state.station);break;
   case 'places':showPlaces();break;
   case 'clearPlaces':{
    const q=$('#placeQ');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));q.focus();break
   }
   case 'poi':showPlaces(k);break;
   case 'category':category=k;render();fitGuide();break;
   case 'guideBack':picked=null;render();panel.querySelector('.scroll').scrollTop=guideScroll;fitGuide();if(query)matchPlaces();break;
   case 'savePoi':{
    const y=panel.querySelector('.scroll').scrollTop;
    if(bookmarks.has(k))bookmarks.delete(k);else bookmarks.add(k);
    write('savedPlaces',[...bookmarks]);render();panel.querySelector('.scroll').scrollTop=y;break
   }
   case 'visit':visit(k);break;
   case 'fromvisit':plan(visitFrom,station());break;
   case 'saved':page('saved');render();break;
   case 'select':select(k);break;
   case 'save':save(k);break;
   case 'route':plan(station(),null);break;
   case 'pick':choose(k,field||(!from?'from':'to'));break;
   case 'mode':mode=k;plan(from,to);break;
   case 'swap':plan(to,from);break;
   case 'line':linePage(k);break;
   case 'all':page('empty');render();break;
   case 'in':routeMap.zoom(1.36);break;
   case 'out':routeMap.zoom(1/1.36);break;
   case 'fit':routeMap.fit(undefined,true,mobile()?16:38);break;
   case 'fittrip':fitTrip();break;
   case 'center':if(state.route)routeMap.fit(state.route.legs.flatMap(l=>l.codes),true,mobile()?36:93);else if(state.line)routeMap.fit(net.stations.filter(s=>s.codes.some(c=>c[0]===state.line)).map(s=>s.id));else routeMap.focus(state.station);break;
   case 'locate':routeMap.focus(db[k]);break;
   case 'journey':plan(station(),k);break;
   case 'unrestrict':plan(from,to,{avoid:[],noWalk:false});break;
   case 'budget':budget=Number(k);case 'reach':reachable();break;
   case 'close':page('empty');render();break;
   case 'toggle':state.collapsed=!state.collapsed;panel.classList.toggle('collapsed',state.collapsed);panel.querySelector('.grip').setAttribute('aria-expanded',String(!state.collapsed));
   panel.querySelector('.scroll').scrollTop=0;
   if(document.body.classList.contains('animate')&&!state.collapsed)panel.animate?.([{transform:'translateY(36px)',opacity:.8},{transform:'none',opacity:1}],{duration:245,easing:'ease-out'});
   document.body.classList.toggle('mini',state.collapsed);routeMap.update(state);break;
   case 'share':
    if(restrictions.noWalk||restrictions.avoid.length){toast(tr('Clear custom limits before sharing','共有する前に制限を解除してください'));break}
    try{await navigator.clipboard.writeText(location.href);toast(tr('Route link copied','経路のリンクをコピーしました'))}
    catch{prompt(tr('Copy route link','リンクをコピー'),location.href)}break;
   case 'locateMe':locationTools.open();break;
   case 'info':about();break;
   case 'dismiss':$('#about').close();break;
  }
 });
 document.addEventListener('focusin',e=>{const t=e.target;if(!t.dataset.field)return;hideFloat();if(t.dataset.field!=='lookup'){t.select();field=t.dataset.field}resultsReady=suggestions(t)});
 document.addEventListener('input',e=>{if(e.target.id==='placeQ'){query=e.target.value;
 if(state.collapsed)panel.querySelector('.grip').click();
 panel.querySelector('.scroll').scrollTop=0;matchPlaces();return}
 if(e.target.dataset.field)resultsReady=suggestions(e.target)});
 document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('input,.results,#popover,[data-act="layers"],[data-act="language"]')){
   if(activeInput?.dataset.field==='lookup')activeInput.value='';
   else if(activeInput){const k=activeInput.dataset.field==='from'?from:to;activeInput.value=k?name(k):''}
   hideFloat()
  }
 });
 document.addEventListener('keydown',async e=>{
  if($('#transit')||$('#studio').open||railMenu.open||$('#about').open||$('#locator').open)return;
  if(e.key==='Escape'){if(activeInput||activePopup){if(activeInput){activeInput.blur();if(activeInput.dataset.field==='lookup')activeInput.value='';else{let id=activeInput.dataset.field==='from'?from:to;activeInput.value=id?name(id):''}}hideFloat()}else if(state.panel!=='station')select(state.code,false);else{page('empty');render()}return}
  if(e.key==='/'&&!e.target.matches('input')){e.preventDefault();($('#placeQ')||$(state.panel==='route'?'[data-field=to]':'#query'))?.focus();return}
  if(!activeInput||!e.target.matches('input'))return;
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();await resultsReady;if(!activeInput||e.target!==activeInput)return}
  if(!latest.length)return;
  if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();cursor=(cursor+(e.key==='ArrowDown'?1:-1)+latest.length)%latest.length;$$('.results:not([hidden]) .row').forEach((el,i)=>{el.classList.toggle('active',i===cursor);if(i===cursor)el.scrollIntoView({block:'nearest'})})}
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();let id=latest[Math.max(0,cursor)],f=activeInput.dataset.field;hideFloat();if(id.startsWith("poi:"))showPlaces(id.slice(4));else choose(id,f)}
 });
 let down=0;
 // Resize the usable surface to stay above the iOS software keyboard.
 function keyboard(){
  const vv=window.visualViewport;
  const typing=mobile()&&document.activeElement?.matches('input:not([type=range])')&&vv?.scale===1&&innerHeight-vv.height>115;
  document.body.classList.toggle('typing',!!typing);
  if(typing){
   document.body.style.setProperty('--visible',vv.height+'px');
   document.body.style.setProperty('--shift',vv.offsetTop+'px')
  }
 }
 window.visualViewport?.addEventListener('resize',keyboard);
 window.visualViewport?.addEventListener('scroll',keyboard);
 document.addEventListener('focusout',()=>requestAnimationFrame(keyboard));
 document.addEventListener('focusin',keyboard);

 panel.addEventListener('touchstart',e=>{if(e.target.closest('.grip,.panorama,.nameLine,.heading'))down=e.touches[0].clientY},{passive:true});
 panel.addEventListener('touchend',e=>{if(down){const delta=e.changedTouches[0].clientY-down;if(Math.abs(delta)>30&&(delta>0)!==state.collapsed)panel.querySelector('.grip')?.click();down=0}});
 $('#about').onclick=e=>{if(e.target===$('#about'))$('#about').close()};
}
function boot(){
 const p=new URLSearchParams(location.hash.slice(1)),[a,b,m]=(p.get('route')||'').split(',');
 if(db[p.get('sights')]){state.station=db[p.get('sights')];state.code=state.station.id;showPlaces(p.get('poi'),p.get('category'));return}
 if(db[a]&&db[b]&&db[a]!==db[b]){mode=['balanced','stops','transfers'].includes(m)?m:'balanced';state.station=db[a];state.code=a;plan(a,b);return}
 if(lines.includes(p.get('line'))){state.line=null;linePage(p.get('line'));return}
 let id=p.get('station');select(db[id]?id:'G18',false);
 if(!id||id==='G18')routeMap.home(false);else routeMap.focus(db[id],false)
}
const launchLab=location.hash==='#ride'?'desk':location.hash==='#signals'?'signal':location.hash==='#lab'?'plan':null;
const areaLink=new URLSearchParams(location.hash.slice(1)).get('area')
const plain=!location.hash&&!still
let initialRegion=areaLink||(location.hash==='#west'?'大阪':location.hash==='#transit'?'東京':read('area','東京'))
const cityLink=new URLSearchParams(location.search).has('trip')||new URLSearchParams(location.search).has('ride')||!!areaLink||['#west','#transit'].includes(location.hash)||(plain&&mobile()&&read('mobileHome','rail')==='rail');
events();boot();if(cityLink)$('main>.txOpen').click();if(!still)locationTools.auto();
studio({launchLab,state,net,db,call,tr,station,select,plan,name,tag,palette,icon,read,write,bookmarks,locationTools,stats:()=>stats,trip:()=>({from,to}),leg:(a,b,o)=>{mode=o.maxTransfers===0?'transfers':'balanced';plan(a,b,o)}});
matchMedia('(max-width:760px)').addEventListener('change',()=>{
 if(!mobile()){railMenu.close();state.collapsed=false}
 render();

});window.addEventListener('hashchange',boot)
