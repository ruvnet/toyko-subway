// 100 unit sprites. Light from the upper left. Each data URI is a standalone SVG.
const repeat = (n, produce) => Array.from({ length: n }, (_, i) => produce(i)).join('')
const paint = c => c[0] === '@' ? 'url(#' + c.slice(1) + ')' : c
const path = (d, c) => `<path d="${d}" fill="${paint(c)}"/>`
const line = (d, c, w=1) => `<path d="${d}" fill="none" stroke="${paint(c)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const box = (x,y,w,h,c,r=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${paint(c)}" rx="${r}"/>`
const ellipse = (x,y,w,h,c) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${paint(c)}"/>`
const group = (transform,html) => `<g transform="${transform}">${html}</g>`
const grad = (name,a,b,vertical=false) => `<linearGradient id="${name}" ${vertical?'x2="0" y2="1"':''}><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
const ink='#182046', peach='#ffd094',white='#fff1d5',blue='#aff6ff',red='#ff613c',hot='#ffaca1',ruby='#943359'
const defs = [
 grad('roof','#5cb5cc','#405185',true),grad('dark','#695c92',ink,true),grad('ice','#d4faff','#568ccc'),
 grad('warm','#ffe9c9','#ffc58c'),grad('red','#ff8850','#df3456'),grad('wall','#ed8161','#ab455a',true),
 grad('glass','#76ddfe','#55589e',true),grad('tint','#9d84dc','#413667',true),
 grad('green','#60dfbd','#145976',true),grad('blossom','#ffd3cf','#f577ac',true),
 '<radialGradient id="glow"><stop stop-color="#ffcf89" stop-opacity=".57"/><stop offset="1" stop-color="#ff7487" stop-opacity="0"/></radialGradient>'
].join('')
const svg = (body,w=35) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
 `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><defs>${defs}</defs><g opacity=".62">${ellipse(50,90,w+3,7,'#020822')}${ellipse(50,89,w,4,'#38375e')}</g>${body}</svg>`
)
const glint=(x,y,r)=>ellipse(x,y,r,r,'@glow')+ellipse(x,y,1.7,1.7,white)
const pair = html => html+group('translate(100 0) scale(-1 1)',html)
const trees=(x,y,k=1)=>group(`translate(${x} ${y}) scale(${k})`,
 ellipse(-4,-4,6,4,'@green')+ellipse(0,-7,6,7,'@green')+ellipse(6,-4,5,4,'@green'))
const windows = (x,y,n,w,h,s,c=peach) => repeat(n,i=>box(x+i*s,y,w,h,i%4===3?white:c,.45))
const skytree = svg(
 line('M50 4V30',white,2)+line('M50 16V32','#aca6f7',4)+glint(50,5,5)+
 path('M47 26H53L56 60L65 90H35L44 60Z','@ice')+
 path('M50 34L53 35L56 60L65 90H54L52 58Z','#6257b7')+
 path('M47 58L49 89H40Z',ink)+path('M52 58L60 89H55Z','#373269')+
 pair(line('M39 87L48 80L42 76L47 68L44 64L49 58','#a9d6ff',1.5))+
 pair(line('M35 90Q45 63 46 40','#f4daff',2))+
 line('M49 41L51 88','#70edff',2.5)+
 path('M44 24H56L54 34L46 36Z','@tint')+line('M44 25H56M45 29L55 26M46 33L54 30',blue,1.9)+
 path('M37 39L63 39L60 48L55 52H45L40 48Z','@tint')+
 line('M37 39H63',white,2.4)+line('M39 43H61',blue,2.6)+line('M41 47H59','#ffacd7',2)+
 line('M44 55H56','#88efff',2)+
 path('M23 89V82H34V86H66V80H77V89Z','@tint')+line('M24 83H33M67 81H76',blue,1.7)+
 windows(25,86,10,3,2,5),29)
const tower = svg(
 line('M50 6V28',white,3)+line('M50 5V9M50 13V16M50 20V23',red,3)+glint(50,5,6)+
 path('M48 23H52L56 50Q61 75 80 90H68Q50 60 32 90H20Q39 75 44 50Z','@red')+
 path('M50 28L45 53H55ZM44 59L37 75L50 70L63 75L56 59Z',ink)+
 pair(line('M26 87L38 81L35 75L49 71L41 66L50 58',peach,1.8))+
 pair(line('M21 89Q44 65 47 28',red,3.6))+
 line('M40 61H60M39 65L36 71M61 65L64 71M44 44H56M45 39H55M47 34H53',white,3.7)+
 box(44,24,12,6,'@red',1.3)+line('M45 26H55',white,2)+
 path('M34 49H66L63 58H37Z','@wall')+
 line('M35 49H65',peach,2.6)+line('M37 53H63',ink,3.5)+windows(37,52,7,2.3,2.5,4,white)+line('M37 57H63',red,2)+
 line('M30 89Q50 61 70 89','#ffd4ad',2)+glint(38,52,7),33)
function tier(y,w,castle=false){
 return group(`translate(50 ${y}) scale(${w/100} 1)`,
 box(-35,0,70,14,castle?'@warm':'@wall')+box(19,0,16,14,castle?'#d39380':ruby)+
 box(-35,0,70,4,castle?'#b68683':ruby)+
 repeat(5,i=>box(-30+i*10.2,4,6.6,6,castle?ink:peach))+
 box(24,4,6,6,castle?ink:hot)+
 path('M-50-3Q-31 0 -3 -9H5Q31 0 50 -3L39 4H-39Z',castle?'@roof':'@dark')+
 path('M2-9Q26-1 50 -3L40 2H22Z',castle?'#373f70':'#453665')+
 line('M-49-3Q-42 1 -34 1H34Q42 1 49-3',castle?blue:peach,1.9)+
 line('M-38 3H38',castle?'#2e4d73':red,1.4))
}
const sensoji=svg(
 line('M50 6V24',peach,1.85)+repeat(5,i=>line(`M${48-i*.45} ${10+i*2.2}h${4+i*.9}`,peach,1))+
 glint(50,6,5)+trees(20,87,1.35)+trees(81,87,1.12)+
 repeat(5,i=>tier(27+i*12,49+i*7))+
 box(42,78,16,11,ruby)+box(46,80,8,9,ink)+line('M20 88H80',red,2)+
 path('M40 87H60L64 93H36Z','@ice')+line('M39 90H61',ink,1)+glint(32,81,9),40)
const palace=svg(
 trees(23,79,1.48)+trees(80,80,1.6)+trees(12,87,.9)+trees(89,87,.9)+
 path('M22 69H77L87 89H13Z','@roof')+path('M57 70H77L87 89H61Z',ink)+
 line('M18 80H59M28 72L26 80M46 80L47 89M23 85H37M51 76H57','#86a4c0',1.4)+
 tier(35,47,true)+tier(50,61,true)+tier(65,82,true)+
 pair(line('M50 26H39L36 22',peach,2.7))+
 path('M28 64L44 52L60 64Z',white)+line('M26 64L44 51L62 64','#243962',3)+
 line('M39 61H49',ink,2.3)+line('M19 89H81','#73d9eb',2)+
 line('M22 93H48M59 93H73M36 96H59','#5089b9',1.5),43)
const tokyo = svg(
 pair(box(21,26,20,43,'@glass')+path('M41 26L47 30V65H41Z','#474779')+
 repeat(6,i=>line(`M23 ${30+i*5}h15`,'#c2e7f5',1.6)))+
 box(12,57,76,31,'@wall')+box(15,54,70,5,ink)+
 repeat(2,i=>windows(17,62+i*9,12,3.2,5,5.8))+
 line('M17 68H83M14 78H86M12 87H88',peach,1.5)+
 pair(box(6,53,20,35,'@wall')+box(19,54,7,34,ruby)+
 path('M4 53Q6 39 16 40Q26 39 28 53Z','@roof')+
 line('M16 34V41M5 53H27',peach,2.4)+line('M10 51Q10 42 16 40Q22 42 22 51',blue,1.3)+
 windows(9,58,3,3.4,8,5.2,white)+windows(9,70,3,3.4,6,5.2)+
 box(12,79,8,9,ink,3)+line('M6 68H26M6 77H26',white,1.6))+
 path('M36 88V53L50 42L64 53V88Z','@wall')+line('M34 54L50 41L66 54',ink,5)+line('M34 55L50 42L66 55',peach,2)+
 ellipse(50,54,4.3,4.3,white)+line('M50 51V54H53',ink,1.4)+
 windows(40,61,4,3.4,7,5.5,white)+line('M36 71H64',white,2)+
 repeat(3,i=>box(40+i*7,74,5.8,14,ink,2.9))+line('M7 88H93','#f8be8a',2)+glint(16,62,9),44)
const shibuya=svg(
 path('M4 68L51 44L96 68L50 95Z','#252953')+
 pair(path('M10 56L22 48L91 84L78 91Z','#494a74')+
 repeat(6,i=>line(`M${15+4*i} ${57+2.11*i}l8-5M${60+4*i} ${81+2.11*i}l8-5`,i%3?white:blue,2.6)))+
 box(8,29,24,20,'@tint')+path('M8 29L21 23L43 29V48L32 52V29Z','#41457a')+
 box(10,31,20,14,'@red')+ellipse(20,38,5,5,peach)+
 line('M10 48H30M35 32L40 30M35 38L40 36M35 44L40 42',blue,2)+
 box(43,13,21,32,'@glass')+path('M64 13L75 19V43L64 45Z','#5a4f97')+
 box(46,16,15,21,ink)+path('M59 18L49 26H54L48 35L59 25H54Z','#ff93bd')+
 line('M47 40H60M68 20L72 22M68 26L72 28',blue,2.1)+
 path('M64 40L83 32L93 36V52L83 58L64 49Z','@tint')+
 path('M66 41L83 35V54L66 48Z','#ff67a2')+
 line('M69 43L79 40M69 46L78 47M86 40L91 38M86 45L91 43M86 50L91 48',white,2)+
 glint(10,48,7)+glint(80,43,8)+glint(53,28,8),39)
const shinjuku=svg(
 box(35,49,30,39,'@tint')+repeat(6,i=>line(`M42 ${54+5*i}h16`,blue,2))+
 pair(line('M27 13V23',peach,1.3)+glint(27,13,5)+
 path('M14 88V42H18V22L31 17L44 23V88Z','@glass')+
 path('M31 17L44 23V88H31Z','@tint')+
 path('M18 22L31 17L44 23L30 28Z','#e3dbff')+
 line('M18 26V79M30 29V78M41 26V73',blue,1.9)+
 repeat(10,i=>line(`M21 ${28+i*5}h6M34 ${30+i*5}h4`,i%3===0?peach:blue,2.4))+
 path('M8 87V59L15 56L23 59V88Z','@roof')+
 line('M12 61V83M19 61V83',blue,1.9))+
 path('M26 88V77L50 70L74 77V88Z','@dark')+line('M27 78L50 71L73 78',blue,2.2)+
 windows(30,80,7,3.5,7,6)+line('M9 88H91','#8ac7f7',2.4),42)
const dome=svg(
 path('M11 56Q50 39 89 56L84 77Q50 94 16 77Z','@tint')+
 path('M9 55Q11 25 49 24Q88 24 91 55Q50 76 9 55Z','@ice')+
 pair(repeat(3,i=>line(`M50 25Q${21+i*12} 30 ${18+i*13} ${58+i*3}`,'#f5ffff',1.6)))+
 line('M14 42Q50 56 86 42M22 33Q50 43 78 33','#c8eeff',1.5)+
 line('M10 55Q50 76 90 55',white,2.5)+line('M14 62Q50 80 86 62','#66edff',3)+
 repeat(11,i=>box(18+6.1*i,69-6*Math.pow((i-5)/5,2)+4,3.5,7,peach,1))+
 line('M16 78Q50 96 84 78','#a1e8ff',2)+trees(12,83,.9)+trees(86,84,.95)+glint(36,67,10),42)
const cherry=(x,y,k=1)=>group(`translate(${x} ${y}) scale(${k})`,
 line('M0 0L1-18M0-5L-9-14M0-8L9-17','#bc7692',3)+
 ellipse(0,-17,16,8,'#bd578e')+
 repeat(6,i=>ellipse([-10,9,3,-4,-3,4][i],[-17,-17,-23,-22,-14,-16][i],7,6,'@blossom'))+
 line('M-12-18L-9-19M-3-25H0M5-17H7',white,2))
const ueno=svg(
 cherry(26,66,1.20)+cherry(69,65,1.32)+
 path('M20 83Q50 72 80 83H20Z','@green')+tier(63,59)+
 line('M50 44V55M33 78H67',peach,2)+box(46,66,8,11,ink)+
 path('M42 77L58 77L72 89L28 89Z','@ice')+
 line('M39 81H61M35 85H65',ink,1.5)+
 cherry(20,84,1.09)+cherry(80,86,1.03)+trees(24,89,.7)+trees(71,90,.64)+
 glint(39,69,7)+glint(60,69,7),42)
const gate=svg(
 trees(23,83,1.65)+trees(77,83,1.6)+trees(21,66,.95)+trees(79,66,.95)+
 path('M35 82H65L74 90H26Z','@roof')+
 pair(path('M23 89L28 30L37 31L33 89Z','@wall')+line('M29 34L25 86','#ffb373',2)+
 path('M21 89L22 80H34L35 89Z',ink)+line('M23 80H34',peach,2))+
 box(14,45,72,7,'@wall')+line('M14 45H86',peach,1.6)+
 path('M8 22Q50 29 92 22L87 34H13Z','@wall')+
 path('M4 17Q50 25 96 17L92 25Q50 33 8 25Z','@dark')+
 line('M6 18Q50 26 94 18','#a4d3ed',2.5)+line('M10 25Q50 33 90 25',peach,2)+
 box(44,32,12,17,peach,1)+box(46,33,8,14,ink)+
 line('M50 36V44',peach,1.5)+glint(23,27,8),37)
export const landmarks = { skytree, sensoji, palace, tower, tokyo, shibuya, shinjuku, ueno, dome, gate }
