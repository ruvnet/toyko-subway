// @ruvnet/sublinear-core 1.0.1 | MIT | see LICENSE.txt
import { inAdjacency, resolveSeeds, toGraph } from './graph.js';
import { SublinearError, assertPositive, assertProbability, resolveLimits } from './errors.js';
function pushParams(options, limits) {
    const d = assertProbability('damping', options.damping ?? 0.85);
    const eps = assertPositive('epsilon', options.epsilon ?? 1e-6);
    const cap = options.maxPushes ?? limits.maxPushes;
    if (!Number.isInteger(cap) || cap <= 0 || cap > limits.maxPushes) {
        throw new SublinearError(`maxPushes must be an integer in [1, ${limits.maxPushes}]`, 'LIMIT_EXCEEDED');
    }
    return {
        d,
        eps,
        cap
    };
}
export function forwardPush(graph, seeds, options = {}) {
    const limits = resolveLimits(options.limits);
    const g = toGraph(graph);
    const { d, eps, cap } = pushParams(options, limits);
    const seedDist = resolveSeeds(g, seeds);
    const { rowPtr, colIdx, values } = g.adjacency;
    const outW = g.outWeight;
    const n = g.n;
    const denseAt = n >>> 3;
    let pMap = new Map();
    let rMap = new Map(seedDist);
    let pArr = null;
    let rArr = null;
    const queue = [];
    const threshold = (u)=>eps * Math.max(1, rowPtr[u + 1] - rowPtr[u]);
    for (const [u, ru] of rMap)if (ru >= threshold(u)) queue.push(u);
    const getR = (u)=>rArr ? rArr[u] : rMap.get(u) ?? 0;
    const setR = (u, v)=>{
        if (rArr) rArr[u] = v;
        else rMap.set(u, v);
    };
    const addR = (u, delta)=>{
        const old = getR(u);
        const nv = old + delta;
        setR(u, nv);
        const th = eps * Math.max(1, rowPtr[u + 1] - rowPtr[u]);
        if (old < th && nv >= th) queue.push(u);
    };
    let pushes = 0;
    let head = 0;
    while(head < queue.length && pushes < cap){
        if (!rArr && rMap.size > denseAt && denseAt > 0) {
            rArr = new Float64Array(n);
            pArr = new Float64Array(n);
            for (const [k, v] of rMap)rArr[k] = v;
            for (const [k, v] of pMap)pArr[k] = v;
            rMap = null;
            pMap = null;
        }
        const u = queue[head++];
        const ru = getR(u);
        setR(u, 0);
        if (pArr) pArr[u] += (1 - d) * ru;
        else pMap.set(u, (pMap.get(u) ?? 0) + (1 - d) * ru);
        pushes++;
        const s = rowPtr[u];
        const e = rowPtr[u + 1];
        const spread = d * ru;
        if (s === e) {
            for (const [sd, w] of seedDist)addR(sd, spread * w);
        } else if (rArr) {
            const f = spread / outW[u];
            for(let k = s; k < e; k++){
                const v = colIdx[k];
                const old = rArr[v];
                const nv = old + f * values[k];
                rArr[v] = nv;
                const th = eps * Math.max(1, rowPtr[v + 1] - rowPtr[v]);
                if (old < th && nv >= th) queue.push(v);
            }
        } else {
            const f = spread / outW[u];
            for(let k = s; k < e; k++)addR(colIdx[k], f * values[k]);
        }
        if (head > 4096 && head * 2 > queue.length) {
            queue.splice(0, head);
            head = 0;
        }
    }
    let residualMass = 0;
    let scores;
    if (rArr) {
        for(let i = 0; i < n; i++)residualMass += rArr[i];
        scores = new Map();
        for(let i = 0; i < n; i++)if (pArr[i] !== 0) scores.set(i, pArr[i]);
    } else {
        for (const v of rMap.values())residualMass += v;
        scores = pMap;
    }
    return {
        scores,
        residualMass,
        pushes,
        converged: head >= queue.length
    };
}
export function backwardPush(graph, target, options = {}) {
    const limits = resolveLimits(options.limits);
    const g = toGraph(graph);
    const { d, eps, cap } = pushParams(options, limits);
    const t = g.indexOf(target);
    if (t < 0) throw new SublinearError(`unknown target node ${String(target)}`, 'UNKNOWN_NODE');
    const T = inAdjacency(g);
    const outW = g.outWeight;
    const p = new Map();
    const r = new Map([
        [
            t,
            1
        ]
    ]);
    const queue = 1 >= eps ? [
        t
    ] : [];
    let pushes = 0;
    let head = 0;
    while(head < queue.length && pushes < cap){
        const v = queue[head++];
        const rv = r.get(v) ?? 0;
        r.set(v, 0);
        p.set(v, (p.get(v) ?? 0) + (1 - d) * rv);
        pushes++;
        for(let k = T.rowPtr[v], e = T.rowPtr[v + 1]; k < e; k++){
            const u = T.colIdx[k];
            const old = r.get(u) ?? 0;
            const nu = old + d * rv * T.values[k] / outW[u];
            r.set(u, nu);
            if (old < eps && nu >= eps) queue.push(u);
        }
        if (head > 4096 && head * 2 > queue.length) {
            queue.splice(0, head);
            head = 0;
        }
    }
    let residualMass = 0;
    for (const v of r.values())residualMass += v;
    return {
        scores: p,
        residualMass,
        pushes,
        converged: head >= queue.length
    };
}
