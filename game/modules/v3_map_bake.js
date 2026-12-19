/**
 * V3 — bake color + height grids from Core renderChunk tiles (SPVTileEmbed).
 */
(function (global) {
  'use strict';

  function elevationFromRgb(r, g, b) {
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    let h = lum * 0.42;
    if (b > 140 && g > 100 && b > r + 25) h = 0.04 + lum * 0.08;
    else if (g < 95 && lum < 0.52) h = 0.12 + lum * 0.22;
    else if (lum > 0.72) h = 0.35 + (lum - 0.72) * 1.1;
    else if (r > 180 && g > 170 && b > 160) h = 0.28 + lum * 0.15;
    return Math.min(1, Math.max(0, h));
  }

  function bakeFromWorld(tileApi, centerCx, centerCy, gridChunks) {
    if (!tileApi || !tileApi.W || !tileApi.getChunk) return null;
    const CS = tileApi.CS || 128;
    const n = gridChunks || 8;
    const W = n * CS;
    const H = n * CS;
    const ox = centerCx - (n >> 1);
    const oy = centerCy - (n >> 1);
    const colorCv = document.createElement('canvas');
    const heightCv = document.createElement('canvas');
    colorCv.width = W;
    colorCv.height = H;
    heightCv.width = W;
    heightCv.height = H;
    const cctx = colorCv.getContext('2d');
    const hctx = heightCv.getContext('2d');
    const hImg = hctx.createImageData(W, H);

    for (let gy = 0; gy < n; gy++) {
      for (let gx = 0; gx < n; gx++) {
        const ch = tileApi.getChunk(tileApi.W, ox + gx, oy + gy, true);
        if (!ch || !ch.cv) continue;
        cctx.drawImage(ch.cv, 1, 1, CS, CS, gx * CS, gy * CS, CS, CS);
        const sctx = ch.cv.getContext('2d');
        const slice = sctx.getImageData(1, 1, CS, CS).data;
        for (let y = 0; y < CS; y++) {
          for (let x = 0; x < CS; x++) {
            const si = (y * CS + x) * 4;
            const r = slice[si];
            const g = slice[si + 1];
            const b = slice[si + 2];
            const e = elevationFromRgb(r, g, b);
            const hi = ((gy * CS + y) * W + (gx * CS + x)) * 4;
            const v = (e * 255) | 0;
            hImg.data[hi] = v;
            hImg.data[hi + 1] = v;
            hImg.data[hi + 2] = v;
            hImg.data[hi + 3] = 255;
          }
        }
      }
    }
    hctx.putImageData(hImg, 0, 0);
    const ceiling = new Float32Array(W * H);
    const colorFull = cctx.getImageData(0, 0, W, H).data;
    for (let lz = 0; lz < H; lz++) {
      for (let lx = 0; lx < W; lx++) {
        const i = lz * W + lx;
        const ci = i * 4;
        const r = colorFull[ci];
        const g = colorFull[ci + 1];
        const b = colorFull[ci + 2];
        const e = elevationFromRgb(r, g, b);
        const water = b > 130 && g > 95 && b > r + 18;
        ceiling[i] = water ? e * 48 + 0.35 : 1e6;
      }
    }
    return {
      color: colorCv,
      height: heightCv,
      ceiling,
      width: W,
      heightPx: H,
      worldOriginX: ox * CS,
      worldOriginZ: oy * CS,
      metersPerPixel: 1,
      maxElevation: 48,
    };
  }

  global.SPVV3MapBake = { bakeFromWorld, elevationFromRgb };
})(typeof window !== 'undefined' ? window : globalThis);