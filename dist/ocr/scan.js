// A classic worker is used to run the Emscripten core. Assets resolve locally
// against this module, so no CDN, upload, telemetry or browser database is used.
let worker, job, serial=0;
export function dispose(){
  worker?.terminate();
  worker=null;
  if(job){
    clearTimeout(job.timeout);
    job.reject(new DOMException('Scan cancelled','AbortError'));
    job=null;
  }
}
export async function readSign(canvas){
  if(job)throw new Error('The scanner is busy.');
  if(!canvas?.width||!canvas?.height)throw new Error('Empty sign image.');
  let source=canvas;
  const scale=Math.min(4,680/Math.max(canvas.width,canvas.height));
  if(scale<1||scale>1.8){
    source=document.createElement('canvas');
    source.width=Math.max(1,Math.round(canvas.width*scale));
    source.height=Math.max(1,Math.round(canvas.height*scale));
    const ctx=source.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(canvas,0,0,source.width,source.height);
  }
  const {width,height}=source;
  const pixels=source.getContext('2d').getImageData(0,0,width,height).data;
  return processFrame({width,height,pixels},[pixels.buffer])
}
export function prepare(){return processFrame({prepare:true},[])}
function processFrame(message,transfers){
  if(job)throw new Error('The scanner is busy.');
  if(!worker){
    const instance=new Worker(new URL('./reader.js',import.meta.url));
    worker=instance;
    instance.onmessage=({data})=>{
      if(!job||job.id!==data.id||worker!==instance)return;
      clearTimeout(job.timeout);
      const current=job;
      job=null;
      if(data.error){current.reject(new Error(data.error));dispose()}
      else current.resolve(data.text);
    };
    instance.onerror=()=>{
      if(worker!==instance)return;
      if(job){clearTimeout(job.timeout);job.reject(new Error('Station scanner unavailable.'));job=null}
      dispose();
    }
  }
  return new Promise((resolve,reject)=>{
    const id=++serial;
    const timeout=setTimeout(()=>{
      if(job?.id!==id)return;
      job=null;reject(new Error('Scanner timed out.'));dispose();
    },35000);
    job={id,resolve,reject,timeout};
    worker.postMessage({id,...message},transfers);
  });
}
