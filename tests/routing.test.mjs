import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Run next to routing.mjs and network.json or pass the static asset directory.
// Optional second argument points at the RVLite browser module directory.
const root = path.resolve(process.argv[2] || path.dirname(new URL(import.meta.url).pathname));
const { planner, graphNetwork } = await import(pathToFileURL(path.join(root, 'routing.mjs')));
const network = JSON.parse(fs.readFileSync(path.join(root, 'network.json')));
const { stations, edges, walk } = network;
const count = stations.length;
assert.equal(count, 216);
assert.equal(edges.length, 279);
assert.equal(walk.length, 15);
const owner = new Map();
stations.forEach(({ codes }, i) => codes.forEach(c => owner.set(c, i)));
assert.equal(owner.size, 291);
const rides = new Set(), walks = new Set();
for (const { a, b, line } of edges) {
  rides.add(a + b + line);
  rides.add(b + a + line);
}
for (const [a, b] of walk) {
  walks.add(a + b);
  walks.add(b + a);
}
const vendor = process.argv[3] || path.join(root, 'vendor');
let topology = network;
if (process.argv[3] || fs.existsSync(path.join(vendor, 'rvlite.js'))) {
  const { default: init, RvLite } = await import(pathToFileURL(path.resolve(vendor, 'rvlite.js')));
  await init({ module_or_path: fs.readFileSync(path.join(vendor, 'rvlite_bg.wasm')) });
  const graph = RvLite.default();
  const start = performance.now();
  topology = graphNetwork(network, graph);
  const ms = performance.now() - start;
  assert.deepEqual(topology, network);
  assert.equal(graph.triple_count(), 294);
  console.log('RVLite roundtrip of 294 links:', ms.toFixed(2), 'ms');
  graph.free();
}
const plan = planner(topology);
const stats = route => [route.stops, route.transfers, route.minutes];
assert.deepEqual(stats(plan('G18', 'G19')), [1, 0, 2]);
assert.deepEqual(stats(plan('G18', 'M17')), [10, 1, 24]);
assert.deepEqual(stats(plan('G18', 'G01', 'transfers')), [17, 0, 34]);
assert.deepEqual(stats(plan('G18', 'G01', 'balanced')), [14, 1, 32]);
assert.deepEqual(stats(plan('G18', 'G01', 'stops')), [12, 3, 38]);
assert.deepEqual(stats(plan('Mb03', 'M05')), [4, 1, 12]);
assert.deepEqual(stats(plan('M05', 'Mb03')), [4, 1, 12]);
assert.deepEqual(stats(plan('M08', 'Mb03')), [5, 0, 10]);
assert.equal(plan('M08', 'Mb03').legs[0].toward, 'Mb03');
assert.equal(plan('Mb03', 'M08').legs[0].toward, 'M25');
assert.deepEqual(stats(plan('E29', 'E01')), [2, 1, 8]);
assert.deepEqual(stats(plan('E01', 'E29')), [2, 1, 8]);
assert.deepEqual(stats(plan('E29', 'E27')), [2, 0, 4]);
assert.deepEqual(stats(plan('E27', 'E01')), [0, 0, 6]);
assert.deepEqual(stats(planner({ ...network, walk: [] })('E27', 'E01')), [2, 1, 8]);
assert.deepEqual(stats(plan('G07', 'H05')), [1, 0, 8]);
assert.deepEqual(stats(plan('G01', 'F16')), [0, 0, 0]);
assert.throws(() => plan('not-a-station', 'G18'), RangeError);
assert.throws(() => plan('G18', 'M17', 'unknown'), RangeError);
for (const [a,b] of walk) assert.deepEqual(stats(plan(a, b)), [0, 0, 6]);

// Independent reference model. Enumerate all possible continuous train
// journeys along each service pattern, including two different Marunouchi
// patterns and one long Oedo pattern with Tochomae appearing twice.
const seq = (line, first, last) => Array.from({length: last - first + 1}, (_, j) => line + String(first + j).padStart(2, '0'));
const services = Object.entries({G:19,M:25,T:23,H:22,C:20,Y:24,Z:14,N:19,F:16,A:20,I:27,S:21})
  .map(([line, last]) => seq(line,1,last));
