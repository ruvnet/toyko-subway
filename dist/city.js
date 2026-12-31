// Decorative texture anchored to the diagram. None of these blocks are walking routes.
function pen(c,p,col,w){c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}
function fill(c,p,col){c.fillStyle=col;c.fill(p)}
function tilePattern(ctx){
 const tile=document.createElement('canvas');tile.width=tile.height=1024;
 const g=tile.getContext('2d');
 let seed=1557;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 g.fillStyle='#0c162b';g.fillRect(0,0,1024,1024);
 const areas=[
  ['M-2 -2H531L453 235L187 389L-2 290Z',.24],
  ['M531 -2H1026V334L829 528L453 235Z',-.25],
  ['M-1 290L187 389L342 654L210 1026H-1Z',-.51],
  ['M187 389L453 235L829 528L634 761L342 654Z',.365],
  ['M342 654L634 761L829 528L1026 334V1026H210Z',-.13]
 ];
 for(const [p,a] of areas){
  const clip=new Path2D(p);g.save();g.clip(clip);g.translate(512,512);g.rotate(a);
  for(let x=-750;x<750;){
    const width=26+Math.round(rand()*34);
    for(let y=-750;y<750;){
      const h=16+Math.round(rand()*34);
      g.fillStyle=['#121f35','#101d33','#14223a','#132038','#101c32'][Math.floor(rand()*5)];
      g.fillRect(x+1,y+1,width-3,h-3);
      if(rand()>.18){
       g.fillStyle='#09162b88';g.fillRect(x+width*.52,y+1,2,h-3);
       g.fillStyle='#87aff114';g.fillRect(x+4,y+5,width*.38,2)
      }
      if(rand()<.18){g.fillStyle=rand()<.5?'#ffc98285':'#8fcfff77';g.fillRect(x+4,y+3,2.5,2.5)}
      y+=h+(rand()>.93?5:0)
    }
    x+=width+(rand()>.8?4:0)
  }
  g.restore();pen(g,clip,'#0c172c',8);pen(g,clip,'#20324c',2.5)
 }
 return ctx.createPattern(tile,'repeat')
}
const shapes=[
 'M1787 1271L1840 1212Q1854 1202 1877 1210L1930 1229L2011 1289L2025 1389L2004 1410H1889L1804 1394L1779 1340Z',
 'M685 1742L752 1632L824 1620L887 1630L934 1694L913 1771L856 1819H773L731 1812Z',
 'M1092 1358L1113 1322L1274 1321L1352 1385L1320 1462L1290 1498L1180 1515L1113 1461Z',
 'M2330 376L2411 366L2493 399L2496 510L2438 524L2372 494Z',
 'M2052 1851L2082 1813H2121V1911H2062Z',
 'M1742 2240L1776 2202H1875L1903 2240L1881 2303L1812 2318L1750 2294Z',
 'M1380 73L1495 17L1650 44L1620 158L1490 188L1405 141Z',
 'M2295 2000L2412 1935L2585 2025L2510 2114L2356 2077Z',
 'M300 434L393 387L470 452L401 512L326 488Z',
 'M3240 1389L3360 1368L3354 1455L3304 1478L3240 1464Z'
].map(s=>new Path2D(s));
export function city(g,bay,rivers){
 const texture=tilePattern(g);
 // Cache the park canopy in one texture rather than drawing hundreds of leaves on every drag.
 const grove=document.createElement('canvas');grove.width=grove.height=180;
 const h=grove.getContext('2d');h.fillStyle='#0f3740';h.fillRect(0,0,180,180);
 for(let i=1;i<170;i++){
  const x=(Math.sin(i*10.6)*3100%210+210)%210-15,y=(Math.cos(i*13.311)*3729%210+210)%210-15;
  h.beginPath();h.arc(x,y,5+i%9,0,Math.PI*2);h.fillStyle=['#115047','#18434b','#155750','#0f4340','#1f594e'][i%5];h.fill();
  h.beginPath();h.arc(x-1,y-2,3+i%9,-2.95,-.81);h.strokeStyle='#73cea539';h.lineWidth=2;h.stroke()
 }
 const park=g.createPattern(grove,'repeat');
 // Seigaiha wave tile, painted once and clipped to the bay.
 const tile=document.createElement('canvas');tile.width=144;tile.height=72;
 const wave=tile.getContext('2d');wave.lineWidth=2;wave.strokeStyle='#73c9db64';
 for(let j=0;j<4;j++)for(let i=-1;i<2;i++){
  const x=i*144+(j%2?0:72),y=j*36;
  wave.beginPath();wave.arc(x,y,72,Math.PI,2*Math.PI);
  wave.save();wave.globalCompositeOperation='destination-out';wave.fill();wave.restore();
  for(let r=12;r<=72;r+=12){wave.beginPath();wave.arc(x,y,r,Math.PI,2*Math.PI);wave.stroke()}
 }
 const ocean=g.createPattern(tile,'repeat');
 return function paint(v,w,h,detail,subdued){
  const k=v.k,x=-v.x/k,y=-v.y/k;
  g.save();g.translate(v.x,v.y);g.scale(k,k);
  if(detail){
   g.globalAlpha=subdued?.33:.75;g.fillStyle=texture;g.fillRect(x,y,w/k,h/k);
   g.globalAlpha=subdued?.35:.65;
   shapes.forEach((shape,i)=>{pen(g,shape,i===0?'#15466a':'#0b232f',i===0?14:8);fill(g,shape,park);pen(g,shape,'#286257',2.4)})
  }
  g.globalAlpha=subdued?.59:1;
  let color=g.createLinearGradient(2900,100,3430,2350);
  color.addColorStop(0,'#122b49');color.addColorStop(.55,'#144265');color.addColorStop(1,'#133152');
  const breadth=[49,72,18,14];
  for(let i=0;i<rivers.length;i++){
    const p=rivers[i],sz=breadth[i];pen(g,p,'#08192c',sz+13);pen(g,p,'#245177',sz+3);pen(g,p,color,sz);
    if(detail&&i<=1){pen(g,p,'#18345199',sz-12);pen(g,p,'#183d5e',sz-16)}
  }
  pen(g,bay,'#0a192a',10);pen(g,bay,'#29587e',5);fill(g,bay,color);
  if(detail){
   g.save();g.clip(bay);pen(g,bay,'#306085',36);pen(g,bay,'#15395a',33);pen(g,bay,'#24547e',14);pen(g,bay,'#143253',11);fill(g,bay,ocean);g.restore()
  }
  g.restore()
 }
}
