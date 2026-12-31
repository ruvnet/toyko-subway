# ADR 004 · Keep sensor evidence local and give riders control

**Status** Accepted in the v21 implementation

## Context

Movement followed by stillness could indicate a station, a signal stop or a phone placed on a seat. Position estimates can also overlap at nearby platforms. A route can visit the same station more than once.

## Decision

Use foreground observations and process them locally. The [subway tracker](../../dist/fusion.js) distinguishes check ins, location evidence and motion estimates. It pauses for confirmation after three inferred stops, at transfers or at the destination. Its confidence score is a heuristic.

The [regional ride controller](../../dist/railRide.js) uses a different rule. Two distinct fixes near the next stop can advance the trip automatically. The readings must satisfy freshness, accuracy, separation and timing checks. A jump to a later stop requires confirmation. Boarding after a transfer also requires rider action. Motion alone can prompt the rider to check signs.

Persist regional itinerary sections and the current path offset in [ride state](../../dist/railState.js). Exclude raw GPS and motion samples. A shared route carries endpoints, enabled layers and train preferences. It recalculates the trip when opened.

## Consequences

Manual correction remains available when sensors fail. Saved trips and shared links still reveal travel intent. The browser needs connectivity for external links and optional service reports. Motion prompts need field validation on a real device before anyone treats them as dependable alerts.

## Verification

```sh
node tests/position.test.mjs
node tests/fusion.mjs
node tests/ride16.mjs
```

[Ride fixtures](../../tests/ride16.mjs) check duplicate readings, transfer holds, suggested corrections, restoration and route serialization. These tests simulate inputs. They do not exercise every browser worker message or validate underground accuracy.
