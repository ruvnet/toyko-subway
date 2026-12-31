"""Run after west.py with the same source files. MLIT N02 2025 CC BY 4.0."""
import sys,csv,statistics,zipfile,json,collections,math
z=zipfile.ZipFile(sys.argv[1]);base=json.load(open('dist/transit.json'))
nodes=base['nodes'];lines=base['lines']
ops=dict(zip('大阪市高速電気軌道 京都市 神戸市 阪急電鉄 阪神電気鉄道 近畿日本鉄道 京阪電気鉄道 南海電気鉄道 京浜急行電鉄 京成電鉄 小田急電鉄 東急電鉄 東武鉄道 西武鉄道 東京モノレール ゆりかもめ 東京臨海高速鉄道 北総鉄道 北大阪急行電鉄 大阪モノレール 舞浜リゾートライン 京王電鉄'.split(),'Osaka-Metro Kyoto-Subway Kobe-Subway Hankyu Hanshin Kintetsu Keihan Nankai Keikyu Keisei Odakyu Tokyu Tobu Seibu Tokyo-Monorail Yurikamome Rinkai Hokuso Kita-Osaka Osaka-Monorail Disney-Resort Keio'.split()))
def read(p):
 for s in json.loads(z.read('N02-25_GML/UTF-8/N02-25_'+p+'.geojson'))['features']:
  a=s['properties'];l=a['N02_003'];o=a['N02_004']
  if not (o in ops or ('新幹線' in l and l not in ['山陽新幹線','東海道新幹線','北陸新幹線']) or o=='東日本旅客鉄道' and l=='成田線'):continue
  ps=s['geometry']['coordinates']
  yield (o,l),a,tuple(ps[0]),tuple(ps[-1])
g=collections.defaultdict(lambda:collections.defaultdict(set))
for l,a,b,c in read('RailroadSection'):g[l][b].add(c);g[l][c].add(b)
names=collections.defaultdict(dict);where=collections.defaultdict(list);labels={}
for l,a,b,c in read('Station'):
 name=a['N02_005'];key=(l[0],name)
 if any(math.dist(b,v)>.025 for v in where[key]):key+=(l[1],)
 where[key]+=[b,c];labels[key]=name
 names[l][b]=names[l][c]=key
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
 if adj:links[l]=adj
for op in set(k[0] for k in links):print(op,' '.join(l[1] for l in links if l[0]==op))
for l,d in links.items():
 if any(len(v)>2 for v in d.values()) or sum(len(v)==1 for v in d.values())>2:print(l,' '.join(k[1]+(':'+','.join(x[1] for x in v) if len(v)>2 else '') for k,v in d.items() if len(v)!=2))
slist=collections.defaultdict(list)
for s in csv.DictReader(open(sys.argv[2])):
 if s['lng'] and s['name_source']=='wikidata':slist[s['name_ja'].replace('ケ','ヶ')].append(s)
def coord(n):return tuple(map(statistics.mean,zip(*where[n])))
def english(n):
 for s in slist[n[1].replace('ケ','ヶ')]:
  if math.dist(coord(n),(float(s['lng']),float(s['lat'])))<.015:return s['name']
 return ''
print(len(where),sum(not english(n) for n in where))
print(' '.join(n[1] for n in where if not english(n)))
for l,d in links.items():
 if '空港' in l[1] or '新幹線' in l[1] or l[1] in ['本線','野田線','阪神なんば線','今津線','山手線','北神線']:print(l,[k[1] for k,v in d.items() if len(v)==1])
