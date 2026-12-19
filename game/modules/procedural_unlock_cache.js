/**
 * Procedural asset cache — design scaffold (Path B).
 *
 * GitHub Pages (static): no persistence required — returns degraded { reason: 'static_no_persist' }; game runs fine.
 * Tauri/native: optional disk cache when __SPV_NATIVE_CACHE__.enabled is set.
 * Unlock-only writes when native cache is on.
 */
(function (global) {
  'use strict';

  // TAURI-NOTE: native shell should map these to per-user data dir, not the read-only bundle.
  const ASSET_ROOTS = {
    model: 'assets/models/',
    texture: 'assets/textures/',
    stack: 'assets/stacks/',
    cockpit: 'assets/textures/cockpit/', // FP overlay PNGs per car when unlocked
    manifest: 'assets/cache/manifest.json',
  };

  function isCarUnlockedForCache(carId, ownedMap) {
    return !!(ownedMap && ownedMap[carId]);
  }

  function isNativePersistenceAvailable() {
    return !!(global.__SPV_NATIVE_CACHE__ && global.__SPV_NATIVE_CACHE__.enabled);
  }

  async function cacheProceduralAssetIfUnlocked(opts) {
    const { carId, owned } = opts;
    if (!isNativePersistenceAvailable()) {
      return { ok: false, reason: 'static_no_persist', degraded: true };
    }
    if (!isCarUnlockedForCache(carId, owned)) {
      return { ok: false, reason: 'locked_car_no_disk_write' };
    }
    return { ok: false, reason: 'not_implemented' };
  }

  global.SPVUnlockCache = {
    ASSET_ROOTS,
    isCarUnlockedForCache,
    isNativePersistenceAvailable,
    cacheProceduralAssetIfUnlocked,
  };
})(typeof window !== 'undefined' ? window : globalThis);