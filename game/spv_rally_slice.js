/**
 * spv_rally_slice.js — portable slice of Speed Verse Advance rally sim (Path B).
 * Exposes window.SPVRally for cockpit_proto: buildTrack, stepCar, KE1 script.
 * Why separate file: keep arena HTML stable; swap physics module without editing Three.js scene.
 * TAURI-NOTE: no filesystem use here; state is in-memory only.
 */
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const sign = v => v < 0 ? -1 : v > 0 ? 1 : 0;
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; };
  const smooth = t => t * t * (3 - 2 * t);
  const STEP = 4;
  const DT = 1 / 120;
  const GRAV = 520;

  const SURFS = [
    { id: 0, lat: 1.0, trac: 1.0, drag: 0.02, bump: 0, dust: 0 },
    { id: 1, lat: 0.55, trac: 0.86, drag: 0.07, bump: 0.25, dust: 1 },
    { id: 2, lat: 0.53, trac: 0.84, drag: 0.08, bump: 0.3, dust: 1 },
    { id: 3, lat: 0.5, trac: 0.74, drag: 0.16, bump: 0.2, dust: 1 },
    { id: 4, lat: 0.4, trac: 0.66, drag: 0.1, bump: 0.1, dust: 1 },
    { id: 5, lat: 0.21, trac: 0.42, drag: 0.02, bump: 0, dust: 0 },
    { id: 6, lat: 0.47, trac: 0.68, drag: 0.2, bump: 0.3, dust: 1 },
    { id: 7, lat: 0.84, trac: 0.92, drag: 0.05, bump: 0.5, dust: 0 },
    { id: 8, lat: 0.86, trac: 0.95, drag: 0.04, bump: 0.4, dust: 0 },
    { id: 9, lat: 0.5, trac: 0.6, drag: 0.75, bump: 1, dust: 1 },
    { id: 10, lat: 0.5, trac: 0.6, drag: 1.4, bump: 0.3, dust: 0 },
  ];
  const SURF = { tarmac: 0, gravel: 1, dirt: 2, sand: 3, snow: 4, ice: 5, mud: 6, cobble: 7, wood: 8, rough: 9, water: 10 };
  // Default car for rally trial until garage picker is wired from full SPV Save.
  const KESTREL = {
    power: 1.05, top: 1.0, grip: 1.08, steer: 1.05, loose: 1.06, drive: 'awd', buggy: 0,
  };

  // Spatial hash so nearest-point-on-polyline queries stay fast on long KE1 scripts.
  class PolyIndex {
    constructor(px, py, n, radius, cell) {
      this.px = px; this.py = py; this.n = n; this.r = radius; this.cell = cell || 64;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < n; i++) { if (px[i] < x0) x0 = px[i]; if (px[i] > x1) x1 = px[i]; if (py[i] < y0) y0 = py[i]; if (py[i] > y1) y1 = py[i]; }
      this.x0 = x0 - radius - 1; this.y0 = y0 - radius - 1;
      const c = this.cell;
      this.gw = Math.ceil((x1 + radius + 1 - this.x0) / c) + 1; this.gh = Math.ceil((y1 + radius + 1 - this.y0) / c) + 1;
      const cnt = new Int32Array(this.gw * this.gh + 1);
      const each = (fn) => {
        for (let i = 0; i < n; i++) {
          const ax = Math.floor((px[i] - radius - this.x0) / c), bx = Math.floor((px[i] + radius - this.x0) / c);
          const ay = Math.floor((py[i] - radius - this.y0) / c), by = Math.floor((py[i] + radius - this.y0) / c);
          for (let gy = ay; gy <= by; gy++) for (let gx = ax; gx <= bx; gx++) fn(gy * this.gw + gx, i);
        }
      };
      each((k) => { cnt[k + 1]++; });
      for (let i = 0; i < this.gw * this.gh; i++) cnt[i + 1] += cnt[i];
      this.start = cnt; this.items = new Int32Array(cnt[this.gw * this.gh]);
      const fill = new Int32Array(this.gw * this.gh);
      each((k, i) => { this.items[cnt[k] + fill[k]++] = i; });
    }
    nearest(x, y) {
      const gx = Math.floor((x - this.x0) / this.cell), gy = Math.floor((y - this.y0) / this.cell);
      if (gx < 0 || gy < 0 || gx >= this.gw || gy >= this.gh) return -1;
      const k = gy * this.gw + gx, a = this.start[k], b = this.start[k + 1];
      if (a === b) return -1;
      let best = -1, bd = 1e18;
      const px = this.px, py = this.py, it = this.items;
      for (let j = a; j < b; j++) { const i = it[j], dx = px[i] - x, dy = py[i] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
      return best;
    }
  }

  // Parse rally DSL (s/l/r/w/t tokens) into dense polyline arrays — same format as main SPV game.
  function buildTrack(script, baseSurf, baseW) {
    const X = [], Y = [], A = [], K = [], W = [], S = [];
    let x = 0, y = 0, a = -Math.PI / 2, wT = baseW || 50, w = wT, surf = SURF[baseSurf || 'gravel'];
    const push = (k) => { w += clamp(wT - w, -0.5, 0.5); X.push(x); Y.push(y); A.push(a); K.push(k); W.push(w / 2); S.push(surf); };
    const straight = (len) => { const n = Math.max(1, Math.round(len / STEP)); for (let i = 0; i < n; i++) { x += Math.cos(a) * STEP; y += Math.sin(a) * STEP; push(0); } };
    const arc = (dir, deg, r) => {
      const tot = deg * Math.PI / 180, n = Math.max(1, Math.round(tot * r / STEP)), da = dir * tot / n, ch = 2 * r * Math.sin(Math.abs(da) / 2);
      for (let i = 0; i < n; i++) { a += da / 2; x += Math.cos(a) * ch; y += Math.sin(a) * ch; a += da / 2; push(dir / r); }
    };
    push(0); straight(200);
    const startI = X.length - 1;
    for (const tok of script.trim().split(/\s+/)) {
      const c = tok[0], arg = tok.slice(1), p = arg.split(',');
      if (c === 's') straight(+arg);
      else if (c === 'l') arc(-1, +p[0], +p[1]);
      else if (c === 'r') arc(1, +p[0], +p[1]);
      else if (c === 'w') wT = +arg;
      else if (c === 't') surf = SURF[p[0].replace(/^t/, '')] ?? SURF[arg] ?? surf;
    }
    const finishI = X.length - 1;
    straight(420);
    const n = X.length;
    const tr = {
      n, x: Float32Array.from(X), y: Float32Array.from(Y), a: Float32Array.from(A), k: Float32Array.from(K), w: Float32Array.from(W), surf: Uint8Array.from(S),
      startI, finishI, marks: [],
    };
    tr.index = new PolyIndex(tr.x, tr.y, n, 130, 64);
    return tr;
  }

  const _tq = { i: -1, fi: 0, d: 0, ad: 1e9 };
  function trackQueryNear(tr, x, y, i, o) {
    const px = tr.x, py = tr.y;
    let best = 1e18, bi = i, bt = 0, bs = 1;
    for (let s = i - 1; s <= i; s++) {
      if (s < 0 || s + 1 >= tr.n) continue;
      const ax = px[s], ay = py[s], bx = px[s + 1] - ax, by = py[s + 1] - ay;
      const l2 = bx * bx + by * by;
      let t = ((x - ax) * bx + (y - ay) * by) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - ax - bx * t, dy = y - ay - by * t, d = dx * dx + dy * dy;
      if (d < best) { best = d; bi = s; bt = t; bs = (bx * dy - by * dx) >= 0 ? 1 : -1; }
    }
    o.i = bi; o.fi = bi + bt; o.ad = Math.sqrt(best); o.d = o.ad * bs;
    return o;
  }
  function trackQuery(tr, x, y, o) {
    o = o || _tq;
    const i = tr.index.nearest(x, y);
    if (i < 0) { o.i = -1; o.ad = 1e9; o.d = 1e9; return o; }
    return trackQueryNear(tr, x, y, i, o);
  }
  function trackQueryLocal(tr, x, y, around, span, o) {
    const a = Math.max(0, Math.floor(around) - span), b = Math.min(tr.n - 1, Math.floor(around) + span);
    let best = 1e18, bi = a;
    for (let i = a; i <= b; i++) { const dx = tr.x[i] - x, dy = tr.y[i] - y, d = dx * dx + dy * dy; if (d < best) { best = d; bi = i; } }
    return trackQueryNear(tr, x, y, bi, o);
  }
  function trackPoint(tr, fi, off, out) {
    fi = clamp(fi, 0, tr.n - 1.001);
    const i = Math.floor(fi), t = fi - i;
    const a = tr.a[i] + angDiff(tr.a[i + 1], tr.a[i]) * t;
    out.x = lerp(tr.x[i], tr.x[i + 1], t) - Math.sin(a) * off;
    out.y = lerp(tr.y[i], tr.y[i + 1], t) + Math.cos(a) * off;
    out.a = a;
    return out;
  }

  const _S = { fi: 0, d: 0, ad: 1e9, i: -1, on: false, edge: 0, water: 0, surf: 0, shoulder: false };
  // Track-only surface: no lakes/rivers/chunks from full buildWorld (Path B milestone simplification).
  function surfaceAt(tr, x, y, hintFi, out) {
    const q = hintFi != null ? trackQueryLocal(tr, x, y, hintFi, 24, _sqBorrow()) : trackQuery(tr, x, y, _sqBorrow());
    out.fi = q.fi; out.d = q.d; out.ad = q.ad; out.i = q.i;
    const half = q.i >= 0 ? tr.w[q.i] : 0;
    out.on = q.i >= 0 && q.ad <= half;
    out.edge = q.i >= 0 ? q.ad - half : 1e9;
    out.water = 0;
    if (out.on) out.surf = tr.surf[q.i];
    else if (out.edge < 7) out.surf = SURF.tarmac;
    else out.surf = SURF.rough;
    out.shoulder = !out.on && out.edge < 7;
    return out;
  }
  function _sqBorrow() { return _S; }

  function gripAtSpeed(v, loose) { return 1 - (0.3 + 0.16 * (loose || 0)) * smooth(clamp((v - 90) / 170, 0, 1)); }

  function makeCar() {
    return {
      spec: KESTREL, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, z: 0, vz: 0,
      steer: 0, thr: 0, brk: 0, hb: false, fi: 0, slip: 0, speed: 0, vf: 0, vl: 0, surf: 1, on: true, water: 0, edge: 0,
      air: false, roll: 0, pitch: 0, squash: 0, rpm: 0, gear: 1, shiftT: 0, sink: 0, hitT: 0, bump: 0, d: 0,
    };
  }
  function placeCar(tr, car, fi) {
    const P = trackPoint(tr, fi, 0, {});
    car.x = P.x; car.y = P.y; car.a = P.a; car.vx = car.vy = car.w = car.z = car.vz = 0; car.fi = fi; car.air = false; car.sink = 0; car.steer = 0; car.slip = 0;
  }

  // Core SPV integrator (120 Hz fixed step inside step()) — copied from Speed_Verse_Advance stepCar, props omitted.
  function stepCar(tr, car, inp, dt, run) {
    const sp = car.spec;
    const st = clamp(inp.steer, -1, 1);
    const rate = (st === 0 || sign(st) !== sign(car.steer)) ? 9 : 5.5;
    car.steer += clamp(st - car.steer, -rate * dt, rate * dt);
    car.thr = inp.thr; car.brk = inp.brk; car.hb = !!inp.hb;
    const S = surfaceAt(tr, car.x, car.y, car.fi, _S);
    car.fi = S.fi; car.on = S.on; car.edge = S.edge; car.d = S.d;
    const su = SURFS[S.surf];
    let lat = su.lat, trac = su.trac, drag = su.drag, bump = su.bump;
    if (S.shoulder) { lat *= 0.92; drag += 0.12; bump = Math.max(bump, 0.5); }
    if (su.dust) { lat *= sp.loose; trac = Math.min(1, trac * sp.loose); }
    car.water = S.water;
    car.surf = S.surf; car.shoulder = S.shoulder;
    const ca = Math.cos(car.a), sa = Math.sin(car.a);
    let vf = car.vx * ca + car.vy * sa, vl = -car.vx * sa + car.vy * ca;
    const maxV = 269 * sp.top;
    if (car.air) {
      car.vz -= GRAV * dt; car.z += car.vz * dt;
      car.a += car.w * dt; car.w *= 1 - 1.5 * dt;
      if (car.z <= 0) { car.z = 0; car.air = false; car.vz = 0; }
    } else {
      if (car.thr > 0 && run.state === 'run') {
        const r = vf / maxV;
        vf += (vf < 0 ? 150 : 150 * Math.min(1, 62 / Math.max(vf, 1)) * Math.max(0, 1 - r * r)) * sp.power * trac * car.thr * dt;
      }
      if (car.brk > 0) {
        car.bite = Math.min(1, (car.bite || 0) + dt * 5);
        if (vf > 6) vf = Math.max(0, vf - 135 * Math.min(1, lat + 0.2) * car.brk * car.bite * dt);
        else vf = Math.max(-80, vf - 130 * trac * car.brk * dt);
      }
      if (!(car.brk > 0)) car.bite = 0;
      if (car.hb) vf -= sign(vf) * Math.min(Math.abs(vf), 110 * lat * dt);
      vf -= vf * (0.01 + (drag > 0.5 ? drag * 1.6 : drag * 0.15)) * dt;
      if (car.thr === 0 && car.brk === 0) vf -= sign(vf) * Math.min(Math.abs(vf), 14 * dt);
      const loose = su.dust ? 1 : 0;
      let latMax = 640 * lat * sp.grip * gripAtSpeed(Math.abs(vf), loose);
      if (car.hb) latMax *= 0.3;
      const stiff = (1.8 + 9 * lat * lat) * gripAtSpeed(Math.abs(vf), loose);
      car.slide = clamp((car.slide || 0) + (Math.abs(vl) * stiff > latMax ? 4 : -2.5) * dt, 0, 1);
      latMax *= 1 - 0.14 * car.slide;
      const dv = clamp(-vl * Math.min(1, stiff * dt), -latMax * dt, latMax * dt);
      if (vf > 0) vf = Math.sqrt(vf * vf + (0.92 - 0.5 * car.slide) * (vl * vl - (vl + dv) * (vl + dv)));
      vl += dv;
      car.slip = Math.abs(vl);
      const av = Math.abs(vf);
      let yawMax = 3.35 * sp.steer * clamp(av / 70, 0, 1) / (1 + av / 430);
      if (car.hb) yawMax *= 1.35;
      const wt = car.steer * yawMax * (vf >= -1 ? 1 : -1);
      car.w += (wt - car.w) * Math.min(1, (13 - 5 * loose) * dt);
      car.a += car.w * dt;
      if (bump > 0 && av > 20) car.bump = bump * clamp(av / 160, 0, 1); else car.bump = 0;
    }
    car.vx = ca * vf - sa * vl; car.vy = sa * vf + ca * vl;
    car.vf = vf; car.vl = vl;
    car.x += car.vx * dt; car.y += car.vy * dt;
    car.speed = Math.hypot(car.vx, car.vy);
    if (car.edge > 330) placeCar(tr, car, tr.startI - 9);
  }

  // Finland KE1 stage script (frozen from SPV STAGE_SCRIPTS) — first rally trial stage.
  const KE1 = 's120 l70,216 r93,52 s20 l35,184 r82,111 s29 l42,197 s95 l22,260 s45 r35,169 s60 l53,247 s36 s150 g s194 l35,177 s66 r18,309 s56 s138 r92,128 s25 c l17,347 s70 r63,58 s149 l44,232 s36 l61,116 s57 s139 l21,333 s57 r90,41 s61 s50 v200 s200 l43,120 s66 s110 g s137 l34,212 s28 s112 l26,348 s34 r66,180 s28 c s155 j s68 r63,139 s48 l30,209 l48,107 s30 s89 j s137 l13,280 r94,71 s35 l51,102 r46,102 l39,108 r34,117 s56 l100,58 s45 r27,351 l53,116 s27 l17,233 s44 r147,139 l17,342 s59';

  let state = { tr: null, car: null, run: { state: 'run', wet: false }, acc: 0 };

  // Public: (re)build track and reset car at start line.
  function loadStage(script) {
    state.tr = buildTrack(script || KE1, 'gravel', 50);
    state.car = makeCar();
    placeCar(state.tr, state.car, state.tr.startI - 9);
    state.run = { state: 'run', wet: false };
    state.acc = 0;
    return state.tr;
  }

  // Public: variable frame dt accumulated into 1/120s physics substeps (matches main game).
  function step(inp, dt) {
    if (!state.tr || !state.car) return state.car;
    state.acc += Math.min(dt, 0.1);
    while (state.acc >= DT) {
      state.acc -= DT;
      stepCar(state.tr, state.car, inp, DT, state.run);
    }
    return state.car;
  }

  function getCar() { return state.car; }
  function getTrack() { return state.tr; }

  // SCALE: SPV world units → meters in Three.js scene (tuned with cockpit_proto RALLY_SCALE).
  global.SPVRally = { loadStage, step, getCar, getTrack, KE1, SCALE: 0.12 };
})(typeof window !== 'undefined' ? window : globalThis);