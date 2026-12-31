export function rehearse(root,call,tr,name){
 const q=s=>root.querySelector(s),ids=['G16','G17','G18','G19'];
 root.innerHTML=`<div class="demoTop"><b>G &nbsp; 16 → 19</b><span>${tr('SIMULATION','シミュレーション')}</span></div>
 <h2>${name('G16')} → ${name('G19')}</h2>
 <div class="demoChoices">${[['tunnel','No GPS','GPSなし'],['fix','GPS returns','GPS復帰'],['gap','Sensor gap','欠測']].map(([k,a,b])=>'<button data-mode="'+k+'">'+tr(a,b)+'</button>').join('')}</div>
 <div class="demoGraph">
 <div class="demoLine"><i></i>${ids.map((id,i)=>'<span style="left:'+i*100/3+'%">'+id+'</span>').join('')}<em></em></div>
 <div class="demoRead"><strong></strong><output></output></div>
 <svg viewBox="0 0 300 52" preserveAspectRatio="none" aria-hidden="true"><path stroke="#fff2" d="M0 26H300 M100 0V52 M200 0V52"/><polyline fill="none" stroke="#78ead6" stroke-width="1.6"/><line y1="0" y2="52" stroke="white"/></svg>
 <input type="range" min="0" max="300" value="0" aria-label="${tr('Simulation seconds','再生位置')}">
 <div class="demoRead"><time></time><small>${tr('Confidence score · 0 to 100','信頼スコア · 0〜100')}</small></div></div>
 <div class="demoChoices"><button class="hot play"></button><button class="next">${tr('Next event','次のイベント')} ›</button></div>
 <div class="demoStatus" role="status"></div><div class="demoCompare"></div>
 <p>${tr('Synthetic motion at 20× speed. The score reflects signal quality, not measured accuracy. No phone sensors or notifications.','模擬走行を20倍速で再生。スコアは実測精度ではありません。端末センサーと通知は使いません。')}</p>`;
 let mode,frames,t=0,timer,serial=0;
 const play=q('.play'),next=q('.next'),range=q('input'),status=q('.demoStatus');
 function stop(){clearInterval(timer);timer=null;play.textContent=tr('▶ Play','▶ 再生')}
 function draw(){
  const r=frames[t],event=r.alert;
  range.value=t;
  q('em').style.left=(100*(r.i+r.progress)/3)+'%';
  q('strong').textContent=r.pause?tr('No samples','欠測'):r.hold&&r.i<3?tr('Check station','駅を確認'):r.source==='between'?tr('Toward ','方面 ')+name(ids[r.i+1]):name(ids[r.i]);
  q('output').textContent=r.pause?'…':r.confidence+' / 100';
  q('time').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+' / 5:00';
  q('line').setAttribute('x1',t);q('line').setAttribute('x2',t);
  q('.demoCompare').textContent=tr('GPS only','GPSのみ')+'  '+ids[r.gps]+'     /     '+tr('Fusion','統合')+'  '+ids[r.i];
  const message=!event?tr('Start confirmed at Ueno','上野から出発'):event.type==='arrive'?tr('Arrival alert · Confirm Asakusa on the sign','到着通知 · 浅草の表示を確認'):event.type==='check'?tr('Tracking paused · Confirm your station after the gap','欠測により停止 · 現在駅を確認'):mode==='fix'&&event.i===2?tr('Two GPS fixes · Tawaramachi confirmed','GPSを2回取得 · 田原町'):tr('Estimated stop · ','推定停車駅 · ')+name(ids[event.i]);
  if(status.textContent!==message)status.textContent=message;
  next.disabled=!frames.some(x=>x.t>t&&x.alert?.at===x.t);
  if(t===300){stop();play.textContent=tr('↻ Replay','↻ 再生')}
 }
 async function load(k){
  const seq=++serial;stop();mode=k;frames=null;
  root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===k));
  play.disabled=next.disabled=range.disabled=true;status.textContent=tr('Computing…','計算中…');
  try{
   const data=await call('rehearsal',k);
   if(seq!==serial||!root.isConnected)return;
   frames=data;play.disabled=range.disabled=false;
   q('polyline').setAttribute('points',frames.map(r=>r.t+','+(51-r.confidence/2)).join(' '));
   draw()
  }catch{status.textContent=tr('Replay unavailable. Check offline files.','オフラインファイルを確認してください。')}
 }
 root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>load(b.dataset.mode));
 play.onclick=()=>{
  if(timer){stop();return}
  if(t===300)t=0;
  play.textContent=tr('Ⅱ Pause','Ⅱ 一時停止');
  timer=setInterval(()=>{
   if(!root.isConnected||!root.closest('dialog[open]')||document.hidden)return stop();
   t++;draw()
  },50)
 };
 next.onclick=()=>{stop();t=frames.find(x=>x.t>t&&x.alert?.at===x.t)?.t??300;draw()};
 range.oninput=()=>{stop();t=+range.value;draw()};
 load('tunnel')
}