services.push([...seq('Mb',3,5), ...seq('M',6,25)], ['E28', ...seq('E',1,38)]);
function oracle(mode) {
  // 2n vertices, each station has a platform and an alighted state.
  const n = 2 * count;
  const d = Array.from({ length: n }, (_,i) => {
    const row = new Float64Array(n).fill(Infinity);
    row[i] = 0;
    return row;
  });
  const lower = (a, b, cost) => { d[a][b] = Math.min(d[a][b], cost); };
  const minutes = mode === 'balanced';
  for (let i = 0; i < count; ++i) lower(i + count, i, minutes ? 4 : 0);
  for (const [a, b] of walk) {
    for (const [u,v] of [[owner.get(a), owner.get(b)], [owner.get(b), owner.get(a)]]) {
      lower(u, v, minutes ? 6 : 0);
      lower(u + count, v, minutes ? 6 : 0);
    }
  }
  for (const service of services) {
    service.forEach((a, i) => service.forEach((b, j) => {
      if (a !== b) {
        const stops = Math.abs(i - j);
        lower(owner.get(a), owner.get(b) + count, minutes ? 2 * stops : mode === 'stops' ? stops : 1);
      }
    }));
  }
  for (let k = 0; k < n; ++k) for (let i = 0; i < n; ++i) {
    if (!Number.isFinite(d[i][k])) continue;
    const ik = d[i][k], row = d[i], via = d[k];
    for (let j = 0; j < n; ++j) if (row[j] > ik + via[j]) row[j] = ik + via[j];
  }
  return (a, b) => {
    const best = Math.min(d[a][b], d[a][b + count]);
    return mode === 'transfers' ? Math.max(0, best - 1) : best;
  };
}

let checked = 0;
for (const mode of ['balanced', 'stops', 'transfers']) {
  const expected = oracle(mode);
  const history = new Map();
  const started = performance.now();
  for (let a = 0; a < count; ++a) for (let b = 0; b < count; ++b) {
    const route = plan(stations[a].id, stations[b].id, mode);
    assert.ok(route);
    let cursor = a, stops = 0, trains = 0, duration = 0, justRode = false;
    for (const leg of route.legs) {
      const { codes } = leg;
      assert.equal(owner.get(codes[0]), cursor);
      assert.ok(codes.length >= 2);
      if (leg.kind === 'ride') {
        for (let k = 1; k < codes.length; ++k) assert.ok(rides.has(codes[k - 1] + codes[k] + leg.line));
        assert.equal(leg.minutes, 2 * (codes.length - 1));
        assert.equal(leg.changeMinutes, justRode ? 4 : 0);
        assert.ok(owner.has(leg.toward));
        assert.notEqual(codes[0], leg.toward);
        stops += codes.length - 1;
        duration += leg.changeMinutes;
        trains++;
        justRode = true;
      } else {
        assert.equal(leg.kind, 'walk');
        assert.ok(walks.has(codes.join('')));
        assert.equal(leg.minutes, 6);
        justRode = false;
      }
      duration += leg.minutes;
      cursor = owner.get(codes.at(-1));
    }
    assert.equal(cursor, b);
    assert.equal(route.stops, stops);
    assert.equal(route.minutes, duration);
    assert.equal(route.transfers, Math.max(0, trains - 1));
    assert.equal(route[mode === 'balanced' ? 'minutes' : mode], expected(a, b));
    if (a > b) assert.deepEqual(stats(route), history.get(b * count + a));
    else history.set(a * count + b, stats(route));
    ++checked;
  }
  console.log(mode, count * count, 'ordered pairs verified in', (performance.now() - started).toFixed(2), 'ms');
}
console.log('Passed', checked, 'route checks against independent all pairs reference.');
