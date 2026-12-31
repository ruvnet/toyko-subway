// Run from the project root: node tests/journey.test.mjs
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root = pathToFileURL(process.cwd()+'/dist/');
const {default:net} = await import(new URL('network.json',root), {with:{type:'json'}});
const {planner,timing} = await import(new URL('routing.mjs',root));
const {itinerary,keyOf,samplePath} = await import(new URL('journey.js',root));
const db = Object.fromEntries(net.stations.flatMap(s=>s.codes.map(code=>[code,s])));
const index = new Map(net.edges.map(e=>[keyOf(e.a,e.b),e]));
const near = (p,x,y) => assert(Math.hypot(p.x-x,p.y-y)<1e-7);
const lines = new Set();
for(const {a,b,d,points,line} of net.edges) {
  const path = samplePath(d);
  assert.deepEqual(path[0],points[0]);
  assert.deepEqual(path.at(-1),points.at(-1));
  const ride = codes => itinerary({legs:[{kind:'ride',codes,line,minutes:timing.stop}]},db,index);
  const forward = ride([a,b]), reverse = ride([b,a]);
  near(forward.at(0),...points[0]);
  near(forward.at(1),...points.at(-1));
  for(let i=0;i<=16;i++){
    const p=forward.at(i/16), q=reverse.at(1-i/16);
    assert(Number.isFinite(p.angle)&&Number.isFinite(q.angle));
    near(p,q.x,q.y);
  }
  lines.add(line);
}
assert.equal(lines.size,Object.keys(net.lines).length);
for(const [a,b] of net.walk)for(const [x,y] of [[a,b],[b,a]]){
  const trip=itinerary({legs:[{kind:'walk',codes:[x,y],minutes:timing.walk}]},db,index);
  near(trip.at(0),db[x].x,db[x].y);
  near(trip.at(.5),(db[x].x+db[y].x)/2,(db[x].y+db[y].y)/2);
  near(trip.at(1),db[y].x,db[y].y);
}
const route=planner(net);
let checks=0,changes=0,walks=0;
for(const {id:a} of net.stations)for(const mode of ['balanced','transfers','stops'])for(const {id:b} of net.stations){
  if(a===b)continue; // The player opens only for distinct endpoints.
  const r=route(a,b,mode), t=itinerary(r,db,index);
  assert.equal(r.minutes,t.total);
  assert.equal(db[t.at(0).stage.a].id,a);
  assert.equal(db[t.at(1).stage.b].id,b);
  assert(!t.at(.999).arrived&&t.at(1).arrived);
  let elapsed=0,stops=0,last=a;
  for(const s of t.spans){
    assert.equal(db[s.a].id,last);
    last=db[s.b].id;
    assert.equal(s.start,elapsed);
    elapsed+=timing[s.kind==='ride'?'stop':s.kind];
    assert.equal(s.end,elapsed);
    const mid=t.at((s.start+s.end)/(2*t.total));
    assert.equal(mid.stage,s);
    if(s.kind==='ride')stops++;
    if(s.kind==='walk')walks++;
    if(s.kind==='change'){changes++;near(mid,db[s.a].x,db[s.a].y)}
  }
  assert.equal(stops,r.stops);
  assert.equal(elapsed,r.minutes);
  checks++;
}
assert(changes>0&&walks>0);
console.log({lines:lines.size,railDirections:net.edges.length*2,walkDirections:net.walk.length*2,checks,changes,walks});
