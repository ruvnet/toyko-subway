import {desk} from './desk.js';
import {guides} from './guides.js';
import {unpack} from './rvf.js';
import {field} from './field.js';

import {rehearse} from './rehearse.js';
export function studio({launchLab,state,net,db,call,tr,station,select,plan,name,tag,palette,icon,read,write,bookmarks,locationTools,stats,trip,leg}){
 const d=document.querySelector('#studio'),$=s=>d.querySelector(s);
 const button=(action,text,cls='')=>'<button class="'+cls+'" data-do="'+action+'">'+text+'</button>';
 const link=(url,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+text+' ↗</a>';
 const tabs={plan:['Day trip','おでかけ'],field:['Atlas','地図'],access:['Transit','交通'],signal:['Signals','信号'],offline:['Offline','オフライン']};
 const filters={all:['Mix','すべて'],food:['Food','グルメ'],history:['History','歴史'],culture:['Culture','文化'],parks:['Parks','公園'],shops:['Shops','買い物'],views:['Views','眺望'],saved:['Saved','保存済み']};
 const opt=(k,label,v)=>'<option value="'+k+'" '+(v===k?'selected':'')+'>'+label+'</option>';
 const options=v=>net.stations.slice().sort((a,b)=>name(a.id).localeCompare(name(b.id))).map(s=>opt(s.id,name(s.id)+' · '+s.id,v)).join('');
 const tripPrefs=read('dayPrefs',{minutes:180,interest:'all',maxTransfers:3});
 let page='plan',generation=0,tour,choice=0,geo,origin,end,avoid=[],noWalk=false;
 function theme(v){
  const now=new Date(Date.now()+9*3600000);
  document.body.dataset.sky=v==='auto'?(now.getUTCHours()>=6&&now.getUTCHours()<18?'day':'night'):v;
  document.body.dataset.season=read('season','off')
 }
 theme(read('sky','night'));
 const limits=()=>'<details class="exclude"><summary>'+tr('Line restrictions & walking','運休路線・徒歩設定')+'</summary><p>'+tr('Exclude lines manually. Check operators for disruptions.','運休路線を手動で除外。公式運行情報もご確認ください。')+'</p><div class="avoid">'+Object.keys(net.lines).map(k=>'<label><input type="checkbox" value="'+k+'" '+(avoid.includes(k)?'checked':'')+'>'+tag(k)+'</label>').join('')+'</div><label><input type="checkbox" id="noWalk" '+(noWalk?'checked':'')+'>'+tr('Avoid walking between stations','駅間の徒歩連絡を避ける')+'</label></details>';
 const input=(label,id,values)=>'<label>'+label+'<select id="'+id+'">'+values+'</select></label>';
 const endpoints=()=>'<div class="pair">'+input(tr('Start','出発'),'start',options(origin))+input(tr('Finish','到着'),'finish',options(end))+'</div>';
 function planPage(){
  return '<div class="labArt"><small>東京　 ·　 CITY PLANNER</small><h2>'+tr('An afternoon in Tokyo','東京の午後')+'</h2><p>'+tr('Up to three stops, with time to explore.','最大3か所。滞在時間も含めて計画。')+'</p></div>'+endpoints()+
   '<div class="trio">'+input(tr('Time','時間'),'duration',[...new Set([60,90,120,180,240,360,480,tripPrefs.minutes])].sort((a,b)=>a-b).map(n=>opt(n,n+tr(' min','分'),tripPrefs.minutes)).join(''))+input(tr('Interest','目的'),'interest',Object.entries(filters).map(([k,t])=>opt(k,tr(...t),tripPrefs.interest)).join(''))+input(tr('Transfers','乗換'),'changes',[...new Set([0,1,2,3,8,tripPrefs.maxTransfers])].sort((a,b)=>a-b).map(n=>opt(n,tr('≤ ','最大 ')+n,tripPrefs.maxTransfers)).join(''))+'</div>'+
   '<input id="wish" aria-label="'+tr('Trip request','リクエスト')+'" placeholder="'+tr('Try “3 hours food to Shibuya”','例：3時間 グルメ 渋谷まで')+'">'+limits()+button('build',tr('Build my trip','プラン作成')+'　↗','hot')+
   '<p>'+tr('Try “food to Shibuya by 9pm” for today in Tokyo with a 10 minute buffer. Food searches match categories. Estimates include visits and 10 min per stop for access. Waits and opening hours are excluded. Saved places get priority.','滞在と各地10分の移動を含む概算。待ち時間・営業時間は未反映。保存した場所を優先。')+'</p><div id="answer" aria-live="polite"></div>'
 }
 function phrasebook(){
  const phrases=[
   ['Where is the elevator?','エレベーターはどこですか？','电梯在哪里？','엘리베이터는 어디에 있나요?','¿Dónde está el ascensor?','Où est l’ascenseur ?'],
   ['Which platform goes to ','行きのホームはどこですか？','去','행 승강장은 어디인가요?','¿Qué andén lleva a ','Quel quai pour '],
   ['I need help.','助けてください。','请帮帮我。','도와주세요.','Necesito ayuda.','Aidez-moi, s’il vous plaît.'],
   ['Where is the exit?','出口はどこですか？','出口在哪里？','출구는 어디인가요?','¿Dónde está la salida?','Où est la sortie ?'],
   ['Can I transfer here?','ここで乗り換えできますか？','这里可以换乘吗？','여기서 갈아탈 수 있나요?','¿Puedo hacer transbordo aquí?','Puis-je changer ici ?']
  ];
  const lang=Number($('#phraseLang').value),dest=db[$('#finish').value];
  const translated=(i,j)=>i!==1?phrases[i][j]:[phrases[i][0]+dest.en+'?',dest.ja+phrases[i][1],'去'+dest.ja+'在哪个站台？',dest.en+phrases[i][3],phrases[i][4]+dest.en+'?',phrases[i][5]+dest.en+' ?'][j];
  $('#phraseList').innerHTML=phrases.map((_,i)=>'<div class="phrase"><small>'+translated(i,lang)+'</small><b lang="ja">'+translated(i,1)+'</b></div>').join('')
 }
 function result(){
  const b=tour.best[choice];
  if(!b)return '<p>'+tr('No outing fits. Allow more time or change the filters.','条件に合うプランなし。設定を変更してください。')+'</p>';
  const o=tour.options;
  return '<div class="tripChoices">'+tour.best.map((item,i)=>button('option'+i,(i+1)+' · '+item.total+tr(' min','分'),choice===i?'chosen':'')).join('')+'</div><p>'+tour.tested.toLocaleString()+tr(' feasible sequences · ','候補 · ')+b.transfers+tr(' transfers','回乗換')+'</p>'+
    '<details class="rankInfo"><summary>'+tr('Why these stops?','おすすめの理由')+'</summary><p>'+tr('Personalized PageRank connects saved places, categories and stations. Route time and transfer limits are checked separately.','保存先・カテゴリ・駅のつながりを評価。時間と乗換条件は別途検証。')+'</p><small>@ruvnet/sublinear-core · '+tour.pushes+' pushes · L1 ≤ '+tour.residual.toFixed(5)+'</small></details><strong>'+name(o.origin)+'</strong>'+b.legs.map((l,i)=>{
     const p=guides.find(p=>p.id===b.ids[i]);
     return '<div class="excursion">'+(l.a===l.b?'':button('go'+i,l.lines.map(k=>k==='walk'?icon('walk'):tag(k)).join('')+' '+name(l.b)+' · '+l.t+tr(' min','分')+' ›','legPick'))+(p?'<h3>'+tr(p.en,p.ja)+' · '+p.m+tr(' min','分')+'</h3><p>'+tr(p.tip,p.jtip)+'</p>':'<strong>'+tr('Finish at ','到着 ')+name(l.b)+'</strong>')+'</div>'
    }).join('')
 }
 function readRoute(){
  origin=$('#start').value;end=$('#finish').value;
  noWalk=$('#noWalk').checked;avoid=Array.from(d.querySelectorAll('.avoid input:checked'),e=>e.value);
  return {origin,end,noWalk,avoid}
 }
 async function build(){
  const o=readRoute(),q=$('#wish').value.normalize('NFKC').toLowerCase().trim();
  let minutes=+$('#duration').value,interest=$('#interest').value,maxTransfers=+$('#changes').value;
  if(q){
   const m=q.match(/(\d+)\s*(h(?:ours?)?|時間|min(?:utes?)?|分)/),x=q.match(/(\d+)\s*(?:transfers?|回乗換)/);
   const dest=net.stations.find(s=>q.split(/\s+(?:by|before)\s+/)[0].endsWith('to '+s.en.toLowerCase())||q.endsWith(s.ja+'まで'));
   const cat=/ramen|sushi|noodles|lunch|dinner|ラーメン|寿司/.test(q)?'food':Object.keys(filters).find(k=>filters[k].some(t=>q.includes(t.toLowerCase())));
   const deadline=q.match(/(?:by|before)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
   if(deadline){
    const [,hour,min='0',part]=deadline,now=new Date(Date.now()+32400000);
    if(+hour>(part?12:23)||+min>59||(part&&+hour===0)){$('#answer').textContent='Check your time.';return}
    minutes=((part?+hour%12:+hour)+(part==='pm'?12:0))*60+(+min)-now.getUTCHours()*60-now.getUTCMinutes()-10;
    if(minutes<1||minutes>720){$('#answer').textContent=tr('Use a Tokyo deadline today within 12 hours. Allow a 10 minute buffer.','東京時間で12時間以内、10分の余裕が必要です。');return}
   }
   if(!deadline&&!m&&!cat&&!dest&&!x){$('#answer').textContent=tr('Try a time, category or “to Shibuya”.','時間、目的、到着駅を入力してください。');return}
   if(m&&!deadline)minutes=+m[1]*(/h|時間/.test(m[2])?60:1);
   if(x)maxTransfers=Math.min(8,+x[1]);
   if(dest)end=o.end=$('#finish').value=dest.id;
   if(cat)interest=$('#interest').value=cat;
   if(minutes<1||minutes>720){$('#answer').textContent=tr('Choose 1 to 720 minutes.','1〜720分を指定してください。');return}
   for(const [k,v] of [['duration',minutes],['changes',maxTransfers]]){
    const el=$('#'+k);if(![...el.options].some(x=>+x.value===v))el.add(new Option(v+(k==='duration'?tr(' min','分'):''),v));el.value=v
   }
   $('#wish').value=''
  }
  Object.assign(tripPrefs,{minutes,interest,maxTransfers});write('dayPrefs',tripPrefs);
  Object.assign(o,tripPrefs,{likes:[...bookmarks]});
  const seq=++generation;
  $('#answer').textContent=tr('Comparing trips…','検索中…');
  const res=await call('outings',o);
  if(seq!==generation||!d.open)return;
  tour={...res,options:o};choice=0;$('#answer').innerHTML=result();$('#answer').scrollIntoView({block:'nearest'})
 }
 const access=()=>'<h2>'+tr('Check before boarding','乗車前の確認')+'</h2><p>'+tr('Official service updates open at the operator. The planner has no live delay feed.','運行情報は公式サイトで確認。遅延は自動反映されません。')+'</p><div class="pair">'+link('https://www.tokyometro.jp/lang_en/index.html','Tokyo Metro')+link('https://www.kotsu.metro.tokyo.jp/eng/operation_status/','Toei')+'</div>'+endpoints()+limits()+button('reroute',tr('Find alternative route','迂回経路を探す'),'hot')+'<div id="routeMsg"></div><h3>'+tr('Platforms, elevators & exits','ホーム・エレベーター・出口')+'</h3><p>'+tr('Use the station name or code in the operator directory. Avoiding walking links does not guarantee step free access.','駅名や番号で構内図を確認。徒歩連絡なしでも段差がある場合があります。')+'</p><div class="pair">'+link('https://www.tokyometro.jp/lang_en/station/index.html',tr('Metro stations','メトロ駅'))+link('https://www.kotsu.metro.tokyo.jp/eng/subway_stations/',tr('Toei stations','都営駅'))+'</div><div id="operator" class="pair"></div><h3>'+tr('Around the start station','出発駅周辺')+'</h3><div class="pair" id="near"></div><h3>'+tr('Show a station attendant','駅員に見せる')+'</h3>'+input(tr('Travel phrases','旅行会話'),'phraseLang',['English','日本語','简体中文','한국어','Español','Français'].map((t,i)=>opt(i,t,0)).join(''))+'<div id="phraseList"></div>';
 const stationLinks={"Tawaramachi":"https://www.tokyometro.jp/lang_en/station/tawaramachi/index.html","Asakusa":"https://www.tokyometro.jp/lang_en/station/asakusa/index.html","Shibuya":"https://www.tokyometro.jp/lang_en/station/shibuya/accessibility/index.html","Ginza":"https://www.tokyometro.jp/lang_en/station/ginza/accessibility/index.html","Ueno":"https://www.tokyometro.jp/lang_en/station/ueno/accessibility/index.html","Shinjuku":"https://www.tokyometro.jp/lang_en/station/shinjuku/index.html","Tsukiji":"https://www.tokyometro.jp/lang_en/station/tsukiji/index.html","Tokyo":"https://www.tokyometro.jp/lang_en/station/tokyo/index.html"};
 function local(){
  const links=[...new Set([$('#start').value,$('#finish').value])].filter(k=>stationLinks[db[k].en]);
  $('#operator').innerHTML=links.map(k=>link(stationLinks[db[k].en],name(k)+' · Metro')).join('');

  $('#near').innerHTML=[['Ramen','ラーメン'],['Cafés','カフェ'],['Toilets','トイレ'],['Lockers','コインロッカー'],['Elevators','エレベーター'],['Hotels','ホテル'],['Pharmacy','薬局'],['Tourist info','観光案内所']].map(t=>link('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('東京 '+db[$('#start').value].ja+'駅 '+t[1]),tr(...t))).join('')
 }
 function signal(){
  const s=stats();
  return '<section id="rehearsal"></section><h2>'+tr('On this device','端末内処理')+'</h2><div class="metrics">'+[['RuVector',s.vectors?s.vectors+s.terms:0],['RVLite',s.triples||0],['ruv-FANN',s.neural||'Fallback']].map(([k,v])=>'<div><b>'+v+'</b>'+k+'</div>').join('')+'</div><p>'+tr('Station and place vectors · Graph triples · Inference runtime','駅と検索語のベクトル・グラフ・推論環境')+'</p><h3>'+tr('Underground replay','地下走行リプレイ')+'</h3><p>'+tr('160 simulated traces test stops, movement, shaking and sensor gaps. No phone sensors used. Scores are signal indicators, not measured accuracy.','160件の模擬入力で停車・走行・振動・欠測を検証。センサー不使用。実測精度ではありません。')+'</p>'+button('probe',tr('Run replay','テスト開始'),'hot')+'<div id="report" role="status"></div><h3>'+tr('Station lens','駅番号カメラ')+'</h3><p>'+tr('Scan a station code for bilingual names and direction on a planned route. Keep Ride visible for alerts.','駅番号で日英名と経路上の方面を確認。通知には乗車画面を開いてください。')+'</p>'+button('locate',tr('Open scanner & location','カメラ・位置情報'))+'<h3>Tokyo Ride · iOS</h3><p>'+tr('Experimental Swift source for background GPS, Japanese sign scanning and Live Activities. Requires Xcode and signing. No device tests yet.','位置情報・駅名認識・ライブアクティビティ用Swiftソース。要Xcodeと署名。実機未検証。')+'</p><a href="companion.zip" download>iPhone · Swift ↓</a>'
 }
 function offline(){
  return '<h2>'+tr('Take Tokyo underground','地下でも使える東京地図')+'</h2><p>'+tr('Save the map, planner, guide, WASM and sign reader in this browser. About 14 MB. Online links require a connection. Browser storage can be cleared.','地図・経路検索・ガイド・WASM・駅番号認識をブラウザに保存。約10MB。外部リンクは要通信。端末が削除する場合があります。')+'</p>'+button('save',tr('Save & verify offline','保存して検証'),'hot')+'<p id="packState" role="status"></p><div class="pair"><a href="tokyo.rvf" download>Tokyo.rvf ↓</a>'+button('remove',tr('Clear download','保存を削除'))+'</div><p>'+tr('The RVF snapshot contains public data only. Atlas checks its integrity before use.','RVFには公開情報のみ収録。地図表示時に整合性を検証。')+'</p><h3>'+tr('Appearance','外観')+'</h3><div class="pair">'+input(tr('Light','明るさ'),'sky',[['night','Indigo','夜'],['day','Paper','昼'],['auto','Tokyo time','東京時間']].map(([k,a,b])=>opt(k,tr(a,b),read('sky','night'))).join(''))+input(tr('Season','季節'),'season',[['off','Classic','標準'],['spring','Sakura','春'],['fall','Maple','秋']].map(([k,a,b])=>opt(k,tr(a,b),read('season','off'))).join(''))+'</div>'
 }
 async function cache(cmd){
  const out=$('#packState');
  if(!out)return;
  const fail=()=>out.textContent=tr('Offline save unavailable. Keep this tab open or download the SVG map from About.','保存できません。画面を開いたまま使うか、地図情報からSVGを保存してください。');
  try{
   const reg=cmd==='save'?await navigator.serviceWorker.register('./sw.js'):await navigator.serviceWorker.getRegistration();
   if(!reg){out.textContent=tr('No saved copy','未保存');return}
   const ch=new MessageChannel(),t=setTimeout(fail,60000);
   ch.port1.onmessage=({data:m})=>{
    if(m.progress){out.textContent=tr('Verified ','検証済み ')+m.progress+' / '+m.total;return}
    clearTimeout(t);ch.port1.close();
    if(m.failed){fail();out.textContent+=' '+m.reason;return}
    out.textContent=m.ready?tr('Saved · ','保存済み · ')+(m.size/1e6).toFixed(1)+' MB · '+m.ready.slice(0,8):tr('No saved copy','未保存')
   };
   (await navigator.serviceWorker.ready).active.postMessage(cmd,[ch.port2])
  }catch{fail()}
 }
 async function open(key){
  if(d.open&&$('#start'))readRoute();
  if(!d.open){
   origin=state.route?trip().from:station();end=state.route?trip().to:origin;
   if(key==='plan'&&tour){origin=tour.options.origin;end=tour.options.end}
   
   d.showModal()
  }
  if(key==='access'&&origin===end)end=origin==='G01'?'G19':'G01';
  page=key;const seq=++generation;
  d.innerHTML='<div class="labHead"><div><b>✦</b> Tokyo Lab</div>'+button('desk',tr('Ride desk','乗車設定'),'deskLink')+button('exit',icon('close',21),'labClose')+'</div><div class="labTabs">'+Object.entries(tabs).map(([k,t])=>button(k,tr(...t),k===key?'chosen':'')).join('')+'</div><div class="labContent"></div>';
  $('.labClose').setAttribute('aria-label',tr('Close','閉じる'));
  const content=$('.labContent');
  if(key==='plan'){content.innerHTML=planPage();if(tour&&tour.options.origin===origin&&tour.options.end===end)$('#answer').innerHTML=result()}
  if(key==='access'){content.innerHTML=access();local();phrasebook()}
  if(key==='desk')desk(content,{tr,station,db,name,origin,plan,close:()=>d.close()});
  if(key==='signal'){content.innerHTML=signal();rehearse($('#rehearsal'),call,tr,name)}
  if(key==='offline'){content.innerHTML=offline();cache('status')}
  if(key==='field'){
   content.innerHTML='<h2>'+tr('Reach from ','出発駅 ')+name(origin)+'</h2><p>'+tr('Drag to pan. Tap a station. Green means shorter subway times. Straight segments approximate connections. Column height shows how many lines serve a station.','ドラッグで移動、駅をタップ。緑は短時間。直線は接続の概略。柱の高さは路線数。')+'</p><div class="fieldMap"><canvas id="heat"></canvas><canvas id="field"></canvas></div><div class="fieldBar">'+button('none','1×','magnify')+button('none','3D','tilt')+button('none',tr('Schematic','路線図へ'),'project')+'<small id="fieldStatus"></small></div><label><span id="duration">30</span> '+tr('min','分')+'<input id="radius" type="range" min="5" max="60" step="5" value="30"></label><button id="inspect" class="hot"></button>';
   $('.magnify').id='magnify';$('.tilt').id='tilt';$('.project').id='project';
   try{
    geo??=(await unpack(await (await fetch('./tokyo.rvf')).arrayBuffer())).geography;
    const minutes=new Map(await call('reach',origin));
    if(seq===generation)field(content,net,geo,minutes,palette,origin,state.ja,state.motion,id=>{d.close();select(id)})
   }catch{content.textContent=tr('Atlas unavailable. Verify your download.','地図を確認してください。')}
  }
 }
 d.onchange=e=>{
  const k=e.target.id;
  if(['sky','season'].includes(k)){write(k,e.target.value);theme(read('sky','night'))}
  if(page==='access')local();if(page==='access')phrasebook();
  if(page==='plan')generation++;
  if($('#answer'))$('#answer').replaceChildren()
 };
 d.addEventListener('close',()=>generation++);
 d.onclick=async e=>{
  const action=e.target.closest('[data-do]')?.dataset.do;
  if(e.target===d||action==='exit'){d.close();return}
  if(!action)return;
  if(action==='desk')return open('desk');
  if(tabs[action])return open(action);
  if(action==='build')return build();
  if(action.startsWith('option')){choice=+action.slice(6);$('#answer').innerHTML=result()}
  if(action.startsWith('go')){const l=tour.best[choice].legs[+action.slice(2)];d.close();leg(l.a,l.b,tour.options)}
  if(action==='reroute'){
   const o=readRoute();
   if(o.origin===o.end){$('#routeMsg').textContent=tr('Choose a different finish.','到着駅を変更してください。');return}
   d.close();leg(o.origin,o.end,o)
  }
  if(action==='locate'){d.close();locationTools.open()}
  if(['save','remove'].includes(action))cache(action);
  if(action==='probe'){
   const report=$('#report');report.textContent=tr('Running…','検証中…');
   try{
    const data=await call('probe');report.innerHTML=data.map(r=>'<div class="trace"><b>'+tr(r.name,({Ride:'走行',Idle:'静止',Shake:'振動',Brief:'短時間',Gap:'欠測'})[r.name])+'</b><svg viewBox="0 0 160 35"><polyline fill="none" stroke="#72e2c1" stroke-width="2" points="'+r.trace.map((v,i)=>i*160/r.trace.length+','+(34-v*.32)).join(' ')+'"/></svg>'+r.pass+'/32</div>').join('')
   }catch{report.textContent=tr('WASM unavailable','WASMが利用できません')}
  }
 };
 document.addEventListener('click',e=>{const b=e.target.closest('[data-lab]');if(b)open(b.dataset.lab)});
 window.addEventListener('hashchange',()=>{if(location.hash==='#ride')open('desk');if(location.hash==='#lab')open('plan');if(location.hash==='#signals')open('signal')});
 if(launchLab)open(launchLab)
}
