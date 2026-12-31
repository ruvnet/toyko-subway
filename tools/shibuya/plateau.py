"""Extract 12 textured buildings in Shibuya from Japan MLIT 2025 Project PLATEAU.
Dependencies: numpy, shapely, DracoPy and Pillow with WebP. See README.md.
"""
import io
import json
import struct
import hashlib
from pathlib import Path
from collections import defaultdict
from urllib.request import urlopen
import DracoPy
import numpy as np
from PIL import Image
from shapely.geometry import Polygon
from shapely import unary_union

root=Path(__file__).resolve().parent
base_url="https://assets.cms.plateau.reearth.io/assets/16/b016d3-42ef-4428-ad99-d229310b39fd/13113_shibuya-ku_pref_2025_citygml_1_op_bldg_3dtiles_13113_shibuya-ku_lod2"
tile_digest = {
 503: "2bac24489b5f8ec93a2cfc86a1093b4b466615e9938800b8c9e0cdf98de51d59",
 518: "26e32b079dce7119f2c1be285156ddc11dd2168c997bb16fb927df1056d02b8f"
}
def read(tile):
 path=root/'tmp'/f'{tile}.b3dm'
 if path.exists():
  r=path.read_bytes()
 else:
  with urlopen(f'{base_url}/data/data{tile}.b3dm',timeout=35) as response:
   r=response.read(7_000_000)
 if hashlib.sha256(r).hexdigest()!=tile_digest[tile]:
  raise ValueError(f'Source tile {tile} changed. Verify building IDs and source licence.')
 a,b,c,d=struct.unpack_from('<IIII',r,12)
 fh=json.loads(r[28:28+a]);bh=json.loads(r[28+a+b:28+a+b+c])
 glb=r[28+a+b+c+d:]
 n=struct.unpack_from('<I',glb,12)[0]; doc=json.loads(glb[20:20+n]);binchunk=glb[28+n:]
 return fh,bh,doc,binchunk
def extract(tile):
 fh,bh,d,v=read(tile)
 def view(n):
  buff=d['bufferViews'][n];i=buff['byteOffset'];return v[i:i+buff['byteLength']]
 tex=Image.open(io.BytesIO(view(0)))
 prim=d['meshes'][0]['primitives'][1]
 drc=DracoPy.decode(view(prim['extensions']['KHR_draco_mesh_compression']['bufferView']))
 return drc,tex,d,bh
lat,lon=np.radians([35.6595,139.7005])
cl,sl,ct,st=np.cos(lon),np.sin(lon),np.cos(lat),np.sin(lat)
N=6378137/np.sqrt(1-0.00669437999014*st**2)
base=[N*ct*cl,N*ct*sl,N*(1-0.00669437999014)*st]
mat=np.array([[-sl,cl,0],[ct*cl,ct*sl,st],[st*cl,st*sl,-ct]])
def local(tile):
 r,t,d,b=extract(tile)
 p=r.points[:,[0,2,1]]*[1.,-1.,1.]
 pts=(p+d['extensions']['CESIUM_RTC']['center']-base)@mat.T
 idx=r.get_attribute_by_unique_id(3)['data'].ravel()
 uv=r.get_attribute_by_unique_id(2)['data']
 return pts,idx,uv,r.faces,t,b
g=json.load(open(root/'city.json'))
polys=[Polygon(zip(f[::2],f[1::2])) for h,f in g['b']]
def islands(uv):
 p=np.arange(len(uv))
 def find(i):
  while i!=p[i]:p[i]=p[p[i]];i=p[i]
  return i
 bypt={}
 for i,tri in enumerate(uv):
  for a,b in tri:
   k=(round(a,2),round(b,2))
   if k in bypt:p[find(i)]=find(bypt[k])
   else:bypt[k]=i
 groups=defaultdict(list)
 for i in range(len(p)):groups[find(i)].append(i)
 return groups.values()
charts=[];skip=set()
for tile,wanted in [(518,[63,57,26,22,62,61,64,67,50]),(503,[18,11,16])]:
 p,ids,uv,f,t,b=local(tile); t.load();uv=uv.astype(float)*t.size
 for i in wanted:
  ff=f[ids[f[:,0]]==i]
  pts=p[ff];coords=uv[ff]
  pts[:,:,1]-=pts[:,:,1].min()
  pts[:,:,1]-=.09
  tri=[Polygon(x[:,[0,2]]) for x in pts]
  area=unary_union([a for a in tri if a.is_valid and a.area>.001])
  hits=[(k,round(poly.intersection(area).area/poly.area,2)) for k,poly in enumerate(polys) if poly.intersects(area)]
  print(tile,i,'hits',hits)
  skip.update(k for k,v in hits if v>.33)
  rects=[]
  for group in islands(coords):
   q=coords[group]
   x,y=np.floor(q.min((0,1))).astype(int);w,h=np.ceil(q.max((0,1))).astype(int)-[x,y]
   if min(w,h)<1:continue
   rects.append((w,h))
   charts.append([pts[group],q-[x,y],t.crop((x,y,x+w,y+h))])
  print(len(rects),sum(a*b for a,b in rects),max(rects,key=lambda a:a[0]*a[1]))
print('charts',len(charts),'nPix',sum(im.width*im.height for p,u,im in charts),'skip',skip)
W=2048
charts.sort(key=lambda c: -max(c[2].size))
def layout(scale):
 rows=[];places=[]
 for i,(pts,q,im) in enumerate(charts):
  w,h=im.size
  if w>h:w,h=h,w
  w,h=max(1,round(w*scale))+4,max(1,round(h*scale))+4
  occupied=[(W-left-w,n) for n,(left,y,height) in enumerate(rows) if W-left>=w and height>=h and height<h*1.23]
  if occupied:
   n=min(occupied)[1]
  else:
   y=rows[-1][1]+rows[-1][2] if rows else 0
   rows.append([0,y,h]);n=len(rows)-1
  places.append([rows[n][0],rows[n][1],w,h])
  rows[n][0]+=w
 return places,rows[-1][1]+rows[-1][2]
for s in range(100,40,-1):
 pos,height=layout(s/100)
 if height<=W:break
print('scale',s,height)
atlas=Image.new('RGB',(W,W),(68,68,68));data=[]
for (p,q,im),(x,y,w,h) in zip(charts,pos):
 if im.width>im.height:
  im=im.transpose(Image.Transpose.TRANSPOSE);q=q[...,::-1]
 uvs=q/[im.width,im.height]*[w-4,h-4]+[x+2,y+2]
 img=im.resize((w-4,h-4),Image.Resampling.LANCZOS)
 atlas.paste(Image.fromarray(np.pad(np.array(img),((2,2),(2,2),(0,0)),mode='edge')),(x,y))
 data.append(np.concatenate((p,uvs/W),axis=-1))
out=np.concatenate(data).astype('<f4')
assert np.all(np.isfinite(out)) and out[:,:,3:].min()>=0 and out[:,:,3:].max()<=1
print('triangles',len(out),'bounds',out.min((0,1)),out.max((0,1)))
with open(root/'crossing.bin','wb') as fp:
 np.asarray([len(skip),*sorted(skip)],dtype='<u4').tofile(fp)
 out.tofile(fp)
atlas.save(root/'crossing.webp',quality=85,method=5)
