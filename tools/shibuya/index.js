// @ruvector/rvf-wasm 0.1.13. Same-origin, no telemetry or location uploads.
// Coordinates are local x and z in metres. Each index owns a WASM instance,
// so dropping the index releases its store and all scratch memory.
async function build(points) {
  const response = await fetch('./engine.wasm', {signal: AbortSignal.timeout(4500)});
  if (!response.ok) throw Error('Unable to load spatial engine');
  const {instance} = await WebAssembly.instantiate(await response.arrayBuffer());
  const rv = instance.exports;
  const n = points.length, l2 = 0;
  const handle = rv.rvf_store_create(2, l2);
  if (handle <= 0) throw Error('Cannot create spatial index');

  // Reuse ingest space for queries, including the largest possible result.
  // Input records are two f32 coordinates and a separate dense u64 ID.
  const ptr = rv.rvf_alloc(8 + 16 * n);
  if (!ptr) throw Error('No spatial memory');
  let view = new DataView(rv.memory.buffer);
  const ids = ptr + 8 * n;
  for (let i = 0; i < n; i++) {
    view.setFloat32(ptr + 8*i, points[i].x, true);
    view.setFloat32(ptr + 8*i + 4, points[i].z, true);
    view.setUint32(ids + 8*i, i, true);
    view.setUint32(ids + 8*i + 4, 0, true);
  }
  if (rv.rvf_store_ingest(handle, ptr, ids, n) !== n) throw Error('Incomplete spatial index');
  const out = ptr + 8;
  return (x, z, k) => {
    if (view.buffer !== rv.memory.buffer) view = new DataView(rv.memory.buffer);
    view.setFloat32(ptr, x, true);
    view.setFloat32(ptr+4, z, true);
    if (rv.rvf_store_query(handle, ptr, k, l2, out) !== k) throw Error('Incomplete spatial query');
    if (view.buffer !== rv.memory.buffer) view = new DataView(rv.memory.buffer);
    // Results are packed u64 ID and f32 distance. All our IDs fit u32.
    const result = [];
    for (let i = 0; i < k; i++) {
      const point = points[view.getUint32(out + 12*i, true)];
      if (!point) throw Error('Invalid spatial result');
      result.push(point);
    }
    return result;
  };
}

export async function createIndex(points) {
  const rows = points.filter(p => Number.isFinite(p.x) && Number.isFinite(p.z));
  let query = null;
  if (rows.length) {
    try { query = await build(rows); } catch { /* JS fallback for offline or unsupported browsers */ }
  }
  return {
    get engine() { return query ? 'RuVector WASM' : 'JavaScript'; },
    nearest(x, z, k = 1) {
      k = Math.min(rows.length, Math.floor(k));
      if (!(k > 0) || !Number.isFinite(x) || !Number.isFinite(z)) return [];
      if (query) {
        try { return query(x, z, k); } catch { query = null; }
      }
      const d = p => (p.x - x)**2 + (p.z - z)**2;
      return rows.slice().sort((a, b) => d(a) - d(b)).slice(0, k);
    }
  };
}
