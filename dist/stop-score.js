import init,{VectorDB} from './vendor/ruvector_wasm.js';
import {loadRuntime} from './vendor/fann/src/index.js';
import model from './stop-model.js';
const examples=[[.8,.9,.88,.03],[.51,.65,.7,.04],[1,1,1,0],[.2,.9,.9,.04],[.85,.85,.2,.02],[.9,.85,.8,.52],[.9,.25,.85,.02]];
const vector=f=>Float32Array.of(...f,.75);
export async function scoring(wasm){
 const [,rt]=await Promise.all([init(wasm),loadRuntime()]);
 const nn=rt.prepare(model,{maxRows:1}),db=new VectorDB(5,'cosine',false);
 examples.forEach((x,i)=>db.insert(vector(x),String(i)));
 return f=>{
  const hits=db.search(vector(f),3);let votes=0;
  for(const h of hits){if(Number(h.id)<3)votes+=1/3;h.free()}
  return .70*nn.predict(Float64Array.from(f),1)[0]+.30*votes
 }
}
