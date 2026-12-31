# ADR 006 · Load the Shibuya scene separately and reconstruct frames on WebGPU

**Status** Accepted in the v21 implementation

## Context

A rider checking one train change should not need to initialize Three.js. In the crossing scene, fine signs and zebra stripes can shimmer during camera movement. Rendering every sample at the display resolution increases work on mobile devices.

## Decision

Open the crossing as a [separate document](../../dist/shibuya/view.html). The [scene controller](../../tools/shibuya/main.js) loads the renderer on demand. A [local landmark index](../../tools/shibuya/index.js) ranks nearby points with RuVector WASM or equivalent JavaScript. It has no role in image reconstruction.

The [Three.js scene](../../tools/shibuya/scene.js) supplies jittered colour, depth and motion vectors. The [WGSL passes](../../tools/shibuya/reconstruction.js) reproject prior samples, constrain them to nearby colours and reduce their influence when depth or brightness changes. A camera cut resets history. Sharpening and glow apply to the displayed image only. Compare shows the scaled input and reconstructed result from one render.

## Consequences

Adaptive starts at 83% of each output dimension and can vary between 58% and 88%. At 83%, the scene shades roughly 69% as many input pixels as native resolution. Two full size history buffers and two additional passes still cost memory and GPU time. The pixel ratio does not predict frame rate.

This is an analytic temporal filter. It has no NVIDIA runtime or trained upscaling model. Battery saver bypasses reconstruction. WebGL 2 and [Canvas](../../tools/shibuya/map.js) provide reduced rendering paths. The camera guard protects the viewpoint near buildings. The illustrated walk cannot establish street access.

## Verification

```sh
node tools/shibuya/test.mjs
node tools/shibuya/visibility.mjs
node tools/shibuya/clearance-test.mjs
```

These checks exercise landmark lookup, flight sight lines and roof clearance. They do not render pixels. The [render test](../../tools/shibuya/render-test.mjs) and [integration harness](../../tools/shibuya/integration-test.mjs) require the scene dependencies and a Dawn compatible adapter. For physical device testing, run a flight, inspect the backend and frame intervals in Scene settings, and compare the moving crossing stripes before and after reconstruction.
