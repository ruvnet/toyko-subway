[![Tokyo Subway Explorer. An animated Ginza Line train passes Tokyo Tower at sunset.](docs/art/tokyo.svg)](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/)

# Tokyo Subway Explorer

Plan a Tokyo trip in English or Japanese, compare train changes, and save the map before going underground. Station search and route planning run in the browser. The shipped app works without an account, API key or build step.

**[Open the map](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/)** · [Regional rail and buses](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/#transit) · [Shibuya 3D](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/shibuya/view) · [Architecture decisions](docs/adr/README.md)

## Try one trip three ways

**Shibuya to Asakusa** is a good test of what you value on a trip. The balanced route saves four modeled minutes. The direct Ginza Line lets you stay on one train.

[![Three animated time bars. Balanced takes 32 minutes with one transfer. Fewest stops takes 34 minutes with two transfers. The direct Ginza Line takes 36 minutes.](docs/art/routes.svg)](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/#route=G01,G19,balanced)

| Open this route | What changes |
| --- | --- |
| [Balanced](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/#route=G01,G19,balanced) | Take the Hanzomon Line to Suitengumae, walk to Ningyocho and board the Asakusa Line. |
| [Fewest stops](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/#route=G01,G19,stops) | Change at Jimbocho to the Shinjuku Line, then walk from Bakuro Yokoyama to Higashi Nihombashi. |
| [Fewest transfers](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/#route=G01,G19,transfers) | Ride the Ginza Line from G01 to G19. |

The [subway planner](dist/routing.mjs) assigns two minutes per stop, four per station change and six per walking link. Waiting time and real walking speeds vary. The [regional planner](docs/adr/003-regional.md) has separate service data and selected timetables. Confirm signs, fares, departure times and accessibility with the operator.

## Explore Shibuya

[![Animated 86 metre walking preview from the Hachikō Exit across the scramble crossing to QFRONT.](docs/art/shibuya.svg)](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/shibuya/view)

Open [Shibuya station](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/#station=G01) and choose **Explore Shibuya Crossing**. Drag to orbit, pinch to zoom, or select **Preview walk**. **Fly over** runs a 24 second orbit and reports frame timing in Scene settings.

On WebGPU, **Compare** puts the scaled input and reconstructed image side by side. Three.js supplies depth and motion vectors. Two WGSL passes reuse recent samples, reject stale detail and sharpen the final frame. This is a local temporal filter with no NVIDIA runtime. WebGL 2 and Canvas provide simpler views.

The route is illustrative. Daylight uses textured buildings from Project PLATEAU. Blue hour uses artistic signs. See [scene sources and limitations](tools/shibuya/README.md) and [render measurements](docs/technical-notes.md#temporal-reconstruction).

## Run locally

```sh
git clone https://github.com/ruvnet/toyko-subway.git
cd toyko-subway
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the local app](http://127.0.0.1:8080/) or [the local crossing](http://127.0.0.1:8080/shibuya/view.html). Serve `dist/` as the web root. Use localhost or HTTPS for browser features that require a secure context.

**For an offline trip**, open Saved and choose **Save offline map** while online. Wait for completion, switch to airplane mode and reopen the app. Saving an itinerary alone does not install the map. Browser storage can be evicted. Refresh the offline pack after an update.

## What runs on the device

| Area | Implementation |
| --- | --- |
| [Subway map](dist/network.json) | 13 lines, 216 named stations, 291 station codes, 279 rail links and 15 walking links. RVLite checks graph links. Dijkstra selects the route. |
| [Station search](dist/search.js) | Exact English names, Japanese names and station codes take priority. RuVector WASM and ruv FANN help rank misspellings. Try `shibya` or `渋谷`. |
| [Regional network](dist/transit.json) | 6,964 nodes across 393 line entries, including separate platforms, bus stops and branches. The data snapshot covers selected services. |
| [Ride assistance](docs/adr/004-privacy.md) | Optional motion, location and station sign recognition run locally. Inferred progress needs rider verification. |
| [Tokyo Lab](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/#lab) | Build a day trip from curated stops, preferences and a time budget. |
| [iPhone companion](ios/README.md) | Swift source for an iOS prototype, Live Activity and watch display. Requires a signed build and device testing. |

Optional weather and Toei updates contact external services. Opening directions shares selected places with the map provider. A shared trip URL exposes the selected journey. Keep private routes private.

## Verify and develop

Run the core checks with **Node.js 24**. The root suite uses the bundled assets and needs no dependency installation.

```sh
npm test
```

The [suite](tests/verify.mjs) covers all 46,656 ordered station pairs under three routing objectives, bilingual and fuzzy search, regional connections, sensor fixtures, offline replay and camera clearance. See [verification and release scope](docs/verification.md) for results, limitations and additional tests.

To change the crossing, edit [tools/shibuya](tools/shibuya/), rebuild the scene and refresh the offline manifest. Remove obsolete generated chunks after checking which ones the new bundle imports.

```sh
npm ci --prefix tools/shibuya
npm run build:shibuya
npm run pack:offline
npm test
```

## Architecture decisions

[001 · Routing](docs/adr/001-routing.md) · [002 · Search](docs/adr/002-search.md) · [003 · Regional service](docs/adr/003-regional.md) · [004 · Privacy](docs/adr/004-privacy.md) · [005 · Offline storage](docs/adr/005-offline.md) · [006 · WebGPU](docs/adr/006-shibuya.md)

## Sources and rights

The [technical notes](docs/technical-notes.md) describe the source data, processing steps, model fixtures and renderer. The Shibuya extract credits [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Railway geometry and selected Shibuya buildings are adapted from MLIT Japan under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

See the [scene attribution](tools/shibuya/README.md), [OCR notice](dist/ocr/NOTICE.txt) and [vendored components](dist/vendor/). The source snapshot has no single project license. Component and data licenses remain in effect.
