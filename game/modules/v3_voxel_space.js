/**
 * V3 — NovaLogic-style voxel space column renderer (height + color map pair).
 */
(function (global) {
  'use strict';

  function create(canvasEl) {
    const canvas = canvasEl;
    const ctx = canvas.getContext('2d', { alpha: false });
    let maps = null;
    let heightBuf = null;

    function resize(w, h) {
      canvas.width = w;
      canvas.height = h;
    }

    function setMaps(baked) {
      maps = baked;
      if (!baked) return;
      const cctx = baked.color.getContext('2d');
      const hctx = baked.height.getContext('2d');
      maps._colorData = cctx.getImageData(0, 0, baked.width, baked.heightPx).data;
      maps._heightData = hctx.getImageData(0, 0, baked.width, baked.heightPx).data;
      heightBuf = new Float32Array(baked.width * baked.heightPx);
      for (let i = 0; i < heightBuf.length; i++) {
        heightBuf[i] = maps._heightData[i * 4] / 255;
      }
      maps._ceiling = baked.ceiling || null;
    }

    function sample(mx, mz) {
      const m = maps;
      const lx = Math.floor(mx - m.worldOriginX);
      const lz = Math.floor(mz - m.worldOriginZ);
      if (lx < 0 || lz < 0 || lx >= m.width || lz >= m.heightPx) return null;
      const i = lz * m.width + lx;
      const ci = i * 4;
      return {
        h: heightBuf[i] * m.maxElevation,
        r: m._colorData[ci],
        g: m._colorData[ci + 1],
        b: m._colorData[ci + 2],
      };
    }

    function renderView(opts) {
      if (!maps || !ctx) return;
      opts = opts || {};
      const w = canvas.width;
      const h = canvas.height;
      const camX = opts.x || 0;
      const camZ = opts.z || 0;
      const camH = opts.camHeight != null ? opts.camHeight : 1.35;
      const angle = opts.angle != null ? opts.angle : 0;
      const hFov = opts.hFov != null ? opts.hFov : 0.65;
      const far = opts.far || 420;
      const topDown = !!opts.topDown;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1a2840');
      sky.addColorStop(0.55, '#3d5a40');
      sky.addColorStop(1, '#2a4030');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      if (topDown) {
        const span = opts.orthoSpan || 38;
        const sx = span / w;
        const sz = span / h;
        const img = maps.color;
        const dw = span * 2;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          img,
          camX - maps.worldOriginX - span,
          camZ - maps.worldOriginZ - span * (h / w),
          dw,
          dw * (h / w),
          0,
          0,
          w,
          h
        );
        return;
      }

      const yBuf = new Int32Array(w);
      yBuf.fill(h);
      const horizon = h * 0.48;
      const step = 0.55;
      const scale = opts.projectionScale || 68;

      for (let sx = 0; sx < w; sx++) {
        const rayA = angle + (sx / w - 0.5) * hFov;
        const dx = Math.sin(rayA);
        const dz = -Math.cos(rayA);
        let mx = camX;
        let mz = camZ;
        for (let d = step; d < far; d += step) {
          mx += dx * step;
          mz += dz * step;
          const s = sample(mx, mz);
          if (!s) continue;
          const invD = scale / d;
          const sy = horizon - (s.h - camH) * invD;
          const iy = sy | 0;
          if (iy < yBuf[sx]) {
            const top = Math.max(0, iy);
            const bot = Math.min(h, yBuf[sx]);
            if (bot > top) {
              ctx.fillStyle = `rgb(${s.r},${s.g},${s.b})`;
              ctx.fillRect(sx, top, 1, bot - top);
            }
            yBuf[sx] = top;
          }
        }
      }

      if (maps._ceiling) {
        const cTop = new Int32Array(w);
        const ceilCol = { r: 40, g: 90, b: 140 };
        for (let sx = 0; sx < w; sx++) {
          const rayA = angle + (sx / w - 0.5) * hFov;
          const dx = Math.sin(rayA);
          const dz = -Math.cos(rayA);
          let mx = camX;
          let mz = camZ;
          for (let d = far; d > step; d -= step) {
            mx += dx * step;
            mz += dz * step;
            const lx = Math.floor(mx - maps.worldOriginX);
            const lz = Math.floor(mz - maps.worldOriginZ);
            if (lx < 0 || lz < 0 || lx >= maps.width || lz >= maps.heightPx) continue;
            const ci = lz * maps.width + lx;
            const ch = maps._ceiling[ci];
            if (ch > 500) continue;
            const invD = scale / d;
            const sy = horizon - (ch - camH) * invD;
            const iy = sy | 0;
            if (iy > cTop[sx]) {
              const bot = Math.min(h, iy);
              const top = Math.max(0, cTop[sx]);
              if (bot > top) {
                ctx.fillStyle = `rgb(${ceilCol.r},${ceilCol.g},${ceilCol.b})`;
                ctx.fillRect(sx, top, 1, bot - top);
              }
              cTop[sx] = bot;
            }
          }
        }
      }
    }

    function setVisible(on) {
      canvas.style.display = on ? 'block' : 'none';
    }

    return { resize, setMaps, renderView, setVisible, hasMaps: () => !!maps };
  }

  global.SPVV3VoxelSpace = { create };
})(typeof window !== 'undefined' ? window : globalThis);