// Static topology only. Walking and ride durations are heuristic estimates.
export const timing = Object.freeze({ stop: 2, change: 4, walk: 6 });
const modes = ['balanced', 'stops', 'transfers'];

// A train can continue from the branch to the shared section, but cannot
// reverse from one fork to the other without a change.
function changesTrain(incoming, ride) {
  if (incoming.line !== ride.line) return true;
  if (ride.a === 'E28') return incoming.a === 'E01' || ride.b === 'E01';
  if (ride.a === 'M06') return incoming.a !== 'M07' && ride.b !== 'M07';
  return false;
}

function direction(line, codes, ends) {
  const [a, b] = codes;
  if (line === 'E') {
    // The Oedo line is an open loop. At Tochomae, identify the next station
    // on the requested side of the loop to avoid naming the origin.
    if (a === 'E28') return b === 'E29' ? 'E38' : b;
    if (a === 'E01' && b === 'E28') return 'E28';
    if (a > b) return codes.includes('E27') && a > 'E28' ? 'E27' : 'E28';
    return 'E38';
  }
  const up = Number(b.slice(-2)) > Number(a.slice(-2));
  if (!up && line === 'M' && codes.some(c => c.startsWith('Mb'))) return 'Mb03';
  return ends.get(line)[up ? 1 : 0];
}

// Small binary heap with deterministic tie breaking by vertex id.
function earlier(a, b) {
  return a.score < b.score || (a.score === b.score && a.to < b.to);
}

function put(heap, item) {
  let i = heap.length;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (!earlier(item, heap[parent])) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = item;
}

function take(heap) {
  const result = heap[0], tail = heap.pop();
  if (heap.length) {
    let i = 0;
    while (2 * i + 1 < heap.length) {
      let child = 2 * i + 1;
      if (child + 1 < heap.length && earlier(heap[child + 1], heap[child])) child++;
      if (!earlier(heap[child], tail)) break;
      heap[i] = heap[child];
      i = child;
    }
    heap[i] = tail;
  }
  return result;
}

