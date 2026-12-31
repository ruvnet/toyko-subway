import sys,csv,statistics,itertools
import zipfile,json,collections,math
z=zipfile.ZipFile(sys.argv[1])
def read(p):
 for s in json.loads(z.read('N02-25_GML/UTF-8/N02-25_'+p+'.geojson'))['features']:
  a=s['properties'];l=a['N02_003'];o=a['N02_004']
  if o!='西日本旅客鉄道' and l not in ['東海道新幹線','北陸新幹線']:continue
  ps=s['geometry']['coordinates']
  yield l,a,tuple(ps[0]),tuple(ps[-1])
g=collections.defaultdict(lambda:collections.defaultdict(set))
for l,a,b,c in read('RailroadSection'):g[l][b].add(c);g[l][c].add(b)
names=collections.defaultdict(dict);where=collections.defaultdict(list)
for l,a,b,c in read('Station'):
 name=a['N02_005']
 if any(math.dist(b,v)>.08 for v in where[name]):print('duplicate',l,name,b,where[name][0]);name+=l
 where[name]+=[b,c]
 names[l][b]=names[l][c]=name
links={}
for l,d in g.items():
 a=names[l];adj=collections.defaultdict(set)
 for p,n in a.items():
  seen={p};todo=[p]
  while todo:
   for q in d[todo.pop()]:
    if q in seen:continue
    seen.add(q)
    if q not in a:todo.append(q)
    elif a[q]!=n:adj[n].add(a[q])
 links[l]=adj
slist=list(csv.DictReader(open(sys.argv[2])))
def coords(n):return tuple(map(statistics.mean,zip(*where[n])))
def english(n):
 lon,lat=coords(n)
 match=[s for s in slist if s['lng'] and s['name_source']=='wikidata' and n.startswith(s['name_ja']) and math.dist((lon,lat),(float(s['lng']),float(s['lat'])))<.013]
 return max(match,key=lambda s:len(s['name_ja'])) if match else {'name':'?','name_source':'?'}
# Run after metro_area.py with N02-25 zip and station-master/stations.csv
# https://github.com/eng213035/gachi-open-datasets (only Wikidata labels)
# Remove non passenger bypass tracks and separate branch shuttles.
branches=[]
for line,pairs in {'関西線':'三郷 法隆寺','呉線':'仁方 新広','山陰線':'長門三隅 仙崎','山陽線':'向洋 広島 大久保 明石 寺家 瀬野','木次線':'三井野原 八川','東海道線':'大阪 福島'}.items():
 it=iter(pairs.split())
 for a,b in zip(it,it):
  for i,j in [(a,b),(b,a)]:links[line][i].remove(j)
links['東海道線'].pop('福島')
for l,a,b in [('阪和線','鳳','東羽衣'),('山陰線','長門市','仙崎'),('山陽線','兵庫','和田岬'),('小野田線','雀田','浜河内')]:
 links[l][a].remove(b);links[l][b].remove(a)
 if l!='小野田線':
  links[l].pop(b);branches.append((l,[a,b]))
 else:
  links[l].pop(b);links[l].pop('長門本山');branches.append((l,[a,b,'長門本山']))
links['山陽線']['富海'].add('戸田');links['山陽線']['戸田'].add('富海')
words='JR-Tozai Inbi Ube Uno Etsumi-Hoku Kakogawa Kabe Kansai-Airport Kansai Gantoku Kisei Kibi Sakai Geibi Kosei Kure Takayama Hanwa Sakurai Sakurajima Sanin Yamaguchi Sanyo-Shinkansen Sanyo Nanao Obama Onoda Johana Ako Kusatsu Osaka-Loop Oito Tsuyama Tokaido Nara Bantan Hakubi Hakata-Minami Mine Kishin Himi Maizuru Fukuen Fukuchiyama Katamachi Hokuriku Seto-Ohashi Kisuki Wakayama Tokaido-Shinkansen Hokuriku-Shinkansen Osaka-Higashi'.split()
labels=dict(zip(links,words,strict=True))
fix=dict(zip('青野ヶ原 下祗園 島ヶ原 月ヶ瀬口 櫛ヶ浜 弓ヶ浜 鶴ヶ丘 越ヶ浜 梅ヶ峠 立花 黄檗 四郎ヶ原 忍ヶ丘 田村 坂田 新横浜'.split(),'Aonogahara Shimo-Gion Shimagahara Tsukigaseguchi Kushigahama Yumigahama Tsurugaoka Koshigahama Umegato Tachibana Obaku Shirogahara Shinobugaoka Tamura Sakata Shin-Yokohama'.split()))
base=json.load(open('dist/transit.json'))
assert len(base['nodes'])==4152
nodes=base['nodes'];lines=base['lines']
ix={s[1]:i for i,s in enumerate(nodes) if 216<=i<462 and s[1] in ['東京','品川','新横浜','上野','大宮']}
def add(n):
 if n not in ix:
  en=fix.get(n) or english(n)['name']
  assert en!='?',n
  ix[n]=len(nodes);nodes.append([en,n.removesuffix('山陽線').removesuffix('福知山線'),*map(lambda x:round(x,6),coords(n)),''])
 return ix[n]
