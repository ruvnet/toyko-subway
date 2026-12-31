"""python tools/metro_area.py /tmp/mlit.zip /tmp/BusroutePattern /tmp/BusstopPole
Use the N02 archive in tests/coords_mlit.py. Fetch each ODPT resource from
https://api-public.odpt.org/api/v4/odpt:BusroutePattern?odpt:operator=odpt.Operator:Toei
and https://api-public.odpt.org/api/v4/odpt:BusstopPole?odpt:operator=odpt.Operator:Toei
JR service patterns transcribed as local corridors, see https://www.jreast.co.jp/E/info/map_a4ol.pdf
"""
import sys,json,zipfile,collections,statistics,unicodedata
z=zipfile.ZipFile(sys.argv[1]);jr=collections.defaultdict(list)
for s in json.loads(z.read('N02-25_GML/UTF-8/N02-25_Station.geojson'))['features']:
 p=s['properties'];x,y=s['geometry']['coordinates'][0]
 if p['N02_004']=='東日本旅客鉄道' and 139.1<x<140.2 and 35.4<y<36 and '新幹線' not in p['N02_003']:jr[p['N02_005']]+=s['geometry']['coordinates']
n=json.load(open('dist/network.json'));geo=json.load(open('dist/stations.geo.json'))
nodes=[];ix={};lines=[]
def add(key,ja,en,pts,platform=''):
 if key not in ix:
  ix[key]=len(nodes);nodes.append([en,ja,*[round(statistics.mean(a),6) for a in zip(*pts)],platform])
 return ix[key]
for s in n['stations']:
 i=add(s['id'],s['ja'],s['en'],[(x,y) for path in geo[s['id']] for y,x in path])
 for c in s['codes']:ix[c]=i
for k,l in n['lines'].items():
 lines.append(['M',k,l['en'],l['ja'],l['color'],[[ix[e['a']],ix[e['b']]] for e in n['edges'] if e['line']==k]])
def J(code,en,ja,color,seq):
 p=[]
 for w in seq.split():
  name,_,eng=w.partition('/')
  if eng:add('jr'+name,name,eng,jr[name])
  p.append(ix['jr'+name])
 lines.append(['J',code,en,ja+'線','#'+color,[p]])
