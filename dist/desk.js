import {hampel} from './ruview.js';
export const prefs=k=>{try{return localStorage.getItem('ride.'+k)==='true'}catch{return false}};
const rows=()=>{try{return JSON.parse(localStorage.getItem('ride.history')||'[]')}catch{return []}};
let trace=null;
export function beginTrace(code){trace=prefs('learn')?{code,values:[]}:null}
export function sampleTrace(samples,rotation){
 if(!trace||!prefs('learn')||rotation>115||trace.values.length>=300)return;
 const a=hampel(samples);
 trace.values.push(Math.min(2,Math.sqrt(a.reduce((v,x)=>v+x*x,0)/a.length)))
}
export function vector(a){
 if(a.length<24)return null;
 return Array.from({length:12},(_,i)=>{
 const b=a.slice(Math.floor(i*a.length/12),Math.floor((i+1)*a.length/12));
 return +((b.reduce((s,x)=>s+x,0)/b.length).toFixed(3))
 }).concat(a.length/120)
}
export function record(code,predicted,adjacent){
 if(!trace||!prefs('learn')||trace.code===code)return;
 const history=rows(),v=adjacent?vector(trace.values):null;
 history.push({from:trace.code,actual:code,predicted,vector:v});
 trace=null;try{localStorage.setItem('ride.history',JSON.stringify(history.slice(-100)))}catch{}
}
export async function nearest(items,from,v,wasm){
 const candidates=items.filter(x=>x.from===from&&x.vector?.length===13);
 if(!v||candidates.length<2)return null;
 const {default:init,VectorDB}=await import('./vendor/ruvector_wasm.js');await init(wasm);
 const db=new VectorDB(13,'cosine',false);
 try{
 candidates.forEach((x,i)=>db.insert(Float32Array.from(x.vector),String(i)));
 const hits=db.search(Float32Array.from(v),Math.min(3,candidates.length));
 const votes=hits.map(h=>{const x=candidates[+h.id];h.free();return x.actual});
 const plausible=candidates.filter(x=>x.actual===votes[0]&&Math.sqrt(v.reduce((s,a,i)=>s+(a-x.vector[i])**2,0)/13)<.13);
 return votes.length>=2&&votes[0]===votes[1]&&plausible.length>=2?votes[0]:null
 }finally{db.free()}
}
export function hint(){return trace&&prefs('learn')?nearest(rows(),trace.code,vector(trace.values)):Promise.resolve(null)}
export function speak(msg,ja=false,test=false){
 if(!(test||prefs('voice'))||!globalThis.speechSynthesis)return false;
 const s=new SpeechSynthesisUtterance(msg);s.lang=ja?'ja-JP':'en-US';speechSynthesis.cancel();speechSynthesis.speak(s);return true
}
export function fares(input,both){
 if(!/^\s*\d{1,4}(?:[ ,]+\d{1,4})*\s*$/.test(input))return null;
 const list=input.trim().split(/[ ,]+/).map(Number);
 if(list.some(n=>!n))return null;
 const total=list.reduce((a,b)=>a+b,0),price=both?1000:700;
 return {total,price,diff:total-price}
}
export const gateways=[
 ['M17','Narita · JR Narita Express','Tokyo','https://timetables.jreast.co.jp/en/2612/timetable/tt1039/1039191.html'],
 ['E20','Haneda · Tokyo Monorail','Daimon → walk to Hamamatsucho','https://www.tokyo-monorail.co.jp/english/haneda/access.html'],
 ['G16','Narita · Keisei Skyliner','Ueno → walk to Keisei Ueno','https://www.keisei.co.jp/keisei/tetudou/skyliner/us/']
];
export function desk(root,{tr,station,db,name,plan,close,origin}){
 const q=s=>root.querySelector(s),a=origin||station(),records=rows(),scored=records.filter(r=>r.predicted),correct=scored.filter(r=>r.actual===r.predicted);
 const toggle=(id,en,jp)=>'<label class="ridePref"><input type="checkbox" id="'+id+'" '+(prefs(id)?'checked':'')+'>'+tr(en,jp)+'</label>';
 root.innerHTML=`<section class="rideDesk"><small>東京地下鉄　 /　 RIDE DESK</small><h2>${name(a)}</h2>
 <p>${tr('Set up before boarding. Keep Ride visible for alerts.','乗車前に設定。通知には乗車画面を表示してください。')}</p>
 ${toggle('voice','Spoken alerts','音声案内')}${toggle('buzz','Vibrate where supported','振動（対応端末のみ）')}
 <button id="listen" class="hot">${tr('Test voice','音声をテスト')}</button><div id="feedback" role="status"></div>
 <details open><summary>${tr('Field recording','走行記録')}</summary>
 ${toggle('learn','Learn from confirmed stops','確認した駅から学習')}
 <p>${tr('Tap Track after each confirmed sign. Stores up to 100 station pairs and motion summaries locally. Repeat matches are hints only. No raw GPS or camera images.','駅を確認後に追跡を押してください。最大100区間の駅と振動要約を端末に保存。GPSや画像は保存しません。')}</p>
 <div class="metrics"><div><b>${records.length}</b>${tr('Checks','確認')}</div><div><b>${correct.length}/${scored.length}</b>${tr('Correct estimates','一致')}</div><div><b>${records.filter(x=>x.vector).length}</b>${tr('Signatures','特徴量')}</div></div>
 <p>${tr('Only user confirmations count. Missing estimates are excluded from the middle score.','利用者の確認のみ。推定なしは中央の集計から除外。')}</p>
 <div class="pair"><button id="exportRide">${tr('Export JSON','書き出し')}</button><button id="eraseRide">${tr('Erase records','記録を消去')}</button></div></details>
 <details open><summary>${tr('Airport connections','空港連絡')}</summary>
 <select id="gateway" aria-label="Airport">${gateways.map(([id,title],i)=>'<option value="'+i+'">'+title+'</option>').join('')}</select>
 <p id="changeAt"></p><div class="pair"><button id="railLeg">${tr('Subway leg','地下鉄経路')}</button><a id="operatorRail" target="_blank" rel="noreferrer">${tr('Operator ↗','運行会社 ↗')}</a></div></details>
 <details open><summary>${tr('24 hour fare check','24時間運賃比較')}</summary>
 <p>${tr('Enter adult single fares in yen, separated by spaces. Only include covered journeys. Airport and JR legs excluded. Check visitor eligibility.','対象区間の大人運賃をスペース区切りで入力。空港・JR線は除外。利用条件をご確認ください。')}</p>
 <select id="fareType" aria-label="Pass"><option>Tokyo Metro · ¥700</option><option>Metro + Toei · ¥1,000</option></select>
 <input id="fareList" aria-label="Fares" placeholder="178 209 209 178" maxlength="100"><p id="cost" role="status"></p>
 <a href="https://www.tokyometro.jp/en/ticket/travel/index.html?type=inbound" target="_blank" rel="noreferrer">Tokyo Subway Ticket ↗</a>
 <a href="https://www.tokyometro.jp/en/ticket/1day/index.html" target="_blank" rel="noreferrer">Tokyo Metro 24h ↗</a></details>
 <details><summary>${tr('Local conditions','現地情報')}</summary><p>${tr('Tokyo city forecast uses a fixed city coordinate. No phone location is sent.','東京の固定座標で天気を取得。現在地は送信しません。')}</p>
 <button id="weather">Tokyo °C</button><p id="conditions"></p>
 <p>${tr('How busy is this station? Private notes on this browser only.','駅の混雑を端末内に記録。')}</p>
 <div class="tripChoices">${['Quiet','Busy','Packed'].map((l,i)=>'<button data-busy="'+i+'">'+tr(l,['空き','混雑','満員'][i])+'</button>').join('')}</div><p id="busy"></p><button id="clearNotes">${tr('Clear my crowd notes','混雑記録を消去')}</button></details></section>`;
 for(const id of ['voice','buzz','learn'])q('#'+id).onchange=e=>{
 try{localStorage.setItem('ride.'+id,e.target.checked);if(id==='learn')trace=null}catch{e.target.checked=false;q('#feedback').textContent='Storage unavailable'}
 };
 q('#listen').onclick=()=>{q('#feedback').textContent=speak(tr('Next stop','次の駅')+' '+name(a),document.documentElement.lang==='ja',true)?tr('Voice test requested','再生中'):'Speech unavailable';if(prefs('buzz'))navigator.vibrate?.(130)};
 q('#exportRide').onclick=()=>{const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(rows())],{type:'application/json'}));l.download='tokyo-rides.json';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),2500)};
 q('#eraseRide').onclick=()=>{if(confirm(tr('Erase all saved ride records?','走行記録を全て消去しますか？'))){localStorage.removeItem('ride.history');trace=null;desk(root,{tr,station,db,name,plan,close,origin})}};
 const gate=()=>gateways[+q('#gateway').value];
 q('#gateway').onchange=()=>{const [id,,change,url]=gate();q('#changeAt').textContent=change+' · '+tr('Plan the subway section only. Check onward times and fares separately.','地下鉄のみ検索。以降の運賃と時刻は別途確認。');q('#operatorRail').href=url;q('#railLeg').disabled=db[id].id===db[a].id};q('#gateway').onchange();
 q('#railLeg').onclick=()=>{close();plan(a,gate()[0])};
 q('#fareType').onchange=q('#fareList').oninput=()=>{const v=fares(q('#fareList').value,q('#fareType').selectedIndex);q('#cost').textContent=v?'¥'+v.total+' · '+(v.diff===0?tr('Same price','同額'):(v.diff>0?tr('Pass saves ','乗車券がお得 '):tr('Singles save ','普通運賃がお得 '))+'¥'+Math.abs(v.diff)):tr('Enter fares in yen.','運賃を入力')};
 q('#weather').onclick=async()=>{const el=q('#conditions');el.textContent='…';try{const {current:c}=await(await fetch('https://api.open-meteo.com/v1/forecast?latitude=35.68&longitude=139.76&current=temperature_2m,precipitation&timezone=Asia%2FTokyo')).json();el.textContent=c.time+' JST · '+c.temperature_2m+' °C · '+c.precipitation+' mm · Open-Meteo'}catch{el.textContent='Weather unavailable'}};
 const load=()=>{try{return JSON.parse(localStorage.getItem('ride.crowd')||'[]')}catch{return []}};
 function crowd(i){
 const date=new Date(Date.now()+32400000),hour=date.getUTCHours(),day=date.getUTCDay()%6===0;let items=load();
 if(i!=null){items=items.filter(r=>r.a!==a||r.date!==date.toISOString().slice(0,13));items.push({a,hour,day,i,date:date.toISOString().slice(0,13)});localStorage.setItem('ride.crowd',JSON.stringify(items.slice(-200)))}
 const matches=items.filter(r=>r.a===a&&r.hour===hour&&r.day===day);
 q('#busy').textContent=matches.length+' '+tr('personal notes at this hour','件の記録')+(matches.length>=3?' · '+tr('Typical','傾向')+' '+['Quiet','Busy','Packed'][Math.round(matches.reduce((s,r)=>s+r.i,0)/matches.length)]:' · '+tr('Need 3 separate days','3日分必要'))
 }
 q('#clearNotes').onclick=()=>{if(confirm(tr('Clear all crowd notes?','混雑記録を消去？'))){localStorage.removeItem('ride.crowd');crowd()}};crowd();root.querySelectorAll('[data-busy]').forEach(b=>b.onclick=()=>crowd(+b.dataset.busy))
}
export function diversion(last,id,time,remaining){
 if(!id||remaining.includes(id))return null;
 if(!last||last.id!==id||time-last.first>30000)return {id,first:time,last:time,count:1};
 if(time-last.last<3500)return last;
 return {...last,last:time,count:last.count+1}
}
