/**
 * V3 — import/export paintable landscape PNG pairs for voxel space renderer.
 */
(function (global) {
  'use strict';

  const DEFAULT_META = {
    worldOriginX: -512,
    worldOriginZ: -512,
    metersPerPixel: 1,
    maxElevation: 48,
  };

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });
  }

  function imageToCanvas(img) {
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth || img.width;
    cv.height = img.naturalHeight || img.height;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);
    return cv;
  }

  function guessRole(name) {
    const n = (name || '').toLowerCase();
    if (n.includes('height') || n.includes('elev') || n.includes('bump')) return 'height';
    if (n.includes('color') || n.includes('albedo') || n.includes('diffuse')) return 'color';
    return null;
  }

  /**
   * @param {File[]} files  two PNGs (color + height), same dimensions
   * @param {object} meta optional worldOriginX/Z, metersPerPixel, maxElevation
   */
  async function importLandscapeFiles(files, meta) {
    if (!files || files.length < 2) throw new Error('Need color + height PNG (2 files).');
    let colorFile = null;
    let heightFile = null;
    for (const f of files) {
      const role = guessRole(f.name);
      if (role === 'color') colorFile = f;
      else if (role === 'height') heightFile = f;
    }
    if (!colorFile || !heightFile) {
      colorFile = files[0];
      heightFile = files[1];
    }
    const [cImg, hImg] = await Promise.all([
      loadImageFromFile(colorFile),
      loadImageFromFile(heightFile),
    ]);
    if (cImg.width !== hImg.width || cImg.height !== hImg.height) {
      throw new Error(`Size mismatch: color ${cImg.width}×${cImg.height} vs height ${hImg.width}×${hImg.height}`);
    }
    const color = imageToCanvas(cImg);
    const height = imageToCanvas(hImg);
    const m = { ...DEFAULT_META, ...meta };
    const ceiling = new Float32Array(color.width * color.height);
    const cdat = color.getContext('2d').getImageData(0, 0, color.width, color.height).data;
    const hdat = height.getContext('2d').getImageData(0, 0, height.width, height.height).data;
    for (let i = 0; i < ceiling.length; i++) {
      const ci = i * 4;
      const r = cdat[ci];
      const g = cdat[ci + 1];
      const b = cdat[ci + 2];
      const water = b > 130 && g > 95 && b > r + 18;
      ceiling[i] = water ? (hdat[ci] / 255) * m.maxElevation + 0.35 : 1e6;
    }
    return {
      color,
      height,
      ceiling,
      width: color.width,
      heightPx: color.height,
      worldOriginX: m.worldOriginX,
      worldOriginZ: m.worldOriginZ,
      metersPerPixel: m.metersPerPixel,
      maxElevation: m.maxElevation,
      source: 'import',
    };
  }

  function exportMetaJson(baked) {
    return JSON.stringify(
      {
        format: 'spv_v3_landscape_v1',
        width: baked.width,
        height: baked.heightPx,
        worldOriginX: baked.worldOriginX,
        worldOriginZ: baked.worldOriginZ,
        metersPerPixel: baked.metersPerPixel,
        maxElevation: baked.maxElevation,
        files: {
          color: 'color_landscape.png',
          height: 'height_landscape.png',
        },
      },
      null,
      2
    );
  }

  global.SPVV3LandscapeIO = { importLandscapeFiles, exportMetaJson, DEFAULT_META };
})(typeof window !== 'undefined' ? window : globalThis);