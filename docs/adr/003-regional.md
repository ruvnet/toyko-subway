# ADR 003 · Separate regional service from the subway schematic

**Status** Accepted in the v21 implementation

## Context

The Tokyo schematic groups named stops and uses fixed costs. Regional rail, separate platforms, bus patterns and operator calendars require a different representation. Merging them would change what a station count or a minute estimate means in the original planner.

## Decision

Use a separate [regional graph](../../dist/transit.json) and [connections planner](../../dist/connections.js). The v21 snapshot has 6,964 nodes and 393 line entries. Those counts include bus stops, branches and separate platforms. A node count cannot be read as a count of distinct station names.

The [regional worker](../../dist/railWorker.js) unpacks the [service snapshot](../../dist/service.rvf) and passes a [service table](../../dist/service.js) into planning when timetable mode is selected. It also serves departure boards. The [regional interface](../../dist/transit.js) passes suspended lines from optional service reports to the planner as exclusions.

## Consequences

The schematic retains its original routing contract. Regional plans can combine scheduled and estimated legs. The snapshot covers selected services and calendar dates. A missing report does not establish that a service is running. The interface can retry an untimed search locally after a worker failure. Timed requests cannot silently use that fallback.

Since the service data refers to line and stop indices, update the graph and feed together. Check representative journeys after reordering either dataset.

## Verification

```sh
node tests/connections.mjs
node tests/regional.mjs
```

[Adjacency checks](../../tests/connections.mjs) validate connections. [Regional fixtures](../../tests/regional.mjs) cover calendar filtering, report expiry, fares and selected journeys in both directions. The tests use fixed dates and cannot certify current departures.