fix=dict(zip('お台場海浜公園 東京国際クルーズターミナル テレコムセンター 汐留 台場 東京ビッグサイト 新橋 竹芝 芝浦ふ頭 日の出 青海 新豊洲 市場前 有明テニスの森 豊洲 渋谷 新宿 高幡不動 山田 京王多摩センター 多摩動物公園 黄檗 ケーブル八幡宮口 京阪石山 押上 京成幕張本郷 日暮里 町屋 泉岳寺 弘明寺 上大岡 横浜 湘南台 新宿 代々木上原 高田馬場 中井 小竹向原 練馬 競艇場前 池袋 玉川上水 豊島園 天王洲アイル 大井町 中延 五反田 渋谷 あざみ野 中目黒 横浜 日吉 目黒 天王洲アイル 東京テレポート 大崎 東雲 新木場 大井町 国際展示場 品川シーサイド 上野 浅草 北千住 江曾島 一本松 池袋 和光市 流山おおたかの森 高野山 押上 新横浜 夢洲'.split(),'Odaiba-Kaihinkoen Tokyo-International-Cruise-Terminal Telecom-Center Shiodome Daiba Tokyo-Big-Sight Shimbashi Takeshiba Shibaura-Futo Hinode Aomi Shin-Toyosu Shijo-mae Ariake-Tennis-no-Mori Toyosu Shibuya Shinjuku Takahatafudo Yamada Keio-Tama-Center Tama-Dobutsukoen Obaku Cable-Hachimanguguchi Keihan-Ishiyama Oshiage Keisei-Makuharihongo Nippori Machiya Sengakuji Gumyoji Kami-Ooka Yokohama Shonandai Shinjuku Yoyogi-Uehara Takadanobaba Nakai Kotake-Mukaihara Nerima Kyoteijo-mae Ikebukuro Tamagawa-Josui Toshimaen Tennozu-Isle Oimachi Nakanobu Gotanda Shibuya Azamino Naka-Meguro Yokohama Hiyoshi Meguro Tennozu-Isle Tokyo-Teleport Osaki Shinonome Shin-Kiba Oimachi Kokusai-Tenjijo Shinagawa-Seaside Ueno Asakusa Kita-Senju Esojima Ippommatsu Ikebukuro Wakoshi Nagareyama-Otakanomori Koyasan Oshiage Shin-Yokohama Yumeshima'.split(),strict=True))
fix.update({'羽田空港第1・第2ターミナル':'Haneda Airport T1 / T2','羽田空港第1ターミナル':'Haneda Airport T1','羽田空港第2ターミナル':'Haneda Airport T2','羽田空港第3ターミナル':'Haneda Airport T3','成田空港':'Narita Airport T1','空港第2ビル':'Narita Airport T2 / T3','関西空港':'Kansai Airport','モノレール浜松町':'Monorail Hamamatsucho','難波':'Namba','大阪難波':'Osaka Namba','心斎橋':'Shinsaibashi','祇園四条':'Gion Shijo','なんば':'Namba'})
ids={}
def idx(k):
 if k in ids:return ids[k]
 x,y=coord(k);n=k[1]
 if '旅客鉄道' in k[0]:
  for i,t in enumerate(nodes):
   if t[1]==n and 216<=i and (i<462 or i>=4152) and math.dist((x,y),t[2:4])<.012:ids[k]=i;return i
 ids[k]=len(nodes);nodes.append([fix.get(n) or english(k) or n,n,round(x,6),round(y,6),'']);return ids[k]
lineNames=dict(zip('御堂筋線 谷町線 四つ橋線 中央線 千日前線 堺筋線 長堀鶴見緑地線 今里筋線 南港ポートタウン線 烏丸線 東西線 海岸線 山手線 西神延伸線 西神線 北神線 本線 空港線 京阪本線 嵐山線 京都線 神戸線 宝塚線 奈良線 難波線 大阪線 南海本線 高野線 押上線 成田空港線 小田原線 東横線 田園都市線 目黒線 伊勢崎線 東上本線 新宿線 池袋線 京王線 井の頭線 東北新幹線 九州新幹線 西九州新幹線 北海道新幹線 上越新幹線 成田線'.split(),'Midosuji Tanimachi Yotsubashi Chuo Sennichimae Sakaisuji Nagahori-Tsurumi-ryokuchi Imazatosuji New-Tram Karasuma Tozai Kaigan Yamate Seishin-Extension Seishin Hokushin Main Airport Main Arashiyama Kyoto Kobe Takarazuka Nara Namba Osaka Main Koya Oshiage Narita-Sky-Access Odawara Toyoko Den-en-toshi Meguro Isesaki Tojo Shinjuku Ikebukuro Keio Inokashira Tohoku-Shinkansen Kyushu-Shinkansen Nishi-Kyushu-Shinkansen Hokkaido-Shinkansen Joetsu-Shinkansen Narita'.split(),strict=True))
colors='66d6ee f78a53 af94fa f2bc53 4cddab f56696 8bbafd d3db59'.split()
def emit(mode,tag,en,ja,path,col):
 if len(path)>1:lines.append([mode,tag,en,ja,'#'+col,[path]])
def split(d,a,b):
 i=next(k for k in d if k[1]==a);j=next(k for k in d if k[1]==b)
 d[i].remove(j);d[j].remove(i)
for l,d in sorted(links.items()):
 o,t=l
 for pair in {'京王線':['新宿 幡ヶ谷','新宿 笹塚'],'橿原線':['新ノ口 八木西口'],'江ノ島線':['藤沢本町 本鵠沼'],'池袋線':['元加治 東飯能'],'東上本線':['朝霞台 柳瀬川'],'野田線':['豊四季 新柏'],'小泉線':['竜舞 小泉町'],'成田線':['下総松崎 久住','久住 空港第2ビル','下総松崎 空港第2ビル']}.get(t,[]):split(d,*pair.split())
 ends=[k for k in d if len(d[k])!=2]
 seen=set()
 for start in sorted(ends or [sorted(d)[0]]):
  for k in sorted(d[start]):
   if (start,k) in seen:continue
   path=[start];cur=start
   while True:
    path.append(k);seen.update([(cur,k),(k,cur)])
    if k in ends or k==start:break
    cur,k=k,next(iter(d[k]-{cur}))
   mode='P' if o in ops else 'J' if o=='東日本旅客鉄道' else 'R'
   tag=ops.get(o,{'東日本旅客鉄道':'JR East','北海道旅客鉄道':'JR North','九州旅客鉄道':'JR Kyushu'}.get(o,'JR'))
   n=t.split('(')[-1].rstrip(')');name=lineNames.get(n,t)
   if tag in ['Tokyo-Monorail','Yurikamome','Rinkai','Disney-Resort']:name=tag
   if len(ends)>2:name+=' · '+(english(start) or start[1])+' / '+(english(path[-1]) or path[-1][1])
   col=colors[len(lines)%len(colors)]
   if o=='大阪市高速電気軌道':col=dict(zip('12345678','f54254 ab88ce 41b4ee 50c885 f873a1 bb885b a6d544 f5a857'.split())).get(t[0],col)
   if t=='ディズニーリゾートライン':
    path=path[:-1];i=next(i for i,p in enumerate(path) if 'ゲートウェイ' in p[1]);path=path[i:]+path[:i]
    if 'ランド' not in path[1][1]:path=[path[0]]+path[:0:-1]
    path.append(path[0]);mode='D'
   emit(mode,tag,name,o+' '+t,[idx(j) for j in path],col)
