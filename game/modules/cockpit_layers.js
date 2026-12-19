(function (global) {
  'use strict';
  const BASE = '/assets/glb_frames/first_person/cockpit/';
  const STEER = [];
  for (let i = -90; i <= 90; i += 15) STEER.push(i);
  const ROLL = [];
  for (let i = 0; i < 360; i += 45) ROLL.push(i);
  let roll = 0;

  function nearest(list, value) {
    let best = list[0], dist = 1e9;
    for (let i = 0; i < list.length; i++) {
      const d = Math.abs(list[i] - value);
      if (d < dist) { dist = d; best = list[i]; }
    }
    return best;
  }
  function signed(n, width) {
    const r = Math.round(n);
    return (r < 0 ? '-' : '+') + String(Math.abs(r)).padStart(width, '0');
  }
  function frameUrls(state, dt) {
    const steer = nearest(STEER, Math.max(-1, Math.min(1, state.steer || 0)) * 90);
    roll = (roll + Math.abs(state.speed || 0) * (dt || 0.016) * 28) % 360;
    const rollDeg = nearest(ROLL, roll);
    const pitch = (state.lookY || 0) < -0.12 ? 6 : -12;
    const ps = signed(pitch, 2);
    const shift = state.drift ? 'drift' : state.manual ? 'manual' : 'auto';
    return {
      plate: BASE + 'plate_wide.png',
      wheel: BASE + 'wheel/wheel_steer_' + signed(steer, 3) + '_roll_' + signed(rollDeg, 3) + '_pitch_' + ps + '.png',
      shifter: BASE + 'shifter/shifter_' + shift + '_pitch_' + ps + '.png'
    };
  }

  const look = { x: 0, y: 0, down: false };
  function bindLook() {
    if (bindLook.done) return;
    bindLook.done = true;
    window.addEventListener('mousedown', (e) => {
      if (e.button !== 2) return;
      look.down = true;
      look.x = (e.clientX / window.innerWidth) * 2 - 1;
      look.y = (e.clientY / window.innerHeight) * 2 - 1;
    });
    window.addEventListener('mousemove', (e) => {
      if (!look.down) return;
      look.x = (e.clientX / window.innerWidth) * 2 - 1;
      look.y = (e.clientY / window.innerHeight) * 2 - 1;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button !== 2) return;
      look.down = false;
      look.y = 0;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function setSrc(img, url) {
    if (img && img.getAttribute('data-src') !== url) {
      img.setAttribute('data-src', url);
      img.src = url;
    }
  }

  function paint(layer, state, dt, pan) {
    if (!layer) return;
    const urls = frameUrls(state, dt);
    setSrc(layer.querySelector('[data-layer="plate"]'), urls.plate);
    setSrc(layer.querySelector('[data-layer="wheel"]'), urls.wheel);
    setSrc(layer.querySelector('[data-layer="shifter"]'), urls.shifter);
    if (!pan) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const scale = (vh * 1.18) / 640;
    const iw = 1920 * scale, ih = 640 * scale;
    const maxX = Math.max(0, iw - vw), maxY = Math.max(0, ih - vh);
    const lx = look.down ? look.x : 0;
    const ly = look.down ? look.y : 0;
    layer.style.width = iw + 'px';
    layer.style.height = ih + 'px';
    layer.style.transform = 'translate(' + (-maxX * (0.5 + lx * 0.45)) + 'px,' + (-maxY * (0.5 + ly * 0.45)) + 'px)';
  }

  global.SPVCockpitLayers = { frameUrls, paint, bindLook, look, plate: BASE + 'plate_wide.png' };
})(window);
