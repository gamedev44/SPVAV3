/**
 * V2 — orthographic top-down: Core rally tile chunks + stack car (+ optional props).
 */
(function (global) {
  'use strict';

  function create(scene, refs) {
    const THREE = global.THREE;
    if (!THREE || !scene) return null;
    refs = refs || {};
    const loader = new THREE.TextureLoader();
    const group = new THREE.Group();
    group.name = 'spv_v2_topdown';
    group.visible = false;
    scene.add(group);

    let orthoSpan = 38;
    let aspect = 1;
    const orthoCam = new THREE.OrthographicCamera(-orthoSpan, orthoSpan, orthoSpan, -orthoSpan, 0.5, 600);
    orthoCam.position.set(0, 160, 0);
    orthoCam.up.set(0, 0, -1);

    function applyOrthoFrustum() {
      const h = orthoSpan;
      const w = orthoSpan * aspect;
      orthoCam.left = -w;
      orthoCam.right = w;
      orthoCam.top = h;
      orthoCam.bottom = -h;
      orthoCam.updateProjectionMatrix();
    }
    applyOrthoFrustum();

    const CHUNK_GRID = 5;
    let tileCS = 128;
    let tileApi = null;
    let lastChunkX = null;
    let lastChunkY = null;
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = tileCS * CHUNK_GRID;
    tileCanvas.height = tileCS * CHUNK_GRID;
    const tileCtx = tileCanvas.getContext('2d', { willReadFrequently: true });
    const tileTex = new THREE.CanvasTexture(tileCanvas);
    tileTex.magFilter = THREE.NearestFilter;
    tileTex.minFilter = THREE.NearestFilter;

    const mapMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(tileCS * CHUNK_GRID, tileCS * CHUNK_GRID),
      new THREE.MeshBasicMaterial({ map: tileTex, depthWrite: true })
    );
    mapMesh.rotation.x = -Math.PI / 2;
    mapMesh.position.y = 0.04;
    group.add(mapMesh);

    const carMat = new THREE.SpriteMaterial({ transparent: true, depthTest: true });
    const carSprite = new THREE.Sprite(carMat);
    carSprite.center.set(0.5, 0.5);
    carSprite.scale.set(14, 9, 1);
    carSprite.position.y = 2;
    group.add(carSprite);

    const propSprites = [];
    let lastUrl = '';

    function paintTileGrid(cx, cy) {
      if (!tileApi || !tileApi.W) return;
      const CS = tileApi.CS || tileCS;
      if (CS !== tileCS) {
        tileCS = CS;
        tileCanvas.width = CS * CHUNK_GRID;
        tileCanvas.height = CS * CHUNK_GRID;
        mapMesh.geometry.dispose();
        mapMesh.geometry = new THREE.PlaneGeometry(CS * CHUNK_GRID, CS * CHUNK_GRID);
      }
      const ox = cx - ((CHUNK_GRID / 2) | 0);
      const oy = cy - ((CHUNK_GRID / 2) | 0);
      tileCtx.fillStyle = '#3d6b42';
      tileCtx.fillRect(0, 0, tileCanvas.width, tileCanvas.height);
      for (let gy = 0; gy < CHUNK_GRID; gy++) {
        for (let gx = 0; gx < CHUNK_GRID; gx++) {
          const ch = tileApi.getChunk(tileApi.W, ox + gx, oy + gy, true);
          if (ch && ch.cv) {
            tileCtx.drawImage(ch.cv, 1, 1, CS, CS, gx * CS, gy * CS, CS, CS);
          }
        }
      }
      tileTex.needsUpdate = true;
      const half = (CS * CHUNK_GRID) / 2;
      mapMesh.position.set(ox * CS + half, 0.04, oy * CS + half);
      lastChunkX = cx;
      lastChunkY = cy;
    }

    const tileFrame = document.createElement('iframe');
    tileFrame.src = 'core/Speed_Verse_Advance.html?spvTileEmbed=1';
    tileFrame.title = 'SPV tile source';
    tileFrame.setAttribute('aria-hidden', 'true');
    tileFrame.style.cssText =
      'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0';
    document.body.appendChild(tileFrame);

    function onTileMessage(ev) {
      if (!ev.data || ev.data.type !== 'spv-tile-ready') return;
      try {
        tileApi = tileFrame.contentWindow.SPVTileEmbed;
        if (tileApi) paintTileGrid(0, 0);
      } catch (_) {}
    }
    global.addEventListener('message', onTileMessage);

    function setActive(on) {
      group.visible = !!on;
      if (refs.groundMesh) refs.groundMesh.visible = !on;
      if (refs.obstacleGroup) refs.obstacleGroup.visible = !on;
      if (refs.trackGroup) refs.trackGroup.visible = !on;
      if (refs.scene) refs.scene.fog = on ? null : refs.sceneFog;
    }

    function topDownFacingDeg(car) {
      if (!car || !car.fwd) return 0;
      return ((Math.atan2(car.fwd.x, -car.fwd.z) * 180) / Math.PI + 360) % 360;
    }

    function resize(w, h) {
      aspect = Math.max(0.25, w / Math.max(1, h));
      applyOrthoFrustum();
    }

    function adjustZoom(delta) {
      orthoSpan = Math.min(95, Math.max(14, orthoSpan * (1 + delta)));
      applyOrthoFrustum();
    }

    function update(car, textureUrl, flip) {
      if (!car || !car.pos) return;
      const CS = tileApi && tileApi.CS ? tileApi.CS : tileCS;
      const ccx = Math.floor(car.pos.x / CS);
      const ccy = Math.floor(car.pos.z / CS);
      if (tileApi && (ccx !== lastChunkX || ccy !== lastChunkY)) paintTileGrid(ccx, ccy);

      carSprite.visible = !!textureUrl;
      if (!textureUrl) {
        orthoCam.position.set(car.pos.x, 160, car.pos.z);
        orthoCam.lookAt(car.pos.x, 0, car.pos.z);
        return;
      }

      carSprite.position.set(car.pos.x, 2, car.pos.z);
      carSprite.material.rotation = flip ? Math.PI : 0;
      const carScale = orthoSpan / 38;
      carSprite.scale.set(14 * carScale, 9 * carScale, 1);

      if (textureUrl && textureUrl !== lastUrl) {
        lastUrl = textureUrl;
        loader.load(textureUrl, (tex) => {
          tex.magFilter = THREE.NearestFilter;
          tex.minFilter = THREE.NearestFilter;
          carMat.map = tex;
          carMat.needsUpdate = true;
        });
      }

      orthoCam.position.set(car.pos.x, 160, car.pos.z);
      orthoCam.lookAt(car.pos.x, 0, car.pos.z);
    }

    async function loadProps(manifestUrl) {
      try {
        const r = await fetch(manifestUrl, { cache: 'no-store' });
        if (!r.ok) return;
        const data = await r.json();
        const base = manifestUrl.replace(/[^/]+$/, '');
        for (const p of data.props || []) {
          const tex = await loader.loadAsync(base + p.file);
          tex.magFilter = THREE.NearestFilter;
          const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
          spr.position.set(p.x || 0, 2, p.z || 0);
          const sc = p.scale || 10;
          spr.scale.set(sc, sc, 1);
          group.add(spr);
          propSprites.push(spr);
        }
      } catch (_) {}
    }

    resize(global.innerWidth || 1280, global.innerHeight || 720);

    return {
      group,
      orthoCam,
      carSprite,
      setActive,
      update,
      loadProps,
      topDownFacingDeg,
      resize,
      adjustZoom,
      getOrthoSpan: () => orthoSpan,
    };
  }

  global.SPVV2TopDown = { create };
})(typeof window !== 'undefined' ? window : globalThis);