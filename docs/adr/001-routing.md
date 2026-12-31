# ADR 001 · Remember the arriving train in subway routing

**Status** Accepted in the v21 implementation

## Context

Two passengers can reach the same station with different onward costs. A rider already on a through service may stay aboard. A rider approaching from another branch may need to change trains. A single best score per station loses that distinction.

## Decision

Use the [schematic network](../../dist/network.json) as the source of links, codes and geometry. The [subway worker](../../dist/worker.js) reads links back from RVLite through SPARQL and checks their count, endpoints and line or walk predicates. If initialization or validation fails, it uses the original local network.

The [planner](../../dist/routing.mjs) runs Dijkstra’s algorithm over incoming rides and separate walking states. It remembers whether a rider has boarded before. This prevents an initial walk from counting as a transfer. The objective orders are explicit.

| Mode | First | Second | Third |
| :--- | :--- | :--- | :--- |
| Balanced | Minutes | Transfers | Stops |
| Fewest stops | Stops | Minutes | Transfers |
| Fewest transfers | Transfers | Minutes | Stops |

## Consequences

The larger state graph handles branch changes and repeated searches. A cache holds up to twelve trees keyed by origin and objective. The planner assigns two minutes per rail stop, four per same station change and six per walking link. Waiting time, temporary closures and actual walking speed can change the best real journey.

## Verification

```sh
node tests/routing.test.mjs dist dist/vendor
```

The [independent reference](../../tests/routing.test.mjs) checks all 46,656 ordered station pairs under each objective, including identical endpoints. Its scope is the 216 station schematic.
