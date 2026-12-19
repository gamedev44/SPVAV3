/**
 * Optional rally mode hook for cockpit_subaru_v18 (loads SPVRally from spv_rally_slice.js).
 */
(function (global) {
  'use strict';

  const bridge = {
    enabled: false,
    ready: false,
    init() {
      this.ready = !!global.SPVRally;
      return this.ready;
    },
    enable(stageId) {
      if (!global.SPVRally) return false;
      try {
        global.SPVRally.loadStage(stageId || 'ke1');
        this.enabled = true;
      } catch (_) {
        this.enabled = false;
      }
      return this.enabled;
    },
    step(dt, inp) {
      if (!this.enabled || !global.SPVRally) return;
      global.SPVRally.step(dt, inp || { steer: 0, thr: 0, brk: 0, hb: false });
    },
    syncToCar(car) {
      if (!this.enabled || !global.SPVRally || !car) return;
      const r = global.SPVRally.getCar();
      if (!r) return;
      car.pos.set(r.x * 0.1, 0, -r.y * 0.1);
    },
  };

  global.SPVRallyBridge = bridge;
})(typeof window !== 'undefined' ? window : globalThis);