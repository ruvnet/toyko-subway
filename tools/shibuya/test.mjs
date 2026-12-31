import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createIndex} from './index.js';

const bytes = readFileSync(new URL('../../dist/shibuya/engine.wasm', import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'), '3a600199e80e2554fe0711201a51cccb1a82c07701a66d1786b38c9718b8b298');
const data = Array.from({length: 128}, (_, i) => ({id:i, x: ((i*37)%105)-65, z: ((i*89)%173)-75}));
const variants = {
  'RuVector WASM': () => new Response(bytes),
  'JavaScript': () => new Response(null, {status:404})
};
let count = 0;
for (const [engine, reply] of Object.entries(variants)) {
  globalThis.fetch = async url => {
    assert.equal(url, './engine.wasm');
    return reply();
  };
  const index = await createIndex(data);
  assert.equal(engine, index.engine);
  for (let a = 0; a < 500; a++) {
    const x = a * 1.25 % 147 - 65;
    const z = a * 3.125 % 181 - 87;
    const k = a % 11;
    const d2 = p => (x-p.x)**2 + (z-p.z)**2;
    const expected = data.map(d2).sort((a,b)=>a-b).slice(0,k);
    const actual = index.nearest(x,z,k);
    assert.deepEqual(actual.map(d2), expected);
    assert.equal(new Set(actual).size, k);
    actual.forEach(p => assert.equal(p, data[p.id]));
    count++;
  }
  assert.equal(index.nearest(0,0,999).length,data.length);
  assert.deepEqual(index.nearest(NaN,10),[]);
  assert.deepEqual(index.nearest(0,0,-1),[]);
  assert.equal(engine, index.engine);
  const single = await createIndex([data[12], {x:NaN,z:0}]);
  assert.equal(single.nearest(0,0)[0],data[12]);
  assert.equal(single.engine,engine);
  assert.deepEqual((await createIndex([])).nearest(0,0),[]);
}
console.log('Passed',count,'queries plus boundary cases');
