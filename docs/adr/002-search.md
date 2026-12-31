# ADR 002 · Keep learned ranking separate from route costs

**Status** Accepted in the v21 implementation

## Context

A station code such as G01 is an identifier. A misspelled place name is a search hint. Treating both as vector queries puts an unnecessary model dependency on exact station selection.

## Decision

The [station index](../../dist/search.js) normalizes text and checks English names, Japanese names and station codes first. Exact matches return directly. For fuzzy input, RuVector WASM retrieves up to 32 candidates using cosine distance over 512 dimensional character vectors. Lexical rules also admit direct text matches. The [ruv FANN ranker](../../dist/vendor/fann/ranker.js) contributes a spelling score.

The [guide search](../../dist/discover.js) combines place and topic matches with estimated minutes from the [planner](../../dist/routing.mjs). A travel budget applies to the station journey. The ranker cannot create rail edges, shorten trips or waive the time limit.

## Consequences

The browser can answer queries without submitting them to a search service. WASM initialization costs memory and startup time. The code can use lexical scoring when vector or neural initialization fails. Results for ambiguous spellings can differ between engines. Exact match tests alone would miss that difference.

## Verification

```sh
node tests/search.mjs
node tests/discovery.mjs
```

The [search suite](../../tests/search.mjs) covers exact lookups and synthetic transpositions. The [guide suite](../../tests/discovery.mjs) tests travel budgets and fallback behavior. Synthetic typos do not establish accuracy on real passenger queries.
