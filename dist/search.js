import initRu,{VectorDB} from './vendor/ruvector_wasm.js';
import {createRanker,features} from './vendor/fann/ranker.js';

const norm = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]/gu,'').replace(/駅$|station$/,'');
const alias={G01:['Shibuya Crossing','Hachiko'],G19:['Sensoji','Kaminarimon'],G16:['Ueno Park'],Z14:['Tokyo Skytree','スカイツリー'],C03:['Harajuku','Meiji Shrine'],M14:['National Diet Building'],C10:['Imperial Palace'],M10:['Shinjuku Gyoen'],H16:['Akiba'],G08:['Shinbashi'],G11:['Nihonbashi'],Y14:['市ヶ谷'],G04:['Aoyama Itchome'],H22:['Kita Senju']};
const dim=512;
function vector(str){
  const s=norm(str),v=new Float32Array(dim);
  for(let i=0;i<s.length;i++){
    let h=0;
    for(let j=i;j<s.length&&j<i+3;j++){
      h=(Math.imul(h,16777619)^s.charCodeAt(j))>>>0;
      v[h%dim]+= j===i?.28:j===i+1?1:.58;
    }
  }
  return v;
}
export async function searchIndex(stations,wasm){
  const state={};
  const data=stations.map(s=>({s,n:norm(s.en),j:norm(s.ja),aliases:s.codes.flatMap(c=>alias[c]||[]).map(norm),codes:s.codes.map(norm)}));
  const [db,rank]=await Promise.all([
    initRu(wasm).then(()=>{let d=new VectorDB(dim,'cosine',false);for(let {s} of data)d.insert(vector(s.en),s.id);state.vectors=d.len();return d}).catch(e=>{console.warn(e);return null}),
    createRanker().then(f=>{state.neural=f.backend;return f}).catch(e=>{console.warn(e);return null})
  ]);
  const direct=new Map();
  for(const {s,n,j,codes} of data)for(const key of [n,j,...codes])direct.set(key,s.id);
  function find(input){
    const q=norm(input.slice(0,75));if(!q)return [];
    if(direct.has(q))return [direct.get(q)];
    let candidates=new Map();
    if(db)for(const h of db.search(vector(q),32)){candidates.set(h.id,Math.max(0,1-h.score));h.free()}
    const matched=[];
    for(const item of data){
      const {s,n,j,codes,aliases}=item;
      const cls=[codes.includes(q)||n===q||j===q,aliases.includes(q),n.startsWith(q)||j.startsWith(q)||codes.some(c=>c.startsWith(q)),n.includes(q)||j.includes(q),aliases.some(a=>a.includes(q))].indexOf(true);
      if(cls!==-1||(q.length>=3&&(!db||candidates.has(s.id))))matched.push({s,cls,feat:features(q,s.en,candidates.get(s.id))});
    }
    const scores=rank?.batch(matched.map(x=>x.feat));
    return matched.map(({s,cls,feat},i)=>{
      const score=(cls===-1 ? 0: 12-2*cls)+(scores?.[i]??feat[0])*.68+feat[0]*.28+feat[3]*.04;
      return {id:s.id,score,keep:cls!==-1||(feat[0]>=.46&&score>.26)}
    }).filter(x=>x.keep).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,16).map(x=>x.id)
  }
  // Reuse the station model for lexical similarity only. Topic membership and
  // travel budgets are deterministic, never inferred by the ranker.
  function placeIndex(rows){
    if(!db)return null;
    const terms=new Map();
    for(const r of rows)for(const name of r.names){
      if(!/^[a-z ]{4,}$/.test(name))continue;
      if(!terms.has(name))terms.set(name,new Set());
      terms.get(name).add(r.id)
    }
    const words=[...terms.keys()],store=new VectorDB(dim,'cosine',false);
    words.forEach((w,i)=>store.insert(vector(w),String(i)));
    function lookup(q){
      const pool=[];
      for(const hit of store.search(vector(q),18)){
        const name=words[Number(hit.id)],cosine=1-hit.score;hit.free();
        if(cosine<.38)continue;
        const feat=features(q,name,cosine);
        if(feat[0]>=.72)pool.push({name,feat})
      }
      const scores=pool.length?rank?.batch(pool.map(x=>x.feat)):null;
      const out=new Map();
      pool.forEach(({name,feat},i)=>{
        const value=.60*feat[0]+.25*feat[3]+.15*(scores?.[i]??feat[0]);
        for(const id of terms.get(name))out.set(id,Math.max(value,out.get(id)||0))
      });
      return out
    }
    lookup.count=store.len();
    return lookup
  }
  return {find,state,placeIndex};
}
