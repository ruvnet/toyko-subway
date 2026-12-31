// @ruvnet/sublinear-core 1.0.1 | MIT | see LICENSE.txt
export class SublinearError extends Error {
    code;
    constructor(message, code){
        super(message);
        this.name = 'SublinearError';
        this.code = code;
    }
}
export const DEFAULT_LIMITS = Object.freeze({
    maxDimension: 100_000_000,
    maxNonZeros: 1_000_000_000,
    maxDenseElements: 25_000_000,
    maxIterations: 1_000_000,
    maxPushes: 100_000_000,
    maxWalks: 10_000_000
});
export function resolveLimits(partial) {
    if (!partial) return DEFAULT_LIMITS;
    const out = {
        ...DEFAULT_LIMITS
    };
    for (const key of Object.keys(DEFAULT_LIMITS)){
        const v = partial[key];
        if (v !== undefined) {
            if (!Number.isFinite(v) || v <= 0) {
                throw new SublinearError(`limits.${key} must be a positive number`, 'INVALID_INPUT');
            }
            out[key] = v;
        }
    }
    return out;
}
export function assertDimension(name, v, limits) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
        throw new SublinearError(`${name} must be a non-negative integer`, 'INVALID_DIMENSIONS');
    }
    if (v > limits.maxDimension) {
        throw new SublinearError(`${name} (${v}) exceeds limit ${limits.maxDimension}`, 'LIMIT_EXCEEDED');
    }
    return v;
}
export function assertIterations(name, v, limits) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
        throw new SublinearError(`${name} must be a non-negative integer`, 'INVALID_INPUT');
    }
    if (v > limits.maxIterations) {
        throw new SublinearError(`${name} (${v}) exceeds limit ${limits.maxIterations}`, 'LIMIT_EXCEEDED');
    }
    return v;
}
export function assertPositive(name, v) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
        throw new SublinearError(`${name} must be a positive finite number`, 'INVALID_INPUT');
    }
    return v;
}
export function assertProbability(name, v) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v >= 1) {
        throw new SublinearError(`${name} must be in [0, 1)`, 'INVALID_INPUT');
    }
    return v;
}
export function toFloat64(name, v, expectedLength) {
    if (!(Array.isArray(v) || ArrayBuffer.isView(v))) {
        throw new SublinearError(`${name} must be an array or typed array`, 'INVALID_INPUT');
    }
    const arr = v;
    if (arr.length !== expectedLength) {
        throw new SublinearError(`${name} length ${arr.length} does not match ${expectedLength}`, 'INVALID_DIMENSIONS');
    }
    const out = new Float64Array(expectedLength);
    for(let i = 0; i < expectedLength; i++){
        const x = arr[i];
        if (typeof x !== 'number' || !Number.isFinite(x)) {
            throw new SublinearError(`${name}[${i}] is not a finite number`, 'INVALID_INPUT');
        }
        out[i] = x;
    }
    return out;
}
