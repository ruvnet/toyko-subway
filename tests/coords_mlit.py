"""Extract Tokyo subway station segments and schematic station reference centers.

Adapted from Japan Ministry of Land, Infrastructure, Transport and Tourism (MLIT),
National Land Numerical Information, Railway Data N02, 31 December 2025.
https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html
CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
Download once via curl -fsSL https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-25/N02-25_GML.zip -o mlit25.zip
Run python3 coords_mlit.py mlit25.zip dist/network.json
JGD2011 geographic degrees. Output [latitude,longitude], approximate WGS84
for nearest station matching. No survey grade transformation is applied.
"""
import hashlib, json, math, sys, zipfile
from pathlib import Path
from collections import defaultdict
from statistics import mean

source = Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest() == 'aaf76af133b2e771e538fabc4646d2e443dc1d5a67b221382a28d744e706cc9f'
network=json.loads(Path(sys.argv[2]).read_text('utf-8'))
with zipfile.ZipFile(source) as z:
    features=json.loads(z.read('N02-25_GML/UTF-8/N02-25_Station.geojson'))['features']
stations={s['ja'].replace('ケ','ヶ'):s for s in network['stations']}
assert len(stations)==216
lines={v['ja']:k for k,v in network['lines'].items()}
segments=defaultdict(list)
for feature in features:
    p=feature['properties']
    if p['N02_004'] not in ('東京都','東京地下鉄') or '号線' not in p['N02_003']: continue
    line=lines[p['N02_003'].split('号線')[-1].removesuffix('分岐線')]
    station=stations[p['N02_005'].replace('ケ','ヶ')]
    assert line in [code[0] for code in station['codes']], (line,station)
    assert feature['geometry']['type']=='LineString'
    points=[[round(lat,6),round(lng,6)] for lng,lat in feature['geometry']['coordinates']]
    assert len(points)>=2 and all(35.53 < lat < 35.85 and 139.5 < lng < 140 for lat,lng in points)
    segments[station['id']].append(points)
assert len(segments)==216
def meters(a,b):
    return math.hypot((a[0]-b[0])*110940,(a[1]-b[1])*90500)
def center(points):
    # Halfway along each polyline, independent of vertex density.
    legs=[(a,b,meters(a,b)) for a,b in zip(points,points[1:])]
    remaining=sum(d for a,b,d in legs)/2
    for a,b,d in legs:
        if d and remaining<=d:
            return [u+(v-u)*remaining/d for u,v in zip(a,b)]
        remaining-=d
    return points[0]
centers={key:[round(mean(axis),6) for axis in zip(*map(center,paths))] for key,paths in segments.items()}
for key,p in centers.items():
    assert max(meters(p,pt) for path in segments[key] for pt in path)<650
for filename,output in [('coords_auto.json',centers),('coords_segments.json',segments)]:
    Path(filename).write_text(json.dumps(output,sort_keys=True,separators=(',',':'))+'\n')
print(len(centers),'stations,',sum(map(len,segments.values())),'segments,',sum(len(p) for paths in segments.values() for p in paths),'vertices')
print('Largest complex radii in metres:',sorted((round(max(meters(p,pt) for path in segments[key] for pt in path)),key) for key,p in centers.items())[-8:])
for key in ['G18','G01','G19','M17','Z14']:print(key,centers[key],segments[key])