J('JY','Yamanote','山手','96dc38','東京/Tokyo 神田/Kanda 秋葉原/Akihabara 御徒町/Okachimachi 上野/Ueno 鶯谷/Uguisudani 日暮里/Nippori 西日暮里/Nishi-Nippori 田端/Tabata 駒込/Komagome 巣鴨/Sugamo 大塚/Otsuka 池袋/Ikebukuro 目白/Mejiro 高田馬場/Takadanobaba 新大久保/Shin-Okubo 新宿/Shinjuku 代々木/Yoyogi 原宿/Harajuku 渋谷/Shibuya 恵比寿/Ebisu 目黒/Meguro 五反田/Gotanda 大崎/Osaki 品川/Shinagawa 高輪ゲートウェイ/Takanawa-Gateway 田町/Tamachi 浜松町/Hamamatsucho 新橋/Shimbashi 有楽町/Yurakucho 東京')
J('JK','Keihin Tohoku','京浜東北','45c7ff','大宮/Omiya さいたま新都心/Saitama-Shintoshin 与野/Yono 北浦和/Kita-Urawa 浦和/Urawa 南浦和/Minami-Urawa 蕨/Warabi 西川口/Nishi-Kawaguchi 川口/Kawaguchi 赤羽/Akabane 東十条/Higashi-Jujo 王子/Oji 上中里/Kaminakazato 田端 西日暮里 日暮里 鶯谷 上野 御徒町 秋葉原 神田 東京 有楽町 新橋 浜松町 田町 高輪ゲートウェイ 品川 大井町/Oimachi 大森/Omori 蒲田/Kamata 川崎/Kawasaki 鶴見/Tsurumi 新子安/Shin-Koyasu 東神奈川/Higashi-Kanagawa 横浜/Yokohama')
J('JB','Chuo Sobu Local','中央・総武各駅停車','ffdf49','三鷹/Mitaka 吉祥寺/Kichijoji 西荻窪/Nishi-Ogikubo 荻窪/Ogikubo 阿佐ヶ谷/Asagaya 高円寺/Koenji 中野/Nakano 東中野/Higashi-Nakano 大久保/Okubo 新宿 代々木 千駄ヶ谷/Sendagaya 信濃町/Shinanomachi 四ツ谷/Yotsuya 市ヶ谷/Ichigaya 飯田橋/Iidabashi 水道橋/Suidobashi 御茶ノ水/Ochanomizu 秋葉原 浅草橋/Asakusabashi 両国/Ryogoku 錦糸町/Kinshicho 亀戸/Kameido 平井/Hirai 新小岩/Shin-Koiwa 小岩/Koiwa 市川/Ichikawa 本八幡/Moto-Yawata 下総中山/Shimosa-Nakayama 西船橋/Nishi-Funabashi 船橋/Funabashi 東船橋/Higashi-Funabashi 津田沼/Tsudanuma 幕張本郷/Makuhari-Hongo 幕張/Makuhari 新検見川/Shin-Kemigawa 稲毛/Inage 西千葉/Nishi-Chiba 千葉/Chiba')
J('JC','Chuo Rapid','中央快速','ff7943','東京 神田 御茶ノ水 四ツ谷 新宿 中野 荻窪 吉祥寺 三鷹 武蔵境/Musashi-Sakai 東小金井/Higashi-Koganei 武蔵小金井/Musashi-Koganei 国分寺/Kokubunji 西国分寺/Nishi-Kokubunji 国立/Kunitachi 立川/Tachikawa 日野/Hino 豊田/Toyoda 八王子/Hachioji 西八王子/Nishi-Hachioji 高尾/Takao')
J('JA','Saikyo','埼京','1ed9a7','大崎 恵比寿 渋谷 新宿 池袋 板橋/Itabashi 十条/Jujo 赤羽 北赤羽/Kita-Akabane 浮間舟渡/Ukima-Funado 戸田公園/Toda-Koen 戸田/Toda 北戸田/Kita-Toda 武蔵浦和/Musashi-Urawa 中浦和/Naka-Urawa 南与野/Minami-Yono 与野本町/Yono-Hommachi 北与野/Kita-Yono 大宮')
J('JS','Shonan Shinjuku','湘南新宿','fe5865','大宮 浦和 赤羽 池袋 新宿 渋谷 恵比寿 大崎 西大井/Nishi-Oi 武蔵小杉/Musashi-Kosugi 新川崎/Shin-Kawasaki 横浜')
J('JO','Yokosuka / Sobu Rapid','横須賀・総武快速','659eff','横浜 新川崎 武蔵小杉 西大井 品川 新橋 東京 新日本橋/Shin-Nihombashi 馬喰町/Bakurocho 錦糸町 新小岩 市川 船橋 津田沼 稲毛 千葉')
J('JT','Tokaido','東海道','ff9b39','東京 新橋 品川 川崎 横浜')
J('JU','Ueno Tokyo / Utsunomiya','上野東京・宇都宮','ffa257','東京 上野 尾久/Oku 赤羽 浦和 さいたま新都心 大宮')
J('JJ','Joban Rapid','常磐快速','45d19b','上野 日暮里 三河島/Mikawashima 南千住/Minami-Senju 北千住/Kita-Senju 松戸/Matsudo 柏/Kashiwa 我孫子/Abiko 天王台/Tennodai 取手/Toride')
J('JL','Joban Local','常磐各駅停車','69bcad','綾瀬/Ayase 亀有/Kameari 金町/Kanamachi 松戸 北松戸/Kita-Matsudo 馬橋/Mabashi 新松戸/Shin-Matsudo 北小金/Kita-Kogane 南柏/Minami-Kashiwa 柏 北柏/Kita-Kashiwa 我孫子 天王台 取手')
J('JE','Keiyo','京葉','ff527e','東京 八丁堀/Hatchobori 越中島/Etchujima 潮見/Shiomi 新木場/Shin-Kiba 葛西臨海公園/Kasai-Rinkai-Koen 舞浜/Maihama 新浦安/Shin-Urayasu 市川塩浜/Ichikawa-Shiohama 二俣新町/Futamata-Shimmachi 南船橋/Minami-Funabashi 新習志野/Shin-Narashino 幕張豊砂/Makuhari-Toyosuna 海浜幕張/Kaihin-Makuhari 検見川浜/Kemigawahama 稲毛海岸/Inagekaigan 千葉みなと/Chiba-Minato 蘇我/Soga')
J('JM','Musashino','武蔵野','ff8861','府中本町/Fuchu-Hommachi 北府中/Kita-Fuchu 西国分寺 新小平/Shin-Kodaira 新秋津/Shin-Akitsu 東所沢/Higashi-Tokorozawa 新座/Niiza 北朝霞/Kita-Asaka 西浦和/Nishi-Urawa 武蔵浦和 南浦和 東浦和/Higashi-Urawa 東川口/Higashi-Kawaguchi 南越谷/Minami-Koshigaya 越谷レイクタウン/Koshigaya-Laketown 吉川/Yoshikawa 吉川美南/Yoshikawa-Minami 新三郷/Shin-Misato 三郷/Misato 南流山/Minami-Nagareyama 新松戸 新八柱/Shin-Yahashira 東松戸/Higashi-Matsudo 市川大野/Ichikawa-Ono 船橋法典/Funabashihoten 西船橋')
J('JN','Nambu','南武','ffd056','川崎 尻手/Shitte 矢向/Yako 鹿島田/Kashimada 平間/Hirama 向河原/Mukaigawara 武蔵小杉 武蔵中原/Musashi-Nakahara 武蔵新城/Musashi-Shinjo 武蔵溝ノ口/Musashi-Mizonokuchi 津田山/Tsudayama 久地/Kuji 宿河原/Shukugawara 登戸/Noborito 中野島/Nakanoshima 稲田堤/Inadazutsumi 矢野口/Yanokuchi 稲城長沼/Inaginaganuma 南多摩/Minami-Tama 府中本町 分倍河原/Bubaigawara 西府/Nishifu 谷保/Yaho 矢川/Yagawa 西国立/Nishi-Kunitachi 立川')
J('JH','Yokohama','横浜','b0db52','東神奈川 大口/Oguchi 菊名/Kikuna 新横浜/Shin-Yokohama 小机/Kozukue 鴨居/Kamoi 中山/Nakayama 十日市場/Tokaichiba 長津田/Nagatsuta 成瀬/Naruse 町田/Machida 古淵/Kobuchi 淵野辺/Fuchinobe 矢部/Yabe 相模原/Sagamihara 橋本/Hashimoto 相原/Aihara 八王子みなみ野/Hachioji-Minamino 片倉/Katakura 八王子')
J('JC','Ome','青梅','ff8f43','立川 西立川/Nishi-Tachikawa 東中神/Higashi-Nakagami 中神/Nakagami 昭島/Akishima 拝島/Haijima 牛浜/Ushihama 福生/Fussa 羽村/Hamura 小作/Ozaku 河辺/Kabe 東青梅/Higashi-Ome 青梅/Ome')
J('JC','Itsukaichi','五日市','ff9854','拝島 熊川/Kumagawa 東秋留/Higashi-Akiru 秋川/Akigawa 武蔵引田/Musashi-Hikida 武蔵増戸/Musashi-Masuko 武蔵五日市/Musashi-Itsukaichi')
J('JR','Hachiko','八高','c6a397','八王子 北八王子/Kita-Hachioji 小宮/Komiya 拝島 東福生/Higashi-Fussa 箱根ヶ崎/Hakonegasaki 金子/Kaneko 東飯能/Higashi-Hanno 高麗川/Komagawa')
J('JR','Kawagoe','川越','68c594','大宮 日進/Nisshin 西大宮/Nishi-Omiya 指扇/Sashiogi 南古谷/Minami-Furuya 川越/Kawagoe 西川越/Nishi-Kawagoe 的場/Matoba 笠幡/Kasahata 武蔵高萩/Musashi-Takahagi 高麗川')
print(len(nodes),len(lines))
poles={s['owl:sameAs']:s for s in json.load(open(sys.argv[3]))}
bus={}
for s in json.load(open(sys.argv[2])):
 code=s['odpt:busroute'].split('.')[-1]
 label=unicodedata.normalize('NFKC',s['dc:title'].split()[0])
 l=bus.setdefault(code,['B',code,code,label,'#4ae5cd',[],[]])
 path=[]
 for e in sorted(s['odpt:busstopPoleOrder'],key=lambda e:e['odpt:index']):
  key=e['odpt:busstopPole'];p=poles[key]
  path.append(add(key,p['dc:title'],p['title']['en'],[(p['geo:long'],p['geo:lat'])],p.get('odpt:platformNumber') or ''))
 l[5].append(path)
 l[6].append([[round(x,5),round(y,5)] for x,y in s['ug:region']['coordinates']] if s['ug:region'] else [])
lines+=sorted(bus.values(),key=lambda l:l[1])
import math
for mode,code,en,ja,col,paths,*rest in lines:
 for path in paths:
  for a,b in zip(path,path[1:]):
   d=math.hypot((nodes[a][2]-nodes[b][2])*91,(nodes[a][3]-nodes[b][3])*111)
   if d>8:print(code,nodes[a][:2],nodes[b][:2],round(d,1))
print(len(lines),len(nodes),len(bus),min(len(p) for l in lines for p in l[5]))
json.dump(dict(nodes=nodes,lines=lines,walk=[[ix[a],ix[b]] for a,b in n['walk']],codes={c:ix[c] for s in n['stations'] for c in s['codes']}),open('dist/transit.json','w'),ensure_ascii=False,separators=(',',':'))
