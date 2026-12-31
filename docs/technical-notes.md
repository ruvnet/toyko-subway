# Technical notes

[Project overview](../README.md) · [Architecture decisions](adr/README.md) · [Verification](verification.md)

Commands below use the repository root unless a different working directory is given. These notes cover the v21 snapshot. Train times and data coverage can change.

## Subway schematic

This client side explorer uses a schematic prepared from the [Tokyo Metro](https://www.tokyometro.jp/lang_en/station/index.html) and [Toei](https://www.kotsu.metro.tokyo.jp/eng/subway_stations/) station lists. The initial schematic station is Tawaramachi G18. The explorer covers 216 named stops and 291 line codes. Weekend services, train departures, delays, JR, other railway operators, accessibility, paid area rules and fare calculation are outside this schematic. Regional coverage is described below.

## Architecture decision

Keep each physical edge, rendered geometry and station code together in dist/network.json. RVLite builds a graph of 279 rail links and 15 walking links. A SPARQL query reconstructs the network and checks its contents against the original. Dijkstra over incoming ride states can distinguish branches, transfers and footpaths. Three objectives minimize estimated minutes, transfers or stops. Estimate two minutes per stop, four minutes per same station transfer and six per walking link. Actual walks and headways vary. A path across two walking links counts as two walks.

One module worker runs the graph and search. RuVector WASM uses exact cosine distance over 512 dimensional character ngram vectors. A compact ruv-FANN network reranks a shortlist using edit similarity, prefix match, word coverage and cosine similarity. The vector model aids name retrieval only. Exact codes and Japanese or English names have priority. The neural network has no control over routing. The application can use plain text matching and local graph data if WebAssembly fails. The info panel reports the active engines.

Two canvas layers separate map redraws from the animated route trace. The schematic stores preferences and bookmarks locally. Separate ride features can store trip progress. Link fragments hold the selection or route. There is no remote query API. All runtime dependencies are served locally.

## Reproduce

Use Node 24. Serve dist as static files with JavaScript and WebAssembly MIME types. Run the checks from the project root.

    node tests/routing.test.mjs dist dist/vendor
    node tests/search.mjs

The routing check compares all ordered pairs in three modes with an independent all pairs reference on this graph. The search check uses exact English and Japanese names, station codes and synthetic adjacent transpositions on 44 held out names. Synthetic queries do not measure real rider search quality.

The station ranker uses 3,096 synthetic training pairs from 172 names. Run the following in a disposable checkout to regenerate the model.

    cd tests
    node train.mjs

## Build and attribution

Vendored browser packages include @ruvector/wasm 0.2.1, rvlite 0.2.8, ruv-fann 0.3.0 and ruv-fann-wasm 0.1.2. The neural module loads its local WASM adapter with scalar and SIMD paths. The Inter typeface uses the SIL Open Font License. See the [Inter license](../dist/vendor/Inter-OFL.txt), [RuVector](../dist/vendor/LICENSE-RuVector.txt), [RuView](../dist/vendor/LICENSE-RuView.txt), [ruv FANN](../dist/vendor/fann/LICENSE.txt), [sublinear](../dist/vendor/sublinear/LICENSE.txt), [Three.js](../dist/shibuya/LICENSE.three.txt), [RVF](../dist/shibuya/LICENSE.ruvector.txt) and [OCR notices](../dist/ocr/NOTICE.txt). Revert to the previous deployment to undo an update. No server database migration is needed.

## City layers and ride mode

Landmark positions and blocks are original illustrations on a schematic. The ten visitor links are the sources for station pairings. Subway estimates stop at the station. Trains on the map are illustrative. Route playback samples the same paths shown on the canvas and spans the modeled travel, transfer and walking minutes. Ride mode removes the playback train. The blue dot marks the last station the rider confirmed, not a live phone position.

Locate requests foreground geolocation only on demand, for up to one minute. A local tangent plane and shortest point to segment distance rank the nearby station tracks. A 20 second freshness cutoff, an accuracy limit of 600 m and an ambiguity indicator prevent treating weak readings as confirmed. All selections require the rider to check them. Phone accuracy and signal availability vary. Location fixes, motion events and images are not sent to a backend. Confirming a stop selects that station in the shareable map fragment. Clearing a location clears the marker and ride state. No sensor data is written to persistent storage by the app.

The scanner is loaded only when requested. The optional preload keeps the WASM worker ready in the open tab and also loads station geometry. A tab eviction or fresh navigation can require a connection. The camera captures a central crop. The file option works best with an image cropped to one sign. OCR output is checked against station codes. Camera, motion and location access depend on browser support and device permissions. Track uses movement followed by stillness to estimate route progress. It cannot independently determine station identity. The motion thresholds are heuristic and uncalibrated on real trains.

Station geometry is adapted from Japan MLIT, National Land Numerical Information Railway Data N02, 31 December 2025.
https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html
Licensed under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
The extraction filters, groups and rounds station geometries. See tests/coords_mlit.py and copy the generated coords_segments.json to dist/stations.geo.json. These are mapped station tracks, not platform entrances, vertical positions or walking routes.

    node tests/journey.test.mjs
    node tests/position.test.mjs

To regenerate synthetic OCR images with Pillow and DejaVu Sans Bold, run these inside tests/ocr in a disposable copy.

    python3 synthetic.py
    node fixtures.cjs
    node fixtures.cjs scalar

The test HTML files in tests/browser are local development fixtures. They run from a static checkout root with dist available alongside tests. They contain no physical sensor readings. The station detection fixture injects mock values and does not request device permission. The OCR test reads the three included fixture images. Neither test page is deployed.

## Foreground sensor fusion

Plan the route while connected. The dedicated module worker prepares station geometry and the two WASM engines on route selection. Check in and tap Track to start motion and location. Hiding the page stops sensor access and requires another check in. Exiting the route terminates the worker. The app has no server sensor feed, WiFi scans or background tracking.

The phone samples acceleration at roughly 10 Hz. The worker applies a JavaScript port of the RuView Hampel filter (https://github.com/ruvnet/RuView/blob/main/v2/crates/wifi-densepose-signal/src/hampel.rs, MIT). The rolling median and MAD reject isolated impulses. A ruv-fann network trained on 6144 synthetic windows and RuVector WASM cosine neighbors classify pauses by elapsed time, moving time, quiet time and excess noise. Motion estimates need sustained evidence, advance only one station at once and stop after three inferred hops. A repeated fresh location fix near the station can correct the estimate. Transfers, the destination and gaps require confirmation.

Amber is inferred progress. Blue shows the last rider check in. The 100 point score is a heuristic evidence scale. Confirmation starts at 100, location proximity starts at 86, motion alone at 60, with reductions for drift and stale samples. The displayed score is not a calibrated probability. In app chimes and visual notices are best effort. Keep the foreground tab visible. Check the signs and train announcements.

Run node tests/learn.mjs to reproduce the synthetic classifier and node tests/fusion.mjs for engine tests. The browser replay under tests/browser/test-track.html uses simulated movement and injected locations. No physical field calibration has been performed.

## Local guide search

In Explore or City guide, try “sushi within 25 min”, “寿司25分以内” or “cofee”. The time limit applies to the fastest estimated station journey from the selected origin. It excludes waiting, street walking and any onward train outside the network. The 35 guide entries are curated. No search history or coordinates are sent to a model.

The worker uses direct normalized lookups for exact names and codes. RVLite joins guide stops and categories using SPARQL. RuVector ranks character ngrams of Latin place names and aliases using cosine distance. The existing ruv-FANN station ranker provides a secondary spelling score for candidate names. Japanese names, bilingual topic aliases and full text use deterministic matching. This is a bounded query grammar. No generative model or live business feed is required. If WASM is unavailable, lexical guide search and time filtering still work. Exact route costs always come from the planner.

Run `node tests/discovery.mjs` for graph, budget and fallback checks. Run `node tests/bench-guide.mjs` for warm in-process timings. Timings exclude worker messaging, network, rendering and initial compilation. The exact lookup optimization bypasses ranking so the separate typo suite in `node tests/search.mjs` is essential.

## Tokyo Lab

Launch with #lab or the Tokyo Lab button. Day trip enumerates sequences of one to three distinct curated visits, excluding Toyosu Market because the connecting railway is outside the network. Each visit adds a fixed ten minute access allowance, which can be too short. Numbers are estimates. A transfer is a train change within a leg, not boarding a new train after visiting a place. The planner uses one selected route per pair, so it may miss viable slower trips with fewer changes. A small English and Japanese grammar accepts duration, category, transfer count and final station. It is not a language model.

The ranking step runs @ruvnet/sublinear-core forwardPush with weighted station, place and category links seeded by origin, finish, saved places and preferred category. Residual mass refers only to graph ranking. The hard route checks are independent. Restricted routes remove indicated rail edges and optional interstation walks. An inaccessible platform or elevator outage is not modeled. Operator status links are external. Optional Toei updates are available in the regional view.

Atlas derives station coordinates from the bundled MLIT geometry, draws straight connections and extrudes line counts as columns. Stations, not streets or train locations, drive the heat display. It uses a WebGL2 kernel layer if available with a Canvas fallback. This is custom rendering. Motion features combine the RuView Hampel port, rotation screening, a small RuVector reference index and ruv-FANN. Replay evaluates only synthetic conditions. Neither confidence nor display radius measures a physical error bound. Never rely on this demo as the sole arrival indicator.

Run node tests/v8.mjs, node tests/pack.mjs and node tests/cache.mjs in that order after changes. The pack script regenerates the standalone RVF v1 META segment (file metadata bytes backed by JSON, CRC32C plus SHA256) and offline asset digests. See https://github.com/ruvnet/RuVector/tree/main/crates/rvf/rvf-types/src for segment.rs and metadata.rs. Round trip verified with the included decoder only. The opt in cache checks SHA256 for assets and verifies expected entry points in the host rendered HTML, which can include preview metadata. Offline replay tests use in memory caches. Online fetch is preferred and a saved copy is used on network failure. Resave after updates.

The iOS source is under ios/. Rebuild the downloadable archive using zip -qr dist/companion.zip ios. It requires signing, native compilation and device validation. No API key, location trace, WiFi scan or personal bookmark data ships in the snapshot or companion. No RuField runtime, ruvLLM or MetaHarness evaluation agent is bundled. Real positioning evaluation still requires consented, labeled rides and held out devices.

## West Japan coverage

Rebuild the Tokyo base with tools/metro_area.py before running
`python tools/west.py mlit25.zip stations.csv`. The coordinates and section
topology use MLIT N02, December 2025. The label input is
https://github.com/eng213035/gachi-open-datasets/blob/main/station-master/stations.csv
and the importer takes only Wikidata name rows. English overrides cover unmatched stations.
The railway graph combines same station segments and removes bypass arcs.
Line changes in this graph do not necessarily correspond to physical train changes.
This release omits the suspended Mine Line. Hokuriku includes the eastern approach.
IR Ishikawa and Ainokaze Toyama are limited transfer corridors. West Japan buses,
timetables and live operations are outside this static graph.
Run node tests/west.mjs, node tests/connections.mjs and rebuild the offline manifest
with node tests/pack.mjs. Validate the result with node tests/cache.mjs.

## Regional service data

The separate Japan view opens via #transit, #west, ?ride=g18usj#transit or ?ride=kix#west. The original schematic still has 216 stations. The expanded graph has 6,964 nodes (including separate platforms and bus stops) and 393 line entries including branches. Generate in order with the existing Tokyo and West importers, tools/expand.py with the MLIT zip and station CSV, tools/feed.py with the public snapshots, tools/native.py, then node tests/pack.mjs. Check with node tests/regional.mjs, node tests/cache.mjs and node tests/routing.test.mjs dist. Rebuild the native source zip from ios after changing the native targets.

The regional worker isolates trip searches and schedule lookup from canvas interaction. RVLite indexes station memberships. RuVector and the FANN ranking model only assist fuzzy matching. The motion model can prompt for verification with low confidence. It cannot verify underground position. The web rider stores progress and station IDs locally, never location fixes. User action is required for motion and speech, camera scans and live data. Arrival detection requires distinct accurate fixes and rejects ambiguous route stops. Keep the browser visible. Local OCR is for Latin letters and codes. Watch display requires the separately signed iOS project. No WiFi scans are collected.

Selected sources and scope as of 14 December 2026

* ODPT Toei open data at https://api-public.odpt.org/api/v4/ including odpt:Station, StationTimetable, RailwayFare, BusroutePattern, Bus, Train, TrainInformation and files/Toei/data/ToeiBus-GTFS.zip. The 63,329 GTFS records include multiple calendars. Timetable mode filters unsupported Toei buses and prioritizes direct HARUKA when available. Travel costs for unscheduled segments are estimates. Tokyo boards show available departures in JST. Verify all connections and ticket prices with operators.
* https://www.westjr.co.jp/travel-information/en/train-usage-guide/howto/pdf/haruka_timetable.pdf for principal stops from March 2026. https://www.jrkyushu.co.jp/english/train/relay_kamome.html for the selected relay link. https://global.jr-central.co.jp/en/company/ir/annualreport/_pdf/annualreport2023.pdf for Nozomi calling stations. Japanese national holidays from https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv.
* Regional buses show selected corridor endpoints or intermediate landmarks. Most services have no calendar, price or live observation in this release. Connecting segments and walking distances are schematic. Verify boarding points, entrances and service changes. No platform accessibility guarantee. Search and maps run locally. Optional external links open operator or directions pages.

## Regional ride progress

The ride panel tracks legs by position in the itinerary, including walks. The phone can suggest a later stop after two fresh, unambiguous GPS fixes. That suggestion always needs confirmation. Transfers pause progress until the rider confirms boarding or walking. At a missed stop, pause the ride, check the station sign, then choose the correct stop or reroute from a nearby station. A new route replaces the ride only when explicitly started. Returning from a transfer, opening the ride and selecting Show leg are explicit map focus actions. Ordinary GPS updates leave the map scale alone.

Saved trips and shared URLs encode endpoints, enabled layers and the train preference. They calculate a new itinerary when opened. They contain no GPS samples, sensor readings, departure time or ride progress. Saving a trip on this browser does not download the offline map. Use Saved, then Save offline map while connected. Offline live status and external links still require connectivity. Check with node tests/ride16.mjs and node tests/cache.mjs.

## Shibuya scene

Open the G01 station page or Tokyo regional browser and choose Explore Shibuya Crossing. The independent document at `shibuya/view.html` keeps the Three.js bundle off the normal trip planning path. It renders [OpenStreetMap geometry](../tools/shibuya/README.md) with stylized lighting, synthetic signs, walkers and taxis. The 86 m path is a visual preview only. A single optional device location fix stays in memory. No GPS data goes into the URL, offline pack or analytics.

Three.js r182 selects WebGPU, then WebGL 2. Canvas projection supports exploration without GPU access. It omits street animation and rain. Add `?renderer=webgl` or `?renderer=2d` for testing. RuVector RVF WASM 0.1.13 ranks ten landmarks by local distance and falls back to equivalent JS. The index is for exploration only. The camera uses metres east and south of 35.6595, 139.7005. The software projector and 3D renderer share geometry and camera timing.

From tools/shibuya run `npm ci`, `npm test`, `node visibility.mjs` and `npm run build`. The pinned WASM binary is checked by SHA256. Use `node render-test.mjs` on a machine with a Vulkan adapter and Dawn support. CAPTURE=1 saves the three frames for local inspection. The test uses the actual WebGPU pipelines and supplies an offscreen canvas and texture upload bridge. It does not emulate iOS. Rebuild the offline manifest with `node tests/pack.mjs` from the project root and run `node tests/cache.mjs`. For browser QA copy tests/browser/qa-shibuya.html to dist temporarily, then remove it before packing.

On iPhone open the scene from G01, run a complete 24 second flight and check Scene settings for the backend, average FPS and p95 interval. Aim for 30 fps with Adaptive. Check pinch, two finger pan, background restore and portrait to landscape rotation. Use Battery saver for a 24 fps ceiling. Run Preview walk through to QFRONT, then return to G01. Verify the saved offline pack in airplane mode.

## Temporal reconstruction

WebGPU runs a local temporal upscaler by default. It uses a jittered Three.js colour buffer, motion vectors and depth. Two WGSL passes reconstruct a full size frame and apply limited contrast sharpening and highlight glow. Depth disagreement, local colour bounds, fast motion and rain reduce history confidence. A cut, theme change or resize discards history. The first frame uses current samples alone. The Compare divider reveals the bilinearly scaled input on the left. The enhanced half comes from that same render. This is an analytic filter without an NVIDIA runtime or neural model. The comparison is available only when reconstruction is running.

Adaptive starts at 83% resolution on each axis and varies between 58% and 88%. Quality holds 83%, Performance 60% and Native AA 100%. The two histories cost at most about 22.4 MB combined at the 1.4 million output pixel cap. Input attachments, scene resources and the canvas use additional memory. Battery saver bypasses the reconstruction passes and caps the pixel ratio at 1. The camera guard raises the viewpoint over nearby roofs. Buildings can still hide more distant ground features.

The AI generated neon texture atlas is artistic. In Daylight the renderer replaces 15 simplified footprints with 12 textured buildings from [Project PLATEAU](../tools/shibuya/README.md). Texture resolution varies. The software fallback uses OpenStreetMap extrusions alone.

Run the following from tools/shibuya after building. The integration test uses the actual bundled JavaScript and WebGPU with a simulated DOM and virtual clock. It cannot measure phone frame rate.

```sh
node clearance-test.mjs
node canvas-test.mjs
HIGH=1 node render-test.mjs
node integration-test.mjs
MODE=ref node motion-test.mjs
MODE=native node motion-test.mjs
MODE=quality node motion-test.mjs
node metrics.mjs /tmp/ref /tmp/native /tmp/quality
```

The motion test repeats a fixed view, rotates and approaches the crossing, then cuts to a new position. The fixed camera coordinates intentionally match release 20. The release 20 baseline is historical. Its earlier renderer is outside this repository. The commands above reproduce the current modes and reference. Use a single adapter for all sequences.

Dawn software Vulkan results on the 224 × 392 trajectory are below. The reference is a box average of a 448 × 784 unfiltered scene with the same poses and times. Each figure is a mean absolute display luma difference on a 0 to 255 scale. Motion covers frames 8 through 16. Static variation compares successive frames 3 through 7 with their predecessors. Motion delta error compares successive changes with reference changes. The reference excludes artistic bloom and sharpening. These metrics describe this scene and camera path only.

| Mode | First | Still | Motion | Static variation | Motion delta error | Cut |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Release 20 Cinematic AA | 24.540 | 8.625 | 8.614 | 2.151 | 6.813 | 7.137 |
| Native AA | 6.852 | 5.636 | 7.024 | 1.995 | 6.390 | 5.402 |
| Quality | 7.841 | 6.744 | 8.072 | 2.040 | 6.905 | 6.481 |
