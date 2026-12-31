// @ruvnet/sublinear-core 1.0.1 | MIT | see LICENSE.txt
import { csrFromCoo, isCsrMatrix, transpose, validateCsr } from './csr.js';
import { SublinearError, assertDimension, resolveLimits } from './errors.js';
function makeGraph(adjacency, ids, index) {
    validateCsr(adjacency);
    if (adjacency.rows !== adjacency.cols) throw new SublinearError('adjacency must be square', 'INVALID_DIMENSIONS');
    const n = adjacency.rows;
    const outWeight = new Float64Array(n);
    const { rowPtr, values } = adjacency;
    for(let u = 0; u < n; u++){
        let s = 0;
        for(let k = rowPtr[u], e = rowPtr[u + 1]; k < e; k++){
            if (values[k] < 0) throw new SublinearError('edge weights must be non-negative', 'INVALID_INPUT');
            s += values[k];
        }
        outWeight[u] = s;
    }
    return {
        n,
        adjacency,
        outWeight,
        ids,
        indexOf: index ? (id)=>index.get(id) ?? -1 : (id)=>typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < n ? id : -1
    };
}
export function graphFromEdges(edges, options = {}) {
    const limits = resolveLimits(options.limits);
    if (edges == null || typeof edges[Symbol.iterator] !== 'function') {
        throw new SublinearError('edges must be iterable', 'INVALID_INPUT');
    }
    const list = Array.isArray(edges) ? edges : Array.from(edges);
    const m = options.undirected ? list.length * 2 : list.length;
    if (m > limits.maxNonZeros) throw new SublinearError(`edge count ${m} exceeds limit ${limits.maxNonZeros}`, 'LIMIT_EXCEEDED');
    let useMap = options.ids === 'map';
    if (!useMap) {
        for (const e of list){
            if (!Array.isArray(e) || e.length < 2) throw new SublinearError('each edge must be [source, target, weight?]', 'INVALID_INPUT');
            if (!(Number.isInteger(e[0]) && Number.isInteger(e[1]) && e[0] >= 0 && e[1] >= 0)) {
                useMap = true;
                break;
            }
        }
    }
    const src = new Uint32Array(m);
    const dst = new Uint32Array(m);
    const w = new Float64Array(m);
    let ids;
    let index;
    let n = 0;
    const idOf = (id)=>{
        if (!index) {
            const v = id;
            if (v + 1 > n) n = v + 1;
            return v;
        }
        let i = index.get(id);
        if (i === undefined) {
            if (typeof id !== 'string' && typeof id !== 'number') {
                throw new SublinearError('node ids must be strings or numbers', 'INVALID_INPUT');
            }
            i = ids.length;
            ids.push(id);
            index.set(id, i);
        }
        return i;
    };
    if (useMap) {
        ids = [];
        index = new Map();
    }
    let k = 0;
    for (const e of list){
        if (!Array.isArray(e) || e.length < 2) throw new SublinearError('each edge must be [source, target, weight?]', 'INVALID_INPUT');
        const weight = e[2] ?? 1;
        if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0) {
            throw new SublinearError('edge weight must be a finite non-negative number', 'INVALID_INPUT');
        }
        const a = idOf(e[0]);
        const b = idOf(e[1]);
        src[k] = a;
        dst[k] = b;
        w[k] = weight;
        k++;
        if (options.undirected) {
            src[k] = b;
            dst[k] = a;
            w[k] = weight;
            k++;
        }
    }
    if (index) n = ids.length;
    if (options.n !== undefined) {
        const declared = assertDimension('n', options.n, limits);
        if (index) {
            if (declared < n) throw new SublinearError(`n (${declared}) is smaller than the number of distinct ids (${n})`, 'INVALID_DIMENSIONS');
        } else if (declared < n) {
            throw new SublinearError(`edge endpoint ${n - 1} is out of range for n = ${declared}`, 'INVALID_DIMENSIONS');
        }
        n = declared;
    }
    assertDimension('n', n, limits);
    const adjacency = csrFromCoo({
        rows: n,
        cols: n,
        rowIndices: src,
        colIndices: dst,
        values: w
    }, {
        limits,
        dropZeros: true
    });
    return makeGraph(adjacency, ids, index);
}
export function graphFromAdjacency(adjacency, options = {}) {
    if (!(Array.isArray(adjacency) || ArrayBuffer.isView(adjacency))) {
        throw new SublinearError('adjacency must be an array of neighbour lists', 'INVALID_INPUT');
    }
    const edges = [];
    const n = adjacency.length;
    for(let u = 0; u < n; u++){
        const row = adjacency[u];
        if (row == null) continue;
        for(let k = 0; k < row.length; k++){
            const v = row[k];
            if (!Number.isInteger(v) || v < 0 || v >= n) {
                throw new SublinearError(`adjacency[${u}][${k}] = ${v} out of range [0, ${n})`, 'INVALID_DIMENSIONS');
            }
            edges.push([
                u,
                v
            ]);
        }
    }
    return graphFromEdges(edges, {
        ...options,
        n,
        ids: 'auto'
    });
}
export function graphFromCsr(adjacency) {
    return makeGraph(adjacency);
}
export function toGraph(g) {
    if (isCsrMatrix(g)) return graphFromCsr(g);
    if (g && typeof g === 'object' && isCsrMatrix(g.adjacency) && g.outWeight instanceof Float64Array) {
        return g;
    }
    throw new SublinearError('expected a Graph (from graphFromEdges/graphFromAdjacency) or a CSR adjacency matrix', 'INVALID_INPUT');
}
const inCache = new WeakMap();
export function inAdjacency(g) {
    let t = inCache.get(g.adjacency);
    if (!t) {
        t = transpose(g.adjacency);
        inCache.set(g.adjacency, t);
    }
    return t;
}
export function resolveSeeds(g, seeds) {
    const out = new Map();
    const add = (id, w)=>{
        if (typeof w !== 'number' || !Number.isFinite(w) || w < 0) {
            throw new SublinearError('seed weights must be finite and non-negative', 'INVALID_INPUT');
        }
        const i = g.indexOf(id);
        if (i < 0) throw new SublinearError(`unknown seed node ${String(id)}`, 'UNKNOWN_NODE');
        out.set(i, (out.get(i) ?? 0) + w);
    };
    if (typeof seeds === 'string' || typeof seeds === 'number') add(seeds, 1);
    else if (Array.isArray(seeds)) for (const s of seeds)add(s, 1);
    else if (seeds instanceof Map) for (const [s, w] of seeds)add(s, w);
    else if (seeds && typeof seeds === 'object') {
        for (const key of Object.keys(seeds)){
            const id = g.ids ? key : Number(key);
            add(id, seeds[key]);
        }
    } else throw new SublinearError('seeds must be an id, an array of ids, or an id -> weight map', 'INVALID_INPUT');
    let total = 0;
    for (const v of out.values())total += v;
    if (!(total > 0)) throw new SublinearError('seed weights must not all be zero', 'INVALID_INPUT');
    for (const [k, v] of out)out.set(k, v / total);
    return out;
}
export function topK(scores, k, graph) {
    if (!Number.isInteger(k) || k < 0) throw new SublinearError('k must be a non-negative integer', 'INVALID_INPUT');
    const entries = [];
    if (scores instanceof Map) for (const [i, s] of scores)entries.push([
        i,
        s
    ]);
    else for(let i = 0; i < scores.length; i++)entries.push([
        i,
        scores[i]
    ]);
    entries.sort((a, b)=>b[1] - a[1] || a[0] - b[0]);
    return entries.slice(0, k).map(([index, score])=>({
            node: graph?.ids ? graph.ids[index] : index,
            index,
            score
        }));
}
