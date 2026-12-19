# V3 landscape workflow (voxel space maps)

Paint terrains in any image editor, then import into the V3 playground (same control layer as `cockpit_subaru_v18.html`).

## Files (pair, same pixel size)

| File | Role |
|------|------|
| `color_landscape.png` | RGB top-down ground color (paths, grass, water, shadows baked in) |
| `height_landscape.png` | Grayscale elevation: **black = low** (valleys/rivers), **white = peaks** |

Recommended size: **1024×1024** or **512×512** (power-of-two). Width and height must match between the two PNGs.

Optional `landscape.json`:

```json
{
  "format": "spv_v3_landscape_v1",
  "width": 1024,
  "height": 1024,
  "worldOriginX": -512,
  "worldOriginZ": -512,
  "metersPerPixel": 1,
  "maxElevation": 48,
  "files": {
    "color": "color_landscape.png",
    "height": "height_landscape.png"
  }
}
```

- `worldOriginX` / `worldOriginZ`: world meters at the **top-left** pixel of the maps.
- `maxElevation`: world meters for height map white (255).

## In-game import

1. Open `http://127.0.0.1:8766/build/v3_full_3d/prototype.html` (loads V18 with `?v3=1`).
2. HUD → **Import landscape** → select both PNGs (names containing `color` / `height` auto-detected).
3. Voxel renderer reloads; drive with unchanged V18 controls (WASD, V views, scroll zoom in top-down).

## Export from Core tiles (reference)

Without painting, the engine can bake a pair from `Speed_Verse_Advance.html` `renderChunk` data (stage `fi1`) via `SPVV3MapBake.bakeFromWorld` — use as a template to repaint in Photoshop/Krita.

## Ceiling / water (optional second layer)

Imported maps infer a simple **water ceiling** pass from blue water pixels in the color map for voxel water-surface columns. Full cave ceilings can use a dedicated ceiling height PNG in a later format revision.