import json,pathlib
p=pathlib.Path('ios/App/stops.json')
rows=json.loads(p.read_text())[:216]
d=json.load(open('dist/transit.json'))
assert [r['id'] for r in rows]==d['native']
for i,(en,ja,lon,lat,_) in enumerate(d['nodes'][216:],216):
 rows.append(dict(id='T'+str(i),en=en,ja=ja,lon=lon,lat=lat,codes=[]))
p.write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')))
