import { loadRuntime } from './src/index.js';
import model from './station-model.js';
export { features } from './features.js';

/** Neural relevance scores for station name candidates. Preserve exact and station code matches separately. */
export async function createRanker(options = {}) {
  const runtime = await loadRuntime(options);
  const network = runtime.prepare(model, {maxRows: 512});
  const rank = row => network.predict(Float64Array.from(row), 1)[0];
  rank.batch = rows => {
    const n = rows.length;
    if (n > 512) throw new RangeError('Maximum 512 candidates');
    if (!n) return new Float64Array();
    const input = new Float64Array(n * 4);
    for (let i = 0; i < n; i++) {
      if (rows[i].length !== 4) throw new RangeError('Expected four search features');
      input.set(rows[i], i * 4);
    }
    return network.predict(input, n);
  };
  rank.backend = runtime.backend;
  rank.dispose = () => network.dispose();
  return rank;
}
