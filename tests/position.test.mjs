import assert from 'node:assert/strict';
import {matchStation,parseCode,rideStops,motionWindow} from '../dist/position.js';
import {planner} from '../dist/routing.mjs';
import net from '../dist/network.json' with {type:'json'};
import geo from '../dist/stations.geo.json' with {type:'json'};
import {places} from '../dist/places.js';
import {landmarks} from '../dist/landmarks.js';
const db=Object.fromEntries(net.stations.flatMap(s=>s.codes.map(c=>[c,s])));
const gps=(latitude,longitude,accuracy=7,ms=0)=>matchStation({coords:{latitude,longitude,accuracy},timestamp:50000-ms},geo,50000);
assert.equal(Object.keys(geo).length,net.stations.length);
let count=0;
for(const s of net.stations){
 assert.ok(geo[s.id].length);
 for(const code of s.codes)assert.equal(parseCode(code.toLowerCase(),db),code);
 for(const line of geo[s.id]){
  for(let j=1;j<line.length;j++){
   const [lat,lon]=line[j].map((q,k)=>(q+line[j-1][k])/2);
   const match=gps(lat,lon);
   assert.ok(match.rows.find(r=>r.id===s.id&&r.meters<0.01),s.id);
   count++
  }
 }
}
assert.equal(gps(35.709921,139.790308).rows[0].id,'G18');
assert.equal(gps(35.709921,139.790308,225).status,'ambiguous');
assert.equal(gps(35.709921,139.790308,2250).status,'weak');
assert.equal(gps(35.709921,139.790308,12,22500).status,'stale');
assert.equal(gps(45,120).status,'far');
assert.equal(gps(null,NaN).status,'invalid');
for(const bad of ['102','G99','22','ABC','M','S2H2','G01G02'])assert.equal(parseCode(bad,db,true),null);
assert.equal(parseCode('Ｇ １８',db),'G18');
assert.equal(parseCode('G\n18',db,true),'G18');
assert.equal(parseCode('Mb 03',db),'Mb03');
for(const a of places){assert.ok(landmarks[a.key]);assert.ok(db[a.code]);assert.match(a.url,/^https:/)}
let test=motionWindow(),ms=5;
function feed(seconds,mag){let events=[];for(let j=0;j<seconds*20;j++){ms+=50;events.push(test(ms,{x:mag,y:0,z:0}))}return events}
assert.ok(!feed(20,0).includes('possible'));
assert.ok(!feed(5,.56).includes('possible'));
assert.ok(!feed(10,0).includes('possible'));
assert.ok(!feed(26,.38).includes('possible'));
assert.ok(feed(10,0).includes('possible'));
assert.ok(!feed(20,0).includes('possible'));
feed(24,.35);ms+=5200;assert.ok(!feed(10,0).includes('possible'));
const r=planner(net)('G18','G01');
const trip=rideStops(r,db);assert.equal(trip.length,r.stops+1);assert.equal(trip.find(s=>s.code==='G12').out,'Z09');
console.log(count,'segment midpoints,',net.stations.length,'stations,',Object.keys(db).length,'codes. Accuracy gates, motion states, landmark links and transfer boundaries passed.');
