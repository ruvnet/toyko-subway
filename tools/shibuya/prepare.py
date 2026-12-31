"""Build the Shibuya scene from OpenStreetMap ways. Python 3.10+, shapely 2."""
from collections import Counter
from pathlib import Path
import hashlib
import json
import math
import re
import urllib.request
import xml.etree.ElementTree as ET
from shapely.geometry import box, Polygon, LineString, Point
from shapely.geometry.polygon import orient
from shapely import set_precision, get_parts, make_valid
ROOT = Path(__file__).resolve().parent
source = 'https://api.openstreetmap.org/api/0.6/map?bbox=139.69495,35.65495,139.70605,35.66405'
raw = ROOT / 'query.osm'
if not raw.exists():
    req = urllib.request.Request(source, headers={'User-Agent': 'ShibuyaTravelScene/1.0 (+https://github.com/ruvnet/toyko-subway)'})
    with urllib.request.urlopen(req, timeout=60) as response:
        raw.write_bytes(response.read())
root=ET.parse(raw).getroot()
print('source sha256:',hashlib.sha256(raw.read_bytes()).hexdigest())
lat,lon=35.6595,139.7005
# WGS84 local tangent plane. Positive z points south.
radius=6378137
e2=0.00669437999014
phi=math.radians(lat)
q=1-e2*math.sin(phi)**2
sx=radius*math.cos(phi)*math.pi/180/q**.5
sz=radius*(1-e2)*math.pi/180/q**1.5
def coords(e):
    return ((float(e.attrib['lon'])-lon)*sx,(lat-float(e.attrib['lat']))*sz)
nodes={e.attrib['id']:coords(e) for e in root.findall('node')}
bounds=box(-500,-500,500,500)
origin=Point(0,0)
def tags(e):
    return {c.attrib['k']:c.attrib['v'] for c in e.findall('tag')}
def numeric(s):
    m=re.match(r'(-?\d+(?:\.\d+)?)',s or '')
    return float(m.group(1)) if m else 0
def height(t,p):
    h=numeric(t.get('height'))
    if h > 0: return 'height tag',h
    n=numeric(t.get('building:levels'))
    if n>0:return 'level estimate',n*3.65
    return 'footprint estimate',max(4,min(26,math.sqrt(p.area)*1.28))
def road(t):
    if t.get('tunnel','no')!='no' or t.get('indoor','no')!='no' or numeric(t.get('layer'))<0 or numeric(t.get('level'))<0 or t.get('area')=='yes':return
    if t.get('railway') in ('rail','light_rail'):return 'rail'
    if t.get('waterway') in ('river','stream','canal'):return 'water'
    h=t.get('highway','')
    if h in ('pedestrian','footway','cycleway','path','steps'):return 'path'
    if h in ('motorway','trunk','primary','secondary') or numeric(t.get('lanes'))>=3:return 'major'
    if h in ('tertiary','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link') or numeric(t.get('lanes'))>=2:return 'road'
    if h in ('unclassified','residential','living_street','service'):return 'street'
def flat(pts):
    return [int(c) if int(c)==c else round(c,1) for pt in pts for c in pt]
b=[]
r=[]
heights=Counter()
for way in root.findall('way'):
    t=tags(way)
    building=t.get('building') not in (None,'no','roof','bridge')
    kind=road(t)
    if not building and not kind:continue
    pts=[nodes[n.attrib['ref']] for n in way.findall('nd')]
    if building and len(pts)>3 and pts[0]==pts[-1]:
        geom=make_valid(Polygon(pts))
        for p in get_parts(geom.intersection(bounds)):
            if not isinstance(p,Polygon) or p.area < 6:continue
            hsource,h=height(t,p)
            # Preserve curb detail at the crossing, simplify distant silhouettes.
            near=p.distance(origin)<105
            ps=p.simplify(.18 if near else .65)
            for g in get_parts(set_precision(ps,.1 if near else .5)):
                if not isinstance(g,Polygon) or g.area < 6:continue
                ring=flat(list(orient(g,1).exterior.coords)[:-1])
                b.append([round(h,1),ring])
                heights[hsource]+=1
    if kind and len(pts)>1:
        for line in get_parts(LineString(pts).intersection(bounds)):
            if not isinstance(line,LineString) or line.length<.5:continue
            near=line.distance(origin)<105
            seg=line.simplify(.12 if near else .45)
            fq=flat(list(set_precision(seg,.1 if near else .5).coords))
            if len(fq)>=4:r.append([kind,fq])
data={'b':b,'r':r,'copyright':'© OpenStreetMap contributors https://www.openstreetmap.org/copyright','license':'https://opendatacommons.org/licenses/odbl/1-0/','origin':[lat,lon],'units':'metres east, south','heightSources':dict(heights)}
out=ROOT/'city.json'
out.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
print('buildings:',len(b),heights)
print('paths:',len(r),Counter(t for t,v in r))
print('size:',out.stat().st_size,'sha256:',hashlib.sha256(out.read_bytes()).hexdigest())
print('scales:',sx,sz)
for h,f in b:
    assert h>0 and h<300
    p=Polygon(zip(f[::2],f[1::2]))
    assert p.is_valid and p.exterior.is_ccw and len(f)>=6
for h,f in r:
    assert len(f)>=4 and len(f)%2==0
    assert all(-500<=x<=500 for x in f)