def get(op,name):
 if op=='JR':return next(i for i,n in enumerate(nodes) if n[1]==name and (216<=i<462 or i>=4152))
 return ids[op,name]
def service(tag,en,ja,seq,col='63dcff',mode='E'):
 emit(mode,tag,en,ja,[get(*v.split(':')) if isinstance(v,str) else v for v in seq],col)
service('JR West','HARUKA','特急はるか',['JR:'+s for s in '京都 新大阪 大阪 天王寺 関西空港'.split()])
service('JR East','Narita Express','成田エクスプレス',['JR:'+s for s in '東京 空港第2ビル 成田空港'.split()],'f75056')
service('Keisei','Skyliner','スカイライナー',['京成電鉄:'+s for s in '京成上野 日暮里 空港第2ビル 成田空港'.split()],'70afff')
service('Monorail','Haneda Airport Rapid','空港快速',['東京モノレール:'+s for s in 'モノレール浜松町 羽田空港第3ターミナル 羽田空港第1ターミナル 羽田空港第2ターミナル'.split()])
service('Nankai','Rapi:t','ラピート',['南海電気鉄道:'+s for s in '難波 新今宮 天下茶屋 泉佐野 りんくうタウン 関西空港'.split()])
print(len(nodes),len(lines),[(k[1],i) for k,i in ids.items() if '空港' in k[1] or 'ターミナル' in k[1]])
# Selected surface corridors. Points are approximate stop areas, not surveyed entrances.
def stop(en,ja,x,y):
 nodes.append([en,ja,x,y,'']);return len(nodes)-1
kyo=stop('Kyoto Sta. bus terminal','京都駅前',135.759,34.9868)
gojo=stop('Gojozaka · Kiyomizu-dera','五条坂',135.7765,34.9948)
gion=stop('Gion · Yasaka Shrine','祇園',135.778,35.0038)
osaka=stop('Osaka Station bus terminal','大阪駅前',135.497,34.7011)
bay=stop('Tempozan · Aquarium','天保山',135.4302,34.6556)
umeda=stop('Umeda · Herbis Osaka','ハービス大阪',135.4939,34.6998)
tok=stop('Tokyo Station Yaesu bus terminal','東京駅八重洲口',139.7697,35.6804)
n3=stop('Narita Airport T3 bus','成田空港第3ターミナル',140.3855,35.7773)
n2=stop('Narita Airport T2 bus','成田空港第2ターミナル',140.3872,35.772)
n1=stop('Narita Airport T1 bus','成田空港第1ターミナル',140.3867,35.7651)
for code,en,ja,seq in [('206','Kyoto City Bus','京都市バス',[kyo,gojo,gion]),('88','Osaka City Bus','大阪シティバス',[osaka,bay]),('KATE','Kansai Limousine','関西空港リムジン',[umeda,4401]),('TYO','Airport Bus TYO NRT','エアポートバス東京・成田',[tok,n3,n2,n1])]:
 emit('L',code,en,ja,seq,'26dca4')
# Mapped pedestrian interchanges. Distances are straight estimates, not a promise of step free access.
for a,b in [(kyo,4202),(osaka,4152),(umeda,4152),(tok,216),(n1,5374),(n2,5373),(n3,5373),(get('東京モノレール','モノレール浜松町'),get('JR','浜松町')),(get('阪急電鉄','大阪梅田'),4152),(get('阪神電気鉄道','大阪梅田'),4152),(get('大阪市高速電気軌道','梅田'),4152),(get('京成電鉄','京成上野'),get('JR','上野'))]:base['walk'].append([a,b])
for l in lines:
 if l[0]=='P':l[1]=l[1].replace('-',' ')
# Relay KAMOME principal stations, see JR Kyushu 2026 service guide
saga=stop('Saga','佐賀',130.2976,33.2642)
emit('R','JR Kyushu','Relay Kamome','リレーかもめ',[4410,5336,saga,5347],'f49854')
base['native']=[s['id'] for s in json.load(open('dist/network.json'))['stations']]
json.dump(base,open('dist/transit.json','w'),ensure_ascii=False,separators=(',',':'))
