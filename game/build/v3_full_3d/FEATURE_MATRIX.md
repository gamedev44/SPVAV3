# V3 feature matrix (vs Core `Speed_Verse_Advance.html`)

| Area | Core SP | V3 status |
|------|---------|-----------|
| Playground controls / physics / input | cockpit_subaru_v18.html | [x] same file (`?v3=1` or prototype.html iframe) |
| Top-down cam + scroll zoom | V2 layer in V18 | [x] unchanged bindings |
| Optional mouse aim | V18 calibrator | [x] off by default |
| Proc car (stack bake) + pixel pass | drawStackLive | [x] `SPVV3ProcCar` + `SPVV3PixelPass` |
| Voxel space landscape | — | [x] bake from Core chunks or import PNG pair |
| Painted landscape workflow | — | [x] `LANDSCAPE_WORKFLOW.md` + Import landscape |
| Road spline authoring | — | [~] `SPVV3RoadSpline` API + V18 arena preset stub |
| Title / Advance SP branding | yes | [ ] |
| 21 stages / full rally sim | yes | [ ] |
| Radio + welcome / ghosts | yes | [ ] |

**Test URL:** `http://127.0.0.1:8766/build/v3_full_3d/prototype.html`

**Rendering choice:** Core proc stacks baked to a ground-locked plane each frame, full scene through low-res nearest-neighbor pass (faster than multi-angle impostors, one art source for FP/TP/TD).

**Road splines (scaffold):** `modules/v3_road_spline.js` — `createGraph()`, `connect()`, `snapPoint()`, `extendFrom()`, `placeObstacle(segId, t, type)`, `loadV18ArenaPreset()` for loop/ramp metadata. Not yet driving Three.js mesh rebuild; arena meshes remain from V18 until editor lands.