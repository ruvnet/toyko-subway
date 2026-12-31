"""Compile Toei open GTFS and ODPT public snapshots into a compact, local timetable.
Arguments: public feed directory containing toei.zip, BusroutePattern, stopsToei,
fareToei, StationTimetable. Source URLs and attribution in dist/service.js."""
import zipfile,sys,io,json,csv,collections
root=sys.argv[1]+'/'
def read(name):return json.load(open(root+name))
data=json.load(open('dist/transit.json'))
z=zipfile.ZipFile(root+'toei.zip')
def table(name):return csv.DictReader(io.TextIOWrapper(z.open(name+'.txt'),encoding='utf-8-sig'))
def clock(x):return int(x[:2])*60+int(x[3:5])
def tail(s):return s.split(':')[-1].split('.',1)[-1]
st={tail(r['owl:sameAs']):data['codes'][r['odpt:stationCode'].replace('-','')] for r in read('stopsToei') if r.get('odpt:stationCode','').replace('-','') in data['codes'] and r['odpt:railway'].split('.')[-1] in ['Mita','Shinjuku','Oedo','Asakusa']}
fare={}
for r in read('fareToei'):
 a,b=[st.get(tail(r['odpt:'+k+'Station'])) for k in ['from','to']]
 if None not in (a,b):fare[str(a)+','+str(b)]=r['odpt:ticketFare']
rail=collections.defaultdict(list)
for r in read('StationTimetable'):
 a=st.get(tail(r['odpt:station']))
 if a==None:continue
 code=r['odpt:railway'].split('.')[-1];day=r['odpt:calendar'].split(':')[-1];direction=r['odpt:railDirection'].split('.')[-1].split(':')[-1]
 dest=collections.defaultdict(list)
 for x in r['odpt:stationTimetableObject']:
  name=(x.get('odpt:destinationStation') or [direction])[0].split('.')[-1]
  dest[name].append(clock(x['odpt:departureTime']))
 for name,times in dest.items():rail[a].append([code,day,name,times])
bus={};poles={};seen=collections.Counter()
for r in read('BusroutePattern'):
 code=r['odpt:busroute'].split('.')[-1];i=next(i for i,l in enumerate(data['lines']) if l[0]=='B' and l[1]==code);v=seen[i];seen[i]+=1
 ids=data['lines'][i][5][v]
 for p,s in zip(r['odpt:busstopPoleOrder'],ids):poles[p['odpt:busstopPole'].split('.',1)[-1]]=s
 key=r['odpt:pattern'].zfill(5)+'-'+r['odpt:direction'];bus[key]=[i,v,[],None]
calendar={r['service_id']:[r['start_date'],r['end_date'],[int(i) for i in list(r.values())[1:8]],{}] for r in table('calendar')}
for r in table('calendar_dates'):calendar.setdefault(r['service_id'],['','',[],{}])[3][r['date']]=int(r['exception_type'])
flat={r['route_id']:int(r['fare_id'].split('_')[0]) for r in table('fare_rules') if not r['origin_id'] and not r['destination_id']}
trips={r['trip_id']:(r['shape_id'],r['service_id'],flat.get(r['route_id'])) for r in table('trips')}
times=collections.defaultdict(list)
for r in table('stop_times'):times[r['trip_id']].append(clock(r['departure_time']))
offsets={}
for t,(key,cal,f) in trips.items():
 if key not in bus:continue
 i,v,rows,_=bus[key];seq=times[t]
 if len(seq)!=len(data['lines'][i][5][v]) or seq!=sorted(seq):continue
 off=tuple(a-seq[0] for a in seq)
 rows.append([cal,seq[0],offsets.setdefault(off,len(offsets))]);bus[key][3]=f
out=dict(st=st,fare=fare,rail=rail,bus=[v for v in bus.values() if v[2]],poles=poles,calendar=calendar,offsets=list(offsets))
print(len(st),len(fare),len(rail),len(out['bus']),sum(len(v[2]) for v in out['bus']),len(offsets))
json.dump(out,open('data/service.json','w'),ensure_ascii=False,separators=(',',':'))
