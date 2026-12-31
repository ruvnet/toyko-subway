# Release verification

[Overview](../README.md) · [Architecture](adr/README.md) · [Technical notes](technical-notes.md)

## Source boundary

This export is based on the December 18, 2026 release of [Tokyo Subway Explorer](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/), version 21. The upstream Sites source commit was `b93fb03d7224eb23cfbf1195aacf94bed2753952`. The GitHub history begins with this export.

The initial GitHub publication preserves the files in `dist/`, `data/` and `ios/` byte for byte. It excludes host configuration and private source history. The OpenStreetMap importer identifies this public repository in its user agent. The root package adds test and build shortcuts. Documentation and illustrations are outside the served application.

The shipped [offline manifest](../dist/pack.json) has version `8c147e9b0132404a`, with 107 resources and 16,634,683 bytes. These totals exclude the companion archive and other files outside the offline pack.

## Repeat the checks

From the repository root, run `npm test` with Node.js 24. The initial export passed all 19 scripts on Node.js 24.24.0. These are software checks.

| Test | Scope and observed result |
| --- | --- |
| [Routing](../tests/routing.test.mjs) | 139,968 matching results against the independent reference. The check includes every ordered pair for three objectives. |
| [Station retrieval](../tests/search.mjs) | 723 exact lookups. The target ranked first in 389 of 389 synthetic transpositions on this run. The sample does not estimate real passenger accuracy. |
| [Regional coverage](../tests/regional.mjs) | 6,964 nodes, 393 line entries, 755 bus patterns and 16 journey fixtures. |
| [Cache](../tests/cache.mjs) | 107 files replayed. Checksum failure, recovery, root navigation and removal passed in a simulated cache. |
| [Landmark index](../tools/shibuya/test.mjs) | 1,000 queries across the WASM and JavaScript paths, plus boundary cases. |
| [Camera clearance](../tools/shibuya/clearance-test.mjs) | 6,373 camera poses. The guard eliminated 168 sampled intersections. Occlusion of distant targets is still possible. |

## Station sign recognition

On a machine with Python, Pillow and DejaVu Sans Bold in the [fixture generator’s expected location](../tests/ocr/synthetic.py), run these commands from the repository root in a disposable checkout. They write synthetic test images.

```sh
cd tests/ocr
python3 synthetic.py
node fixtures.cjs
node fixtures.cjs scalar
```

Both runs recognized all 45 generated station signs. No camera photos or indoor travel traces are part of this result.

## Manual checks

1. Open [Shibuya to Asakusa](https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/#route=G01,G19,transfers). Check that the direct option shows 18 stops and no transfers. Select the balanced option and check for a walking leg.
2. Save the offline map while connected. Disconnect and revisit the schematic and Shibuya. Reconnect before testing external links or fresh service reports.
3. On a WebGPU device, open Shibuya, select Compare, drag the divider and run Fly over. Check the input and output sizes and the frame interval in Scene settings. On a device without WebGPU, check the fallback view and route controls.
4. For physical phone testing cover permission denial, foreground restoration, rotation, transfer holds and low signal. See [iOS test requirements](../ios/README.md).

The automated suite uses simulated motion and locations. During publication a separate repeated message test exposed a defect in the v21 [regional motion callback](../dist/railRide.js). Two identical low confidence messages between stops can trigger a reference error on the second message. Use manual stop confirmation if the prompt stalls. The signed iOS companion, underground accuracy and phone frame rates require device testing.
