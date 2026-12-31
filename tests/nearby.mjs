import {nearby} from '../dist/nearby.js';
import assert from 'node:assert/strict';
let ok,fail,id=0,result,enabled=true,cleared=[];
const p=nearby({allowed:()=>enabled,provider:{watchPosition(a,b){ok=a;fail=b;return id++},clearWatch(i){cleared.push(i)}},load:async()=>({G18:[[[35,139],[35,139.001]]],G19:[[[35.008,139],[35.008,139.001]]]}),show:x=>result=x});
const fix=(accuracy=10,latitude=35,timestamp=Date.now())=>({coords:{accuracy,latitude,longitude:139},timestamp});
p.start();p.start();assert.equal(id,1);await ok(fix());assert.equal(result,'G18');
for(const bad of [fix(500),fix(15,35.004),fix(10,35,Date.now()-21000),fix(5,36)]){await ok(bad);assert.equal(result,null)}
let delayed=ok(fix());enabled=false;p.stop();await delayed;assert.equal(result,null);p.start();assert.equal(id,1);enabled=true;p.start();fail({code:1});p.start();assert.equal(id,2);p.start(true);await ok(fix(12,35.008));assert.equal(result,'G19');p.stop();assert.deepEqual(cleared,[0,1,2]);console.log('Foreground watch, ambiguity, age, range, denial, late callback and resume passed')