// Each state remembers the incoming ride, or whether the person walking
// has boarded yet. A walking leg by itself is never a train transfer.
export function planner({ stations, edges, walk }) {
  const names = new Map(), ends = new Map();
  const verts = [], starts = [], walked = [], outgoing = stations.map(() => []);
  function vertex(station, ridden, incoming = null) {
    const id = verts.length;
    verts.push({ station, ridden, incoming, links: [] });
    return id;
  }
  stations.forEach(({ id, codes }, station) => {
    for (const key of [id, ...codes]) names.set(key, station);
    starts.push(vertex(station, false));
    walked.push(vertex(station, true));
  });
  function stationOf(code) {
    const index = names.get(code);
    if (index === undefined) throw new RangeError('Unknown subway station ' + code);
    return index;
  }
  function add(a, b, line) {
    const station = stationOf(b);
    const edge = { a, b, line, station };
    if (line) {
      edge.to = vertex(station, true, edge);
      if (!ends.has(line)) ends.set(line, [a, a]);
      const pair = ends.get(line);
      if (a < pair[0]) pair[0] = a;
      if (a > pair[1] && !a.startsWith('Mb')) pair[1] = a;
    }
    outgoing[stationOf(a)].push(edge);
  }
  for (const { a, b, line } of edges) {
    add(a, b, line);
    add(b, a, line);
  }
  for (const pair of walk) {
    for (let i = 1; i < pair.length; ++i) {
      add(pair[i - 1], pair[i], null);
      add(pair[i], pair[i - 1], null);
    }
  }
  // Encode each lexicographic objective exactly. Positive costs imply an
  // optimal simple path, so each accumulated metric stays below radix.
  const radix = 1 + 6 * verts.length;
  const rank = (x, y, z) => (x * radix + y) * radix + z;
  for (const v of verts) {
    for (const e of outgoing[v.station]) {
      // No immediate U-turns that would evade a branch transfer.
      if (v.incoming?.a === e.b && e.line === v.incoming?.line) continue;
      const ride = e.line !== null;
      const transfer = Number(ride && v.ridden && (!v.incoming || changesTrain(v.incoming, e)));
      const minutes = ride ? timing.stop + (v.incoming ? transfer * timing.change : 0) : timing.walk;
      const stops = Number(ride);
      const to = ride ? e.to : (v.ridden ? walked : starts)[e.station];
      v.links.push({
        to, e, transfer,
        costs: [rank(minutes, transfer, stops), rank(stops, minutes, transfer), rank(transfer, minutes, stops)]
      });
    }
  }
  // Cache a bounded number of single source shortest path trees. Many
  // destination queries from the same origin require no graph traversal.
  const cache = new Map();
  function tree(source, mode) {
    const key = source * modes.length + mode;
    if (cache.has(key)) return cache.get(key);
    const dist = new Float64Array(verts.length).fill(Infinity);
    const result = new Int32Array(stations.length).fill(-1);
    const prev = new Int32Array(verts.length).fill(-1);
    const path = new Array(verts.length);
    const start = starts[source];
    dist[start] = 0;
    const heap = [{ score: 0, to: start }];
    let remaining = stations.length;
    while (heap.length) {
      const { score, to } = take(heap);
      if (score !== dist[to]) continue;
      const v = verts[to];
      if (result[v.station] === -1) {
        result[v.station] = to;
        if (!--remaining) break;
      }
      for (const link of v.links) {
        const value = score + link.costs[mode];
        if (value >= dist[link.to]) continue;
        dist[link.to] = value;
        prev[link.to] = to;
        path[link.to] = link;
        put(heap, { score: value, to: link.to });
      }
    }
    if (cache.size >= 12) cache.delete(cache.keys().next().value);
    // The high radix digit already holds shortest ride time. No leg materialization.
    const minutes=mode===0?stations.map(({id},i)=>[id,Math.floor(dist[result[i]]/(radix*radix))]).sort((a,b)=>a[1]-b[1]):null;
    const data = { result, path, prev, minutes };
    cache.set(key, data);
    return data;
  }
  function journey(fromId, toId, mode = 'balanced') {
    const objective = modes.indexOf(mode);
    if (objective < 0) throw new RangeError('Unknown route mode ' + mode);
    const from = stationOf(fromId), to = stationOf(toId);
    const { result, path, prev } = tree(from, objective);
    if (result[to] === -1) return null;
    const steps = [];
    for (let node = result[to]; prev[node] !== -1; node = prev[node]) steps.push(path[node]);
    let stops = 0, transfers = 0, minutes = 0;
    const legs = [];
    for (const { e, transfer } of steps.reverse()) {
      const last = legs.at(-1);
      if (!e.line) {
        legs.push({ kind: 'walk', codes: [e.a, e.b], minutes: timing.walk });
        minutes += timing.walk;
        continue;
      }
      const changeMinutes = last?.kind === 'ride' && transfer ? timing.change : 0;
      if (!last || transfer || last.kind !== 'ride') {
        legs.push({ kind: 'ride', line: e.line, codes: [e.a], minutes: 0, changeMinutes });
      }
      const leg = legs.at(-1);
      leg.codes.push(e.b);
      leg.minutes += timing.stop;
      stops++;
      minutes += timing.stop + changeMinutes;
      transfers += transfer;
    }
    for (const leg of legs) {
      if (leg.kind === 'ride') leg.toward = direction(leg.line, leg.codes, ends);
    }
    return { stops, transfers, minutes, legs };
  }
  journey.reach=from=>tree(stationOf(from),0).minutes;
  return journey;
}

// RVLite stores one triple per physical link. Query results are unordered,
// so reattach the drawing geometry and restore the original tie break order.
export function graphNetwork(network, graph) {
  const linePrefix = 'urn:line:', stationPrefix = 'urn:station:';
  const walkPredicate = 'urn:link:walk';
  const original = new Map();
  function insert(a, b, predicate, i) {
    original.set(a + '|' + b, i);
    graph.add_triple('<' + stationPrefix + a + '>', '<' + predicate + '>', '<' + stationPrefix + b + '>');
  }
  network.edges.forEach(({ a, b, line }, i) => insert(a, b, linePrefix + line, i));
  network.walk.forEach(([a, b], i) => insert(a, b, walkPredicate, i));
  const rows = graph.sparql('SELECT ?s ?p ?o WHERE { ?s ?p ?o }').bindings;
  if (rows.length !== network.edges.length + network.walk.length) throw new Error('RVLite link count mismatch');
  const edges = [], walk = [];
  for (const { s, p, o } of rows) {
    const a = s.value.slice(stationPrefix.length), b = o.value.slice(stationPrefix.length);
    const key = a + '|' + b, index = original.get(key);
    if (index === undefined || !s.value.startsWith(stationPrefix) || !o.value.startsWith(stationPrefix)) {
      throw new Error('RVLite station mismatch');
    }
    original.delete(key);
    if (p.value === walkPredicate) {
      if (network.walk[index]?.[0] !== a || network.walk[index]?.[1] !== b) throw new Error('RVLite walk mismatch');
      walk[index] = [a, b];
    } else {
      const edge = network.edges[index];
      if (edge?.a !== a || edge.b !== b || p.value !== linePrefix + edge.line) throw new Error('RVLite line mismatch');
      edges[index] = { ...edge, a, b, line: p.value.slice(linePrefix.length) };
    }
  }
  return { ...network, edges, walk };
}
