// Landmark artwork uses illustrative offsets in schematic coordinates, not geographic coordinates.
export const places=[
 ['sensoji','G19','Sensoji Temple','浅草寺',3110,380,160,'15/'],
 ['skytree','Z14','Tokyo Skytree','東京スカイツリー',3400,342,225,'6/index.html'],
 ['ueno','G16','Ueno Park','上野公園',2418,429,161,'482/'],
 ['dome','M22','Tokyo Dome','東京ドーム',2012,844,183,'https://www.tokyo-dome.co.jp/en/dome/access'],
 ['palace','C10','Imperial Palace Gardens','皇居外苑',1895,1320,210,'https://www.env.go.jp/garden/kokyogaien/english/'],
 ['tokyo','M17','Marunouchi Station Building','東京駅丸の内駅舎',2354,1503,146,'https://www.gotokyo.org/en/destinations/central-tokyo/tokyo-station-and-marunouchi/index.html'],
 ['tower','E21','Tokyo Tower','東京タワー',1938,2059,218,'4/'],
 ['gate','C03','Meiji Jingu','明治神宮',810,1726,162,'https://www.meijijingu.or.jp/en/access/'],
 ['shibuya','G01','Shibuya Crossing','渋谷スクランブル交差点',748,2066,174,'78/index.html'],
 ['shinjuku','E28','Tokyo Metropolitan Government Building','東京都庁',698,927,185,'74/index.html']
].map(([key,code,en,ja,x,y,size,link])=>({key,code,en,ja,x,y,size,url:link.startsWith('https')?link:'https://www.gotokyo.org/en/spot/'+link}));
export function scene(s){
 if (s.x<1400) return 'west';
 if (s.y>1780&&s.x<2950) return 'south';
 if (s.y>947&&s.x<2990) return 'central';
 return 'panorama'
}
