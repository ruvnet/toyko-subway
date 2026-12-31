// Local-only station sign OCR. Input and intermediate images remain in memory.
const supported=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));
const nameOfCore=supported?'tesseract-core-simd-lstm':'tesseract-core-lstm';
importScripts('./fflate.js','./'+nameOfCore+'.js');
let ready;
async function binary(name){
  const r=await fetch('./'+name+'.bin',{mode:'same-origin'});
  if(!r.ok)throw Error('Missing local scanner asset.');
  const data=new Uint8Array(await r.arrayBuffer());
  return data[0]===31&&data[1]===139?fflate.gunzipSync(data):data;
}
async function openEngine(){
  const [wasmBinary,data]=await Promise.all([binary(nameOfCore),binary('eng')]);
  const core=await TesseractCore({wasmBinary,TesseractProgress(){}});
  core.FS.writeFile('/eng.traineddata',data);
  const api=new core.TessBaseAPI();
  if(api.Init(null,'eng',1))throw Error('OCR initialization failed.');
  core.FS.unlink('/eng.traineddata');
  api.SetVariable('tessedit_char_whitelist','GAMHIZTSCNFEYbB0123456789');
  return function recognize(gray,w,h,mode){
    const header=new TextEncoder().encode('P5\n'+w+' '+h+'\n255\n');
    const pgm=new Uint8Array(header.length+gray.length);
    pgm.set(header);pgm.set(gray,header.length);
    core.FS.writeFile('/input',pgm);
    try{
      if(api.SetImageFile(1,0)!==0)return {text:'',score:0};
      api.SetSourceResolution(300);api.SetPageSegMode(mode);
      api.Recognize(null);
      const text=api.GetUTF8Text().replace(/\s+/g,'');
      return {text,score:api.MeanTextConf()};
    } finally {api.Clear();core.FS.unlink('/input')}
  }
}
function threshold(gray){
  let sum=0,peak=0,t=128,n=0,left=0;
  const hist=new Uint32Array(256);
  for(const v of gray){hist[v]++;sum+=v}
  for(let i=0;i<255;i++){
    n+=hist[i];left+=i*hist[i];if(!n||n===gray.length)continue;
    const score=(sum*n-left*gray.length)**2/(n*(gray.length-n));
    if(score>peak){peak=score;t=i}
  }
  return t;
}
// Remove connected frames, including the subway line ring. Keep both
// short and tall glyphs so a letter above two digits stays recognizable.
function clean(gray,w,h,t,invert){
  const mask=gray.map(v=>Number((v<=t)!==invert));
  const queue=new Int32Array(gray.length),dest=new Uint8Array(gray.length).fill(255);
  let count=0;const boxes=[];
  for(let i=0;i<mask.length;i++)if(mask[i]){
    let minx=w,maxx=0,miny=h,maxy=0,length=1;
    queue[0]=i;mask[i]=0;
    for(let j=0;j<length;j++){
      const k=queue[j],x=k%w,y=(k/w)|0;
      minx=Math.min(minx,x);maxx=Math.max(maxx,x);
      miny=Math.min(miny,y);maxy=Math.max(maxy,y);
      for(const n of [k-w,k+w,x?k-1:-1,x+1<w?k+1:-1])if(mask[n]){mask[n]=0;queue[length++]=n}
    }
    if(maxy-miny<h*.09||maxy-miny>h*.96||maxx-minx>w*.68||length<gray.length*.0007)continue;
    count++;boxes.push({minx,maxx,miny,maxy,length});
    for(let j=0;j<length;j++)dest[queue[j]]=0;
  }
  // I is a single vertical stroke on many Mita line signs. Only recover it
  // when it is a distinct, solid component above or left of the two digits.
  if(count===3){
    boxes.sort((a,b)=>a.miny-b.miny);
    const vertical=boxes[0].maxy<Math.min(boxes[1].miny,boxes[2].miny);
    if(!vertical)boxes.sort((a,b)=>a.minx-b.minx);
    const [a,b,c]=boxes,ww=a.maxx-a.minx+1,hh=a.maxy-a.miny+1;
    const align=vertical?Math.abs((a.minx+a.maxx)/2-w/2)<w*.13:a.maxx<b.minx;
    const ht=((b.maxy-b.miny)+(c.maxy-c.miny))/2;
    dest.hasI=align&&ww/hh<.37&&ww/hh>.075&&a.length/(ww*hh)>.84&&hh>ht*.6&&hh<ht*1.55;
  }
  return count>=2&&count<18?dest:null;
}
function decode({width:w,height:h,pixels},recognize){
  const gray=new Uint8Array(w*h);
  for(let i=0,j=0;i<gray.length;i++,j+=4){
    const y=(pixels[j]*77+pixels[j+1]*150+pixels[j+2]*29)>>8;
    gray[i]=255-Math.round((255-y)*pixels[j+3]/255);
  }
  const code=/^(?:[GAMHIZTSCNFEY]|M[bB])\d{2}$/;
  const guesses=[];let stem=false;
  function attempt(image,mode){
    const r=recognize(image,w,h,mode);
    if(r.text)guesses.push(r);
    return code.test(r.text)&&r.score>82;
  }
  if(attempt(gray,6))return guesses[0].text;
  const t=threshold(gray);
  for(const inv of [false,true]){
    const stripped=clean(gray,w,h,t,inv);
    if(stripped?.hasI)stem=true;
    if(stripped&&(attempt(stripped,6)||w>h*1.2&&attempt(stripped,7)))break;
  }
  if(w>h*1.2&&!guesses.some(g=>code.test(g.text)))attempt(gray,8);
  const byScore=(a,b)=>b.score-a.score;
  const best=guesses.filter(g=>code.test(g.text)).sort(byScore)[0]?.text;
  if(!best&&stem){
    const found=guesses.filter(g=>/^1?(0[1-9]|1[0-9]|2[0-7])$/.test(g.text)).sort(byScore)[0];
    if(found)return 'I'+found.text.slice(-2);
  }
  return best||guesses.sort(byScore)[0]?.text||'';
}
self.onmessage=async({data})=>{
  try{
    ready??=openEngine();
    const engine=await ready;
    if(data.prepare){self.postMessage({id:data.id,text:'ready'});return}
    const text=decode(data,engine);
    data.pixels.fill(0);
    self.postMessage({id:data.id,text});
  }catch{
    self.postMessage({id:data.id,error:'Could not read the station sign.'});
  }
};