palette='63cdfb fabf47 ec799e 51dbaf 968dff ff9861 41c9d6 9dd960 e99ff7'.split()
main={'大阪環状線':('O','ff574e'),'東海道線':('A','48aaff'),'山陽線':('A','409eff'),'奈良線':('D','be9b63'),'桜島線':('P','556dff'),'関西空港線':('S','35d6f0'),'阪和線':('R','51b1ff'),'JR東西線':('H','e67ba2'),'おおさか東線':('F','80c762'),'関西線':('Q','56cc8f')}
def emit(l,path,branch=''):
 mode='W';code,col=main.get(l,('JR',palette[len(lines)%len(palette)]));en=labels[l].replace('-',' ');ja=l
 if l=='東海道線':en='Biwako / Kyoto / Kobe'
 if l=='関西線':en='Kansai / Yamatoji'
 if l=='桜島線':en='Yumesaki / Sakurajima'
 if l=='山陰線':en='Sagano / Sanin'
 if l=='山陽線':en='Kobe / Sanyo'
 if l=='片町線':en='Gakkentoshi / Katamachi'
 if l=='東海道新幹線':mode,code,col='C','JR Central','4bd4ff'
 if l=='山陽新幹線':code,col='Sanyo','67cbff'
 if l=='北陸新幹線':code,col='East + West','efa856'
 if branch:en+=' · '+nodes[add(path[-1])][0];ja+=' · '+path[-1]
 lines.append([mode,code,en,ja,'#'+col,[[add(n) for n in path]]])
for l in sorted(links,key=lambda a:('大阪環状線 東海道線 山陽線 奈良線 阪和線 関西空港線 桜島線 山陽新幹線 北陸新幹線 関西線'.split().index(a) if a in '大阪環状線 東海道線 山陽線 奈良線 阪和線 関西空港線 桜島線 山陽新幹線 北陸新幹線 関西線'.split() else 99)):
 if l=='美祢線':continue
 d=links[l]
 start='大阪' if l=='大阪環状線' else next(n for n in sorted(d) if len(d[n])==1)
 path=[start]
 while True:
  nxt=sorted(d[path[-1]]-set(path))
  if not nxt:break
  path.append(nxt[0])
 assert set(path)==set(d),(l,set(d)-set(path))
 if l=='大阪環状線':assert path[-1] in d[start];path.append(start)
 if l in ['東海道新幹線','山陽新幹線','北陸新幹線','東海道線','山陽線','奈良線'] and path[0] not in ['東京','新大阪','高崎','米原','神戸','京都']:path.reverse()
 if l=='北陸新幹線':
  for f in json.loads(z.read('N02-25_GML/UTF-8/N02-25_Station.geojson'))['features']:
   h=f['properties']
   if h['N02_003']=='上越新幹線' and h['N02_005'] in ['熊谷','本庄早稲田']:where[h['N02_005']]=f['geometry']['coordinates']
  path=['東京','上野','大宮','熊谷','本庄早稲田']+path
 if l=='奈良線':path+=['平城山','奈良']
 if l=='越美北線':
  if path[0]=='越前花堂':path.reverse()
  path+=['福井']
 if l=='東海道新幹線' and path[0]!='東京':path.reverse()
 if l=='七尾線':
  if path[0]=='津幡':path.reverse()
  # IR Ishikawa section requires separate operator. No invented JR link.
 if l=='おおさか東線':
  if path[0]=='新大阪':path.reverse()
  path+=['大阪']
 emit(l,path)
 print(l,len(path),path[0],path[-1],round(max(math.dist(nodes[ix[a]][2:4],nodes[ix[b]][2:4])*100 for a,b in zip(path,path[1:]))))
for l,path in branches:emit(l,path,True)
# Non JR interchange links only, not an operator wide network.
for f in json.loads(z.read('N02-25_GML/UTF-8/N02-25_Station.geojson'))['features']:
 h=f['properties']
 if h['N02_004'] in ['IRいしかわ鉄道','あいの風とやま鉄道'] and h['N02_005'] in ['東金沢','森本','越中大門','小杉','呉羽']:where[h['N02_005']]=f['geometry']['coordinates']
for key,en,ja,corridor in [('IR','IR Ishikawa','IRいしかわ鉄道','金沢 東金沢 森本 津幡'),('ATR','Ainokaze Toyama','あいの風とやま鉄道','高岡 越中大門 小杉 呉羽 富山')]:
 lines.append(['X',key,en,ja,'#85aede',[[add(n) for n in corridor.split()]]])
print(len(nodes),len(lines))
json.dump(base,open('dist/transit.json','w'),ensure_ascii=False,separators=(',',':'))
