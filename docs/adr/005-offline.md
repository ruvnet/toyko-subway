# ADR 005 · Install an offline pack only after validation

**Status** Accepted in the v21 implementation

## Context

A rider can lose connectivity midway through saving the map. Caching each file independently on first use could leave missing modules or a new route graph paired with older service data.

## Decision

The [pack builder](../../tests/pack.mjs) assembles the RVF snapshots and writes a [versioned manifest](../../dist/pack.json) with the total byte count and a SHA256 digest for each path. The [RVF reader](../../dist/rvf.js) validates the segment, checksums and expected record names.

The [service worker](../../dist/sw.js) processes save requests in sequence, fetching up to four assets at a time. It rechecks reusable entries from the previous cache. It updates the installed pack pointer after all entries pass, then removes the earlier version. A failed new version leaves the old pointer in place.

The host can inject HTML into the main page. The worker checks its expected title and entry points. It reconstructs the Shibuya shell through its module script before verifying that file’s digest.

## Consequences

Saving a trip and installing offline assets are separate actions. The worker tries the network first and serves included paths when the fetch fails. A server error response can therefore still reach the browser. During an update the device needs room for both versions. Browser storage eviction can remove offline access. The manifest detects content mismatches and relies on a trusted origin.

## Verification

```sh
node tests/cache.mjs
```

The [cache simulation](../../tests/cache.mjs) covers a failed checksum, reuse and repair of entries, offline replay including the Shibuya route, and removal. It excludes the native companion archive. On a phone, save the offline map, switch to airplane mode and reopen the subway and crossing pages.
