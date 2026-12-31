/** The same compact query features are used to build the training set and rerank at runtime. */
function words(value) {
  return String(value ?? '').slice(0, 80).normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036f]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
function edit(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const n = b.length;
  let before = new Uint16Array(n + 1);
  let last = new Uint16Array(n + 1);
  let row = new Uint16Array(n + 1);
  for (let j = 0; j <= n; j++) last[j] = j;
  for (let i = 1; i <= a.length; i++) {
    row[0] = i;
    for (let j = 1; j <= n; j++) {
      let best = Math.min(last[j] + 1, row[j-1] + 1, last[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) best = Math.min(best, before[j-2] + 1);
      row[j] = best;
    }
    [before,last,row] = [last,row,before];
  }
  return 1 - last[n] / Math.max(a.length, b.length);
}
function grams(s) {
  const map = new Map();
  for (let i = 0; i < s.length; i++) {
    const gram = s.slice(i, i+2);
    map.set(gram, 1 + (map.get(gram) || 0));
  }
  return map;
}
function lexicalCosine(x,y) {
  let xy = 0, xx = 0, yy = 0;
  const left = grams(x), right = grams(y);
  for (const [g, v] of left) { xy += v * (right.get(g) || 0); xx += v*v; }
  for (const v of right.values()) yy += v*v;
  return xy / Math.sqrt(xx * yy || 1);
}
export function features(query, name, cosine) {
  const q = words(query), n = words(name);
  const s = q.join(''), t = n.join('');
  if (!s || !t) return [0, 0, 0, 0];
  const coverage = q.filter(k => n.some(word => word.startsWith(k)) || t.includes(k)).length / q.length;
  return [edit(s, t), Number(t.startsWith(s)), coverage,
          Number.isFinite(cosine) ? Math.min(1,Math.max(0,cosine)) : lexicalCosine(s,t)];
}
