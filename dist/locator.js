import {nearby} from './nearby.js';
import {diversion,beginTrace,sampleTrace,record,hint,speak,prefs} from './desk.js';
import {motionSamples} from './ruview.js';
import {icon} from './icons.js';
import {matchStation,parseCode,rideStops} from './position.js';

export function locator({db,state,tr,name,select,render,routeMap,palette,toast,plan,geoProvider=()=>navigator.geolocation,motionAPI=()=>window.DeviceMotionEvent}){
 const d=document.getElementById('locator'),bar=document.getElementById('navigator'),$=s=>d.querySelector(s);
 let camera,geoPromise,watch=null,timer,expire,seq=0,reader,session,sensorHandler,motionGeneration=0,prepared=false,preparing=null,lastRoute=null;
 const code=k=>'<b class="tag" style="--clr:'+palette[k[0]]+'">'+k+'</b>';
 const txt=(s,t)=>{if($(s))$(s).textContent=t};
 const choice=(k,sub='',source='manual')=>'<button type="button" class="choice" data-place="'+k+'" data-source="'+source+'">'+code(k)+'<span><strong>'+name(k)+'</strong>'+(sub?'<small>'+sub+'</small>':'')+'</span>'+icon('next',17)+'</button>';
 let prediction=null,recordStart=null;
 let worker,locationWatch=null,context,lastReading=0,checkTimer,live=false,reason='',permission='';
 const title=()=>tr('Track','追跡');
 function stopMotion(release=false){
  motionGeneration++;live=false;queueMicrotask(()=>auto());
  if(sensorHandler)window.removeEventListener('devicemotion',sensorHandler);
  sensorHandler=null;clearInterval(checkTimer);
  if(locationWatch!=null)geoProvider().clearWatch(locationWatch);
  locationWatch=null;if(worker){
   if(release){worker.terminate();worker=null}
   else {worker.onmessage=null;worker.postMessage({type:'clear'})}
  }
  context?.close().catch(()=>{});context=null;
  if(state.estimate){state.estimate=null;routeMap.refresh()}
 }
 function sound(){
  if(context?.state!=='running')return;
  for(let i=0;i<2;i++){
   const os=context.createOscillator(),gain=context.createGain(),t=context.currentTime+i*.17;
   os.frequency.value=i?880:660;gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.12,t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+.32);
   os.connect(gain);gain.connect(context.destination);os.start(t);os.stop(t+.35)
  }
 }
 function receive(r){
  if(!live||!session)return;
  if(r.failed){stopMotion(true);reason=tr('Tracking unavailable','追跡できません');drawBar();return}
  if(r.degraded){permission=tr('Location only','位置情報のみ');drawBar();return}
  if(r.alert==='stop'||r.alert==='arrive'||r.alert==='transfer')prediction=session.steps[r.i].id;
  session.i=r.i;session.data=r;
  const a=session.steps[r.i],b=session.steps[r.i+1];
  if(state.estimate?.a!==a.out||state.estimate?.q!==r.progress||state.estimate?.confidence!==r.confidence){
   state.estimate={a:a.out,b:b?.code||a.code,q:r.progress,confidence:r.confidence};
   routeMap.refresh()
  }
  if(r.alert){
   const action={arrive:tr('Possible arrival','到着の可能性'),transfer:tr('Check transfer','乗換を確認'),check:tr('Check station sign','駅名標を確認'),stop:tr('Likely stop','停車の可能性')};
   const msg=action[r.alert]+' · '+name(a.id);
   const notice=b&&!session.steps[r.i+2]&&r.alert==='stop'?msg+tr('. Next stop is your destination.','次は目的地です。'):msg;
   speak(notice,state.ja);if(prefs('buzz'))navigator.vibrate?.([130,70,200]);
   toast(notice);document.getElementById('arrival').textContent=msg;sound();
   if(r.hold){
    reason=action[r.alert];const marker=state.estimate;
    const ac=context;context=null;setTimeout(()=>ac?.close().catch(()=>{}),750);
    stopMotion();state.estimate=marker;routeMap.refresh()
   }
  }
  drawBar()
 }
 function motion(){
  if(live){pauseRide();return}
  stopMotion();const token=motionGeneration;
  const {steps,i}=session;
  if(!steps[i+1]||session.data?.hold){open();return}
  reason='';permission='';lastReading=Date.now();
  try{worker??=new Worker(new URL('./sense-worker.js',import.meta.url),{type:'module'})}
  catch{reason=tr('Tracking unavailable','追跡できません');drawBar();return}
  ambient.stop();live=true;prediction=null;recordStart=steps[i].id;beginTrace(recordStart);
  const valid=()=>live&&token===motionGeneration&&!document.hidden;
  worker.onmessage=({data})=>{if(valid()&&data.token===token)receive(data)};
  worker.onerror=()=>{if(valid())receive({failed:true})};
  worker.postMessage({type:'start',steps,i,token});
  try{context=new (window.AudioContext||window.webkitAudioContext)();context.resume().catch(()=>{})}catch{}
  const api=motionAPI();
  const send=payload=>{if(valid()){lastReading=Date.now();worker.postMessage({...payload,now:lastReading,token})}};
  let gotMotion=false,gotFix=false;
  const status=()=>{
   if(!valid())return;
   permission=gotMotion&&gotFix?tr('Motion + location','動き＋位置'):gotMotion?tr('Motion only','動きのみ'):gotFix?tr('Location only','位置のみ'):tr('Seeking signals','信号待ち');
   drawBar()
  };
  try{
   const result=api?.requestPermission?api.requestPermission():Promise.resolve(api?'granted':'denied');
   result.then(v=>{
    if(!valid()||v!=='granted')return;
    const sample=motionSamples(samples=>{if(!gotMotion){gotMotion=true;status()}sampleTrace(samples,rotation);send({type:'motion',samples,rotation});rotation=0});
    let rotation=0;
    sensorHandler=e=>{
     const a=e.rotationRate;
     if(a)rotation=Math.max(rotation,Math.hypot(a.alpha||0,a.beta||0,a.gamma||0));
     sample(e,performance.now())
    };window.addEventListener('devicemotion',sensorHandler,{passive:true})
   }).catch(()=>{})
  }catch{}
  let fixAt=0,away=null,geo=null;geoData().then(g=>{geo=g}).catch(()=>{});
  try{
   locationWatch=geoProvider().watchPosition(p=>{
    if(!valid()||p.timestamp-fixAt<3500||Date.now()-p.timestamp>20000)return;
    fixAt=p.timestamp;const {latitude,longitude,accuracy,speed}=p.coords;
    if(accuracy>120){away=null;return}
    if(geo){
     const m=matchStation({timestamp:p.timestamp,coords:{latitude,longitude,accuracy}},geo);
     const nearby=m.status==='near'&&accuracy<=35&&m.rows[0].meters<55&&(speed==null||speed<=3)?m.rows[0].id:null;
     away=diversion(away,nearby,p.timestamp,steps.slice(session.i).map(s=>s.id));
     if(away?.count>=3){
      const msg=tr('Check route near ','経路を確認 ')+name(nearby);
      pauseRide(msg);speak(msg,state.ja);open();$('#signCode').value=nearby;result(nearby);
      txt('#gpsText',msg+tr('. Confirm the sign before replanning.','。駅名標で確認してください。'));$('#match').scrollIntoView({block:'center'});return
     }
    }
    if(!gotFix){gotFix=true;status()}send({type:'fix',fix:{timestamp:p.timestamp,coords:{latitude,longitude,accuracy,speed}}})
   },()=>{gotFix=false;status()},{enableHighAccuracy:true,maximumAge:3500,timeout:20000});
  }catch{}
  checkTimer=setInterval(()=>{
   if(!valid())return;
   if(gotFix&&Date.now()-fixAt>20000){gotFix=false;status()}
   if(Date.now()-lastReading>24000){pauseRide(tr('No fresh signal','信号なし'));return}
  },4000);
  status()
 }
 function pauseRide(why=tr('Paused','一時停止')){
  if(!live)return;
  stopMotion();reason=why;
  if(session){session.data={hold:true,confidence:0,source:'gap',i:session.i};drawBar()}
 }
 function stopTracking(){
  stopMotion(true);reason='';session=null;recordStart=null;beginTrace(null);state.follow=false;bar.hidden=true;document.body.classList.remove('navigating')
 }
 let prior='';
 function drawBar(){
  if(!session||!state.route){bar.hidden=true;return}
  const {steps,i,data}=session,here=steps[i],next=steps[i+1],hold=data?.hold;
  const action=live?tr('Pause','停止'):hold?tr('Confirm','確認'):title();
  const label=hold?reason+' · '+name(here.id):next?tr(next.walk?'Walk to ':'Next · ',next.walk?'徒歩で ':'次の駅 · ')+name(next.id):tr('Destination confirmed','到着駅を確認');
  const detail=!data||data.source==='anchor'?tr('Confirmed','確認済み'):data.source==='location'?tr('Nearby','付近'):tr('Estimated','推定');
  const info=live?permission:reason?tr('Check sign','駅名標を確認'):tr('Foreground alerts','画面表示中の通知');
  const score=data?.confidence??100;
  const html='<button data-loc="update" class="movingLabel">'+code(here.out)+'<span><small>'+detail+' · '+name(here.id)+'</small><strong>'+label+'</strong><small class="quality">'+(score?tr('Confidence ','信頼度 ')+score+'/100':'')+' · '+info+'</small></span></button>'+
   (next||hold?'<button class="sensor" data-loc="'+(hold?'update':'motion')+'" aria-pressed="'+live+'">'+icon('pulse',17)+action+'</button>':'')+
   '<button data-loc="stopride" aria-label="'+tr('End ride mode','乗車モード終了')+'">'+icon('close',18)+'</button>';
  bar.hidden=false;document.body.classList.add('navigating');
  if(html!==prior){bar.innerHTML=html;prior=html}
 }
 function refresh(){
  if(lastRoute!==state.route){stopTracking();lastRoute=state.route}
  if(state.follow)drawBar();
  if(state.route&&!worker){
   try{worker=new Worker(new URL('./sense-worker.js',import.meta.url),{type:'module'});
    worker.onerror=()=>{worker?.terminate();worker=null}
   }catch{}
  }
  document.body.classList.toggle('located',!!state.anchor);
 }
 bar.onclick=e=>{
  const key=e.target.closest('button')?.dataset.loc;
  if(key==='stopride'){stopTracking();routeMap.update(state);toast(tr('Back to route preview','プレビューに戻りました'))}
  if(key==='update')open();
  if(key==='motion')motion()
 };
 function confirmStation(k,kind){
  if(!db[k])return;
  let steps,i;
  if(state.route){
   steps=rideStops(state.route,db);
   i=steps.findIndex(s=>s.id===db[k].id)
  }
  if(recordStart&&steps){
   record(db[k].id,prediction,i>0&&steps[i-1].id===recordStart&&!steps[i].walk);recordStart=null
  }
  state.anchor={id:db[k].id,code:k,source:kind,when:Date.now()};
  d.close();cleanup();
  if(state.panel==='route'&&!steps){plan(k,null);return}
  if(steps&&i>=0&&!(session&&i<session.i)){
   stopMotion();reason='';session={steps,i};state.follow=true;
   refresh();routeMap.update(state);
   toast(tr('Confirmed · ','確認済み · ')+name(k));return
  }
  if(steps){
   const b=steps.at(-1).id;
   stopTracking();state.station=db[k];state.code=k;
   plan(k,b);toast(tr('New route from ','現在駅から再検索 ')+name(k));return
  }
  select(k);toast(tr('Station confirmed · ','駅を確認 · ')+name(k))
 }
 function stopGPS(){
  if(watch!==null){try{geoProvider().clearWatch(watch)}catch{}watch=null}
  clearTimeout(timer);clearTimeout(expire);
  if($('#geoStart'))$('#geoStart').innerHTML=icon('gps',18)+tr('Use GPS','GPSで検索')
 }
 function closeCam(){
  if(camera)for(const t of camera.getTracks())t.stop();
  camera=null;
  if($('#lens')){$('#lens').srcObject=null;$('#camBox').hidden=true}
 }
 function cleanup(){
  seq++;stopGPS();closeCam();
  if(!prepared&&!preparing){reader?.dispose();reader=null}
  $('#lensRead')?.replaceChildren();if($('#match'))$('#match').replaceChildren();
  if($('#signCode'))$('#signCode').value='';
  if($('#stationPhoto'))$('#stationPhoto').value='';
  if($('#resultsHere'))$('#resultsHere').replaceChildren()
 }
 d.addEventListener('close',cleanup);
 function geoData(){
  return geoPromise??=fetch('./stations.geo.json').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(()=>{geoPromise=null;return null})
 }
 function showReady(){
  const btn=$('#loadScanner');if(!btn)return;
  btn.disabled=!!preparing||prepared;
  btn.textContent=prepared?tr('Scanner ready while this tab stays open','このタブで読み取り準備完了'):preparing?tr('Loading scanner…','読み込み中…'):tr('Load scanner before entering a tunnel · 4 MB','地下に入る前に読み込む · 4 MB')
 }
 function prepare(){
  if(preparing||prepared)return;
  geoData();
  preparing=import('./ocr/scan.js').then(mod=>{reader=mod;return mod.prepare()}).then(()=>{prepared=true}).catch(()=>{txt('#scanMessage',tr('Could not load scanner. Try again when connected.','読み込めません。通信環境をご確認ください。'))}).finally(()=>{preparing=null;showReady()});
  showReady()
 }
 const geoWarnings={
  invalid:()=>tr('Position unavailable. Try a station code.','位置情報がありません。駅番号をお試しください。'),
  stale:()=>tr('The fix has expired. Waiting for a fresh one.','位置が古いため更新中です。'),
  weak:()=>tr('Signal too weak. Scan or enter a station code.','位置が不確かです。駅番号を読み取るか入力してください。'),
  far:()=>tr('Outside the Tokyo subway area.','東京の地下鉄エリア外です。'),
  ambiguous:()=>tr('Several stations may match. Check the sign.','候補が複数あります。駅名標をご確認ください。'),
  near:()=>tr('Nearby stations. Confirm the sign before selecting.','近くの駅です。駅名標をご確認ください。')
 };
 function showFix(fix,geo){
  if(!d.open)return;
  const m=matchStation(fix,geo);

  const accuracy=Number.isFinite(fix.coords?.accuracy)?'±'+Math.ceil(fix.coords.accuracy)+' m · ':'';
  txt('#gpsText',accuracy+geoWarnings[m.status]());
  $('#resultsHere').innerHTML=m.rows.map(({id,meters})=>choice(id,tr('Station tracks','駅付近')+' · '+(meters<10?'&lt;10':'≈ '+Math.round(meters/10)*10)+' m','gps')).join('');
  clearTimeout(expire);
  if(m.rows.length)expire=setTimeout(()=>{if(d.open&&watch!==null){$('#resultsHere').replaceChildren();txt('#gpsText',geoWarnings.stale())}},Math.max(0,20000-(Date.now()-fix.timestamp)))
 }
 function gps(){
  if(watch!==null){seq++;stopGPS();$('#resultsHere').replaceChildren();txt('#gpsText',tr('Location stopped.','測位停止'));return}
  const ver=++seq;closeCam();
  if(!geoProvider()||!isSecureContext){txt('#gpsText',geoWarnings.invalid());return}
  txt('#gpsText',tr('Waiting for a fresh location…','位置情報を取得中…'));
  $('#geoStart').innerHTML=icon('close',17)+tr('Stop GPS','測位停止');
  geoData();
  const fail=e=>{
   if(ver!==seq)return;
   txt('#gpsText',e.code===1?tr('Location access is off. Allow it in your browser or use a station sign.','位置情報の許可がありません。駅番号も使えます。'):geoWarnings.invalid());
   $('#resultsHere').replaceChildren();stopGPS();seq++
  };
  try{
   watch=geoProvider().watchPosition(async fix=>{
    const geo=await geoPromise;if(ver!==seq||!d.open||watch===null)return;
    if(!geo){fail({});return}showFix(fix,geo)
   },fail,{enableHighAccuracy:true,maximumAge:0,timeout:14000});
   timer=setTimeout(()=>{if(ver===seq){seq++;stopGPS();$('#resultsHere').replaceChildren();txt('#gpsText',tr('Location paused. Tap Use GPS to refresh.','測位を一時停止しました。もう一度お試しください。'))}},60000)
  }catch{fail({})}
 }
 function result(raw,photo=false){
  $('#lensRead')?.replaceChildren();const k=parseCode(raw,db,photo);
  const hint=state.route?.legs.find(l=>l.kind==='ride'&&l.codes.slice(0,-1).includes(k));
  const direction=hint?tr('Toward ','方面 ')+name(hint.toward)+' · ':'';
  const instruction=k?(state.route&&!rideStops(state.route,db).some(s=>s.id===db[k].id)?tr('Off route. Replan from this station','経路外です。この駅から再検索'):tr('Confirm this station','この駅で確定')):'';
  $('#match').innerHTML=k?choice(k,db[k].ja+' / '+db[k].en+' · '+direction+instruction,photo?'camera':'manual'):'';
  txt('#scanMessage',k?'':photo?tr('No clear code. Try again or type the station code.','読み取れません。駅番号を入力してください。'):raw?tr('Use the full station code, such as G18.','G18などの駅番号を入力してください。'):'');
  if(photo)$('#signCode').value=k||'';
  if(k&&photo){const message=$('#scanMessage');message.textContent=direction+db[k].ja+' · '+db[k].en}
 }
 async function scan(src,live=false){
  const ver=++seq;stopGPS();
  const w=src.videoWidth||src.naturalWidth||src.width,h=src.videoHeight||src.naturalHeight||src.height;
  if(!w||!h){txt('#scanMessage',tr('The camera is starting. Try again.','カメラを起動中です。'));return}
  const canvas=document.createElement('canvas'),crop=Math.min(w,h)*(live?.68:1);
  const wide=!live&&w/h>1.18&&w/h<3.8,cw=wide?w:crop,ch=wide?h:crop;
  canvas.width=520;canvas.height=Math.round(520*ch/cw);
  canvas.getContext('2d').drawImage(src,(w-cw)/2,(h-ch)/2,cw,ch,0,0,canvas.width,canvas.height);
  closeCam();src.close?.();
  $('#match').replaceChildren();$('#signCode').value='';
  txt('#scanMessage',tr('Reading on this device…','端末で読み取り中…'));
  try{
   if(preparing)await preparing;
   const mod=await import('./ocr/scan.js');
   if(ver!==seq||!d.open)return;
   reader=mod;
   let text=await mod.readSign(canvas);
   if(ver!==seq||!d.open)return;
   if(!parseCode(text,db,true)){
    const small=document.createElement('canvas');small.width=240;small.height=Math.round(240*ch/cw);
    const g=small.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(canvas,0,0,small.width,small.height);
    text=await mod.readSign(small);small.width=small.height=1
   }
   if(ver===seq&&d.open){result(text,true);const key=parseCode(text,db,true);
    if(key){const hint=state.route?.legs.find(l=>l.kind==='ride'&&l.codes.slice(0,-1).includes(key));
    const im=new Image();im.src=canvas.toDataURL();const tag=document.createElement('strong');tag.textContent=db[key].ja+' · '+db[key].en+(hint?' → '+name(hint.toward):'');$('#lensRead').replaceChildren(im,tag)}
    prepared=true;showReady()}
  }catch{prepared=false;showReady();if(ver===seq)txt('#scanMessage',tr('Scanner unavailable. Type the code below.','読み取りできません。駅番号を入力してください。'))}
  finally{canvas.width=canvas.height=1}
 }
 async function showCamera(){
  stopGPS();$('#resultsHere').replaceChildren();txt('#gpsText','');closeCam();const ver=++seq;
  txt('#scanMessage',tr('Opening camera…','カメラを起動中…'));
  try{
   const cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});
   if(ver!==seq||!d.open||document.hidden){cam.getTracks().forEach(t=>t.stop());return}
   camera=cam;$('#camBox').hidden=false;
   $('#lens').srcObject=cam;await $('#lens').play();
   if(ver===seq){txt('#scanMessage','');$('#camBox').scrollIntoView({block:'nearest'})}
  }catch{
   if(ver===seq){closeCam();txt('#scanMessage',tr('Camera unavailable. Choose a photo or type the sign code.','カメラを使えません。写真または駅番号を使ってください。'))}
  }
 }
 function open(){
  if(d.open)return;
  ambient.stop();if(live)pauseRide();
  const m=state.anchor,next=session?.steps[session.i+1];
  const current=session?.steps[session.i]||null;
  const start=state.route?state.route.legs[0].codes[0]:null;
  const picked=current?null:start||state.code;
  const here=session?.data?.hold?current.out:next?.code||picked;
  const last=m?new Intl.DateTimeFormat(document.documentElement.lang||'en',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(m.when)+' JST':'';
  d.innerHTML='<div class="heading"><h2>'+icon('gps',22)+tr('Find my station','現在駅を探す')+'</h2><button class="iconbtn" data-loc="close" aria-label="'+tr('Close locator','閉じる')+'">'+icon('close')+'</button></div><div class="sheet locSheet">'+
   (m?'<div class="locationLast"><span>'+tr('Last confirmed','最終確認')+' · '+last+'<strong>'+name(m.code)+' · '+m.code+'</strong></span><button data-loc="clear">'+tr('Clear','解除')+'</button></div>':'')+
   '<div class="geoBlock"><strong>'+tr('Nearby stations','周辺の駅')+'</strong><button class="blueBtn" id="geoStart" data-loc="gps">'+icon('gps',18)+tr('Use GPS','GPSで検索')+'</button></div>'+
   '<p class="note" role="status" id="gpsText">'+tr('Location is checked for up to one minute while this panel is open. Signals can fade underground.','この画面で最長1分間測位します。地下では電波が届かないことがあります。')+'</p><div id="resultsHere"></div>'+
   '<section class="under"><h2>'+icon('train',20)+tr('Underground','地下での確認')+'</h2>'+
   '<p class="note">'+tr('Scan one station code, such as G18. Center the letters and digits in the square.','駅番号（例 G18）の英字と数字を枠の中央に合わせてください。')+'</p>'+
   '<div class="cameraActions"><button data-loc="camera">'+icon('camera',19)+tr('Scan sign','駅番号を読む')+'</button><button data-loc="photo">'+icon('photo',18)+tr('Use photo','写真')+'</button></div>'+
   '<input type="file" id="stationPhoto" accept="image/*" hidden>'+
   '<div id="camBox" hidden><div class="viewfinder"><video muted playsinline id="lens"></video><i></i></div><div class="cameraActions"><button data-loc="capture">'+tr('Read code','読み取る')+'</button><button data-loc="cancel">'+tr('Cancel','キャンセル')+'</button></div></div>'+
   '<label class="enterCode"><span>'+tr('Station code','駅番号')+'</span><input id="signCode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" placeholder="G18"></label>'+
   '<div id="lensRead"></div><div id="match"></div><small id="scanMessage" role="status"></small><button id="loadScanner" data-loc="prepare"></button></section>'+
   (here?'<div class="quickHere">'+choice(here,(session?.data?.hold?tr('Confirm current station','現在駅を確認'):next?tr('Confirm next stop','次の駅を確認'):state.route?tr('Start ride at this station','この駅から乗車'):tr('I am at this station','この駅にいます')))+'</div>':'')+
   (state.route?'<p class="note">'+tr('Confirm your station, then tap Track. Uses location and motion until paused. Keep this tab visible for arrival chimes. Scores are estimates. Check the signs.','駅を確認し「追跡」で位置と動きを利用します。到着音は画面表示中のみ。信頼度は目安です。')+'</p>':'')+
   '<p class="localNote">'+tr('The app processes fixes and photos on this device. Automatic GPS resumes on close if enabled in Map settings. The blue ring shows a nearby station. Scanning needs an initial download.','位置情報と写真は端末で処理します。自動測位が有効な場合は閉じると再開します。青い円は近くの駅です。初回の読み取りは通信が必要です。')+'</p></div>';
  showReady();d.showModal();d.scrollTop=0;if(state.autoGPS)gps();
  const hintEl=$('#gpsText');
  if(session&&recordStart)hint().then(code=>{if(code&&db[code]&&hintEl?.isConnected)hintEl.textContent=tr('Motion resembles an earlier ride to ','以前の走行と類似 ')+name(code)+tr('. Confirm the sign.','。駅名を確認してください。')}).catch(()=>{});
  $('#signCode').oninput=e=>{seq++;stopGPS();closeCam();$('#resultsHere').replaceChildren();txt('#gpsText','');result(e.target.value);if(reader&&!prepared&&!preparing){reader.dispose();reader=null}};
  $('#stationPhoto').onchange=async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   const ver=++seq;stopGPS();$('#resultsHere').replaceChildren();txt('#gpsText','');
   try{
    const img=await createImageBitmap(file,{imageOrientation:'from-image'});
    if(ver!==seq||!d.open){img.close();return}
    await scan(img)
   }catch{if(d.open)txt('#scanMessage',tr('Photo unreadable. Type the code.','写真を読み込めません。駅番号を入力してください。'))}
  }
 }
 d.onclick=e=>{
  const btn=e.target.closest('button'),what=btn?.dataset.loc;
  if(e.target===d||what==='close'){cleanup();d.close();return}
  if(btn?.dataset.place){confirmStation(btn.dataset.place,btn.dataset.source);return}
  if(what==='prepare')prepare();
  if(what==='gps')gps();
  if(what==='camera')showCamera();
  if(what==='photo'){$('#stationPhoto').click();closeCam()}
  if(what==='cancel'){closeCam();seq++}
  if(what==='capture')scan($('#lens'),true);
  if(what==='clear'){
   state.anchor=null;stopTracking();d.close();render();toast(tr('Location cleared','位置情報を消去しました'))
  }
 };
 function leave(){reader?.dispose();reader=null;prepared=false;pauseRide();if(d.open){d.close();cleanup()}if(session)drawBar()}
 window.addEventListener('pagehide',leave);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseRide();if(d.open){if(camera||watch!==null)seq++;stopGPS();closeCam();if($('#gpsText'))txt('#gpsText','');$('#resultsHere')?.replaceChildren()}if(session)drawBar()}});
 let initial=!location.hash;
 const allowed=()=>state.autoGPS&&!document.hidden&&!live&&!d.open&&isSecureContext&&!new URLSearchParams(location.search).has('still');
 const ambient=nearby({provider:geoProvider(),load:geoData,allowed,position(pos,stamp,speed){state.position=pos;state.railTime=stamp;state.railSpeed=speed;document.dispatchEvent(new Event('railfix'))},show(id){
  if(state.nearby===id)return;
  state.nearby=id;routeMap.refresh();
  const label=document.querySelector('.locate span');
  if(label&&!state.anchor)label.textContent=id||tr('Locate','現在地');
  if(id&&initial&&!document.querySelector('#transit')&&!routeMap.manual&&state.panel==='station'&&state.code==='G18'&&!state.anchor){
   initial=false;select(id,false);routeMap.focus(db[id])
  }
 }});
 function auto(retry=false){if(allowed())ambient.start(retry);else ambient.stop()}
 document.addEventListener('pointerdown',()=>initial=false,{once:true,capture:true});
 document.addEventListener('keydown',()=>initial=false,{once:true,capture:true});
 document.addEventListener('visibilitychange',()=>auto());
 d.addEventListener('close',()=>auto());
 window.addEventListener('pagehide',()=>ambient.stop());
 window.addEventListener('pageshow',()=>auto());
 navigator.permissions?.query({name:'geolocation'}).then(p=>p.onchange=()=>p.state==='denied'?ambient.stop():auto(true)).catch(()=>{});
 return {open,refresh,auto}
}
