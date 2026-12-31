// Bilingual retrieval over the bundled guide. No remote embeddings or personal data.
import {guides} from './guides.js';
const topics=[
 ['sushi|寿司|すし|seafood|fish market|海鮮','H11 Y22'],
 ['market|markets|市場','H11 Y22 G15'],
 ['coffee|cafe|cafes|コーヒー|カフェ|espresso','Z11'],
 ['books|bookstores|bookshops|古本|本屋|古書','Z07'],
 ['noodles|soba|蕎麦|そば','G13'],
 ['cherry blossoms|cherry blossom|sakura|hanami|桜|花見','G16 M10'],
 ['garden|gardens|庭園','M22 M10 C10'],
 ['temples|temple|寺院|お寺','G19 I05 T12'],
 ['shrines|shrine|神社|神宮','C03 C14 T12'],
 ['skyline|observatory|observation deck|panoramic|展望台|夜景','Z14 E21 E28 Y10'],
 ['street food|snacks|食べ歩き|屋台','G19b G15 H11 I15'],
 ['museum|museums|美術館|博物館','H04 G16'],
 ['anime|gaming|games|manga|arcades|アニメ|ゲーム','H16'],
 ['sumo|wrestling|相撲','E12'],['kabuki|theater|theatre|歌舞伎','H10'],
 ['kitchen|cookware|kitchenware|調理器具','G18'],
 ['yakitori|izakaya|居酒屋|焼き鳥','G08'],
 ['monja|monjayaki|もんじゃ','Y21'],['aquarium|水族館','Y10']
].map(([words,ids])=>[words.split('|'),ids.split(' ')]);
const categories={food:'food gourmet グルメ 食事',shops:'shops shopping 買い物',history:'history historical 歴史',culture:'culture 文化',parks:'parks park 公園',views:'views view 眺望'};
const clean=x=>x.normalize('NFKC').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').replace(/[-・]/g,' ').trim();
export function parseIntent(input){
 let text=clean(input.slice(0,90)),limit=null;
 text=text.replace(/(?:(within|under|up to|less than|in|<=|<)\s*)?(\d{1,3})\s*(?:minutes?|mins?|分)(以内|未満)?/u,(_,op,n,suffix)=>{
  limit=Number(n)-Number(['under','less than','<'].includes(op)||suffix==='未満');return ' '
 }).trim().replace(/^(?:find|show me)\s+/,'').replace(/^(?:で|の|に行ける)/,'').trim();
 return {text,limit}
}
function linkGuide(graph,stations){
 const ids=new Map(stations.flatMap(s=>s.codes.map(c=>[c,s.id])));
 const result=new Map(guides.map(p=>[p.id,{stop:ids.get(p.code),tags:p.c}]));
 if(!graph)return result;
 for(const [id,p] of result){
  const add=(pred,value)=>graph.add_triple('<urn:poi:'+id+'>','<urn:guide:'+pred+'>','<urn:value:'+value+'>');
  add('stop',p.stop);for(const tag of p.tags)add('tag',tag)
 }
 const rows=graph.sparql('SELECT ?p ?s ?c WHERE { ?p <urn:guide:stop> ?s . ?p <urn:guide:tag> ?c }').bindings;
 const map=new Map();
 for(const {p,s,c} of rows){
  const id=p.value.slice(8),stop=s.value.slice(10);
  if(!map.has(id))map.set(id,{stop,tags:[]});
  map.get(id).tags.push(c.value.slice(10))
 }
 for(const [id,p] of result){
  const x=map.get(id);
  if(!x||x.stop!==p.stop||x.tags.length!==p.tags.length||!p.tags.every(t=>x.tags.includes(t)))throw Error('Incomplete guide join')
 }
 return map
}
export function discovery(stations,graph,engine){
 const byId=new Map(stations.map(s=>[s.id,s]));
 let links,joined=false;
 try{links=linkGuide(graph,stations);joined=!!graph}catch{links=linkGuide(null,stations)}
 const rows=guides.map(p=>{
  const {stop,tags}=links.get(p.id),s=byId.get(stop);
  const terms=topics.filter(([,ids])=>ids.includes(p.id)).flatMap(([keys])=>keys);
  const names=[p.en,p.ja,s.en,s.ja,...s.codes,...terms].map(clean);
  const corpus=clean([...names,...tags.map(t=>categories[t]),p.keywords,p.story,p.jstory,p.tip,p.jtip].join(' '));
  return {id:p.id,stop,names,tags,corpus}
 });
 const index=engine?.(rows);
 function search(input,minutes){
  const {text,limit}=parseIntent(input);
  const words=text.split(/\s+/),hits=[];
  const fuzzy=text.length>=4&&/^[a-z ]+$/.test(text),sim=fuzzy?index?.(text):null;
  for(const r of rows){
   const time=minutes.get(r.stop);
   if(!Number.isFinite(time)||limit!==null&&time>limit)continue;
   const exact=r.names.includes(text),literal=words.every(w=>r.corpus.includes(w));
   const nearby=sim?.get(r.id);
   if(!literal&&!nearby)continue;
   const tier=!text?0:exact?3:literal?2:1;
   hits.push({id:r.id,time,tier,score:nearby||0})
  }
  hits.sort((a,b)=>b.tier-a.tier||(a.tier===1?b.score-a.score:0)||a.time-b.time||a.id.localeCompare(b.id));
  return {hits:hits.map(x=>x.id),times:hits.map(x=>x.time),limit,joined}
 }
 return {search,joined,count:index?.count||0}
}
