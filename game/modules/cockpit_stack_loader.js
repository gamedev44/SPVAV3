/**
 * V1 — optional external rotation PNGs in assets/stacks/{c02..c25}.png (cockpit ASSETS fallback).
 */
(function (global) {
  'use strict';
  const ROOT = 'assets/stacks/';

  async function applyStackAssets(ASSETS, keys) {
    if (!ASSETS || !keys || !keys.length) return;
    await Promise.all(
      keys.map(async (key) => {
        const url = ROOT + key + '.png';
        try {
          const r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
          if (r.ok) ASSETS[key] = url + '?v=' + Date.now();
        } catch (_) {}
      })
    );
  }

  global.SPVApplyStackAssets = applyStackAssets;
})(typeof window !== 'undefined' ? window : globalThis);