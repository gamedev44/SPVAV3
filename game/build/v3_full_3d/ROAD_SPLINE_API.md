# V3 road spline API (scaffold)

Future track authoring: polylines snap end-to-end; loops/ramps placed at normalized parameter `t` along a segment.

## Module

`modules/v3_road_spline.js` → `SPVV3RoadSpline.createGraph()`

| Method | Purpose |
|--------|---------|
| `addNode(pos, id?)` | World anchor |
| `connect(nodeA, nodeB, { width, kind })` | Snap segment A→B |
| `snapPoint(p, radius?)` | Find node near click for chaining |
| `extendFrom(nodeId, headingRad, length, opts)` | Add segment along heading |
| `placeObstacle(segId, t, type, params)` | `loop`, `ramp`, etc. at 0…1 |
| `samplePolyline(step)` | Dense points for physics / voxel roads |
| `loadV18ArenaPreset()` | Stub graph matching V18 loop/ramp centers |

## Status

V18 Three.js meshes (`buildLoop`, `buildRamp`, …) still drive collision. The graph is exposed as `window.SPVV3RoadGraph` in V3 mode for tooling; mesh generation from splines is not wired yet.