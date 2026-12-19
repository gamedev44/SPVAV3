/**
 * V3 dual pipeline — Pixel Garage builder (reference port).
 * full3d: live mesh + parent pixel pass. images: ortho/persp bakes only (no mesh in play).
 *
 * Sprite compass (images / chase bakes):
 * (1) Scene origin — world space; car.pos is the anchor point in the scene.
 * (2) Car pie origin — car center + car.fwd/car.right/car.up; yaw slices every CHASE_STEP_DEG
 *     (0° = rear / tail toward camera when driving away); pitch slices every PITCH_STEP_DEG.
 * (3) Camera facing — world look direction + position vs car pie origin each frame.
 * Bank key = nearest yaw slice to (car→camera) in car horizontal frame, plus pitch suffix when
 * elevation snaps off horizontal. Selection runs in the page; bakes use renderExteriorFrame(yaw, pitch).
 */
(function (global) {
  'use strict';

  const MODES = { FULL3D: 'full3d', IMAGES: 'images' };
  const CHASE_STEP_DEG = 7.5;
  const CHASE_SLOT_COUNT = 48;
  const PITCH_STEP_DEG = 7.5;
  const PITCH_MIN_DEG = -90;
  const PITCH_MAX_DEG = 90;
  const EXTERIOR_SPRITE_W = 1066;
  const EXTERIOR_SPRITE_H = 516;
  const ORBIT_EXTERIOR_W = 1536;
  const ORBIT_EXTERIOR_H = 896;
  const ORBIT_REF_FRUSTUM = 4.15;
  const ORBIT_CHASE_ZOOM = 0.76;
  const ORBIT_TOP_ZOOM = 0.72;
  const COCKPIT_SPRITE_W = 1280;
  const COCKPIT_SPRITE_H = 910;
  const COCKPIT_BAKE_FOV = 104;
  const PIXEL_SCALE = 4;

  function create(scene, opts) {
    const THREE = global.THREE;
    opts = opts || {};
    let mode = opts.mode === MODES.IMAGES ? MODES.IMAGES : MODES.FULL3D;
    if (!global.SPVPixelGarageBuilder) {
      console.error('SPVPixelGarageBuilder missing');
      return null;
    }

    const garage = global.SPVPixelGarageBuilder.factory(THREE);
    const useBlue = opts.carId === 'blue' || opts.carId === 'groupB';
    if (useBlue) {
      garage.loadArchetype('groupB');
      garage.applyBuildState({
        livery: 'rallyBlue',
        primaryColor: '#1e40af',
        secondaryColor: '#facc15',
        accentColor: '#ef4444',
      });
    }
    let finishedTemplate = null;
    function fitFinished(root) {
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const span = Math.max(size.x, size.z, 0.001);
      root.scale.multiplyScalar(2.35 / span);
      root.updateMatrixWorld(true);
      const fitted = new THREE.Box3().setFromObject(root);
      root.position.x -= (fitted.min.x + fitted.max.x) * 0.5;
      root.position.z -= (fitted.min.z + fitted.max.z) * 0.5;
      root.position.y -= fitted.min.y;
      root.userData.v3Finished = true;
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.userData.v3Finished = true;
        o.userData.v3Pickable = false;
        o.userData.v3Shell = true;
      });
    }
    function rootForDrive() {
      if (finishedTemplate) return finishedTemplate.clone(true);
      return garage.createCarRoot();
    }
    let meshRoot = rootForDrive();
    meshRoot.visible = mode === MODES.FULL3D;
    scene.add(meshRoot);

    const bank = Object.create(null);
    let bankReady = false;
    let baking = false;

    const orbitSpriteBake = !!opts.probeOnly;
    const bakeScene = new THREE.Scene();
    bakeScene.background = orbitSpriteBake ? null : new THREE.Color(0x151729);
    bakeScene.add(new THREE.AmbientLight(0x8899bb, 1.55));
    const bakeDir = new THREE.DirectionalLight(0xfff6e0, 2.0);
    bakeDir.position.set(4.5, 7, 4);
    if (orbitSpriteBake) {
      bakeDir.castShadow = true;
      const d = 11;
      bakeDir.shadow.mapSize.set(2048, 2048);
      bakeDir.shadow.camera.near = 0.4;
      bakeDir.shadow.camera.far = 22;
      bakeDir.shadow.camera.left = -d;
      bakeDir.shadow.camera.right = d;
      bakeDir.shadow.camera.top = d;
      bakeDir.shadow.camera.bottom = -d;
      bakeDir.shadow.bias = -0.0004;
    }
    bakeScene.add(bakeDir);
    const bakeRim = new THREE.DirectionalLight(0x38bdf8, 0.85);
    bakeRim.position.set(-4, 3, -4.5);
    bakeScene.add(bakeRim);

    let exteriorCar = null;
    let cockpitCar = null;

    const bakeRenderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    bakeRenderer.setClearColor(orbitSpriteBake ? 0x000000 : 0x151729, orbitSpriteBake ? 0 : 1);
    bakeRenderer.localClippingEnabled = true;
    if (orbitSpriteBake) {
      bakeRenderer.shadowMap.enabled = true;
      bakeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    function createCheckerTexture() {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const half = size / 2;
      ctx.fillStyle = '#1e233a';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#282f4d';
      ctx.fillRect(0, 0, half, half);
      ctx.fillRect(half, half, half, half);
      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(8, 8);
      return tex;
    }

    const bakeFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.45, 0.08, 32),
      new THREE.MeshPhongMaterial({ map: createCheckerTexture(), shininess: 8 })
    );
    bakeFloor.position.y = -0.04;
    bakeFloor.receiveShadow = true;
    bakeScene.add(bakeFloor);

    const shadowPlaneSize = orbitSpriteBake ? 24 : 10;
    const bakeShadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(shadowPlaneSize, shadowPlaneSize),
      new THREE.ShadowMaterial({ opacity: 0.5, color: 0x000000 })
    );
    bakeShadowPlane.rotation.x = -Math.PI / 2;
    bakeShadowPlane.position.y = 0;
    bakeShadowPlane.receiveShadow = true;
    bakeShadowPlane.visible = false;
    bakeScene.add(bakeShadowPlane);

    function posterizeImageData(ctx, w, h, levels) {
      const img = ctx.getImageData(0, 0, w, h);
      const step = 255 / Math.max(2, levels - 1);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 8) continue;
        for (let c = 0; c < 3; c++) d[i + c] = Math.round(d[i + c] / step) * step;
      }
      ctx.putImageData(img, 0, 0);
    }

    function pixelSnapDataUrl(srcCanvas, outW, outH) {
      const pw = Math.max(1, Math.floor(outW / PIXEL_SCALE));
      const ph = Math.max(1, Math.floor(outH / PIXEL_SCALE));
      const small = document.createElement('canvas');
      small.width = pw;
      small.height = ph;
      const sctx = small.getContext('2d');
      sctx.imageSmoothingEnabled = false;
      sctx.clearRect(0, 0, pw, ph);
      sctx.drawImage(srcCanvas, 0, 0, pw, ph);
      if (!orbitSpriteBake) posterizeImageData(sctx, pw, ph, 6);
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      const octx = out.getContext('2d');
      octx.imageSmoothingEnabled = false;
      octx.clearRect(0, 0, outW, outH);
      octx.drawImage(small, 0, 0, outW, outH);
      return out.toDataURL('image/png');
    }

    function bakeExteriorSize() {
      return orbitSpriteBake
        ? { w: ORBIT_EXTERIOR_W, h: ORBIT_EXTERIOR_H }
        : { w: EXTERIOR_SPRITE_W, h: EXTERIOR_SPRITE_H };
    }
    function bakeRefFrustum() {
      return orbitSpriteBake ? ORBIT_REF_FRUSTUM : 2.6;
    }
    function setupOrthoCam(cam, aspect, zoom) {
      const fr = bakeRefFrustum();
      cam.left = (-fr * aspect) / 2;
      cam.right = (fr * aspect) / 2;
      cam.top = fr / 2;
      cam.bottom = -fr / 2;
      cam.zoom = zoom || 1;
      cam.near = 0.1;
      cam.far = 30;
      cam.updateProjectionMatrix();
    }

    const chaseOrtho = new THREE.OrthographicCamera(0, 0, 0, 0, 0.1, 30);
    const chasePreset = {
      pos: new THREE.Vector3(0, 0.8, -4.2),
      target: new THREE.Vector3(0, 0.42, 0),
      zoom: 1.15,
    };
    const _chaseOffset = new THREE.Vector3();
    const _chaseAxis = new THREE.Vector3(1, 0, 0);
    const cockPersp = new THREE.PerspectiveCamera(COCKPIT_BAKE_FOV, COCKPIT_SPRITE_W / COCKPIT_SPRITE_H, 0.04, 40);
    const topOrtho = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.05, 30);
    const topZoom = 0.95;

    function stripClipping(root) {
      root.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          m.clippingPlanes = null;
          m.clipShadows = false;
        });
      });
    }

    function enableBakeCastShadow(root) {
      if (!orbitSpriteBake || !root) return;
      root.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
    }

    function setBakeGround(exteriorView) {
      if (orbitSpriteBake) {
        bakeFloor.visible = false;
        bakeShadowPlane.visible = !!exteriorView;
      } else {
        bakeShadowPlane.visible = false;
        bakeFloor.visible = !!exteriorView;
      }
    }

    function ensureExteriorCar() {
      if (!exteriorCar) {
        exteriorCar = rootForDrive();
        bakeScene.add(exteriorCar);
        enableBakeCastShadow(exteriorCar);
      }
      garage.setCarBakeView(exteriorCar, 'exterior');
      stripClipping(exteriorCar);
      return exteriorCar;
    }

    function ensureCockpitCar() {
      if (!cockpitCar) {
        cockpitCar = rootForDrive();
        bakeScene.add(cockpitCar);
      }
      garage.setCarBakeView(cockpitCar, 'cockpit');
      stripClipping(cockpitCar);
      return cockpitCar;
    }

    function renderTopFrame(yawDeg) {
      setBakeGround(true);
      const car = ensureExteriorCar();
      if (cockpitCar) cockpitCar.visible = false;
      car.visible = true;
      car.rotation.set(0, ((360 - yawDeg) * Math.PI) / 180, 0);
      const { w: extW, h: extH } = bakeExteriorSize();
      const aspect = extW / extH;
      const tz = orbitSpriteBake ? ORBIT_TOP_ZOOM : topZoom;
      setupOrthoCam(topOrtho, aspect, tz);
      topOrtho.position.set(0, 5.0, 0.01);
      topOrtho.up.set(0, 1, 0);
      topOrtho.lookAt(0, 0, 0);
      bakeRendererSetSize(extW, extH);
      bakeRenderer.clear();
      bakeRenderer.render(bakeScene, topOrtho);
      return pixelSnapDataUrl(bakeRenderer.domElement, extW, extH);
    }

    function renderExteriorFrame(yawDeg, pitchDeg) {
      pitchDeg = pitchDeg == null ? 0 : pitchDeg;
      setBakeGround(true);
      const car = ensureExteriorCar();
      if (cockpitCar) cockpitCar.visible = false;
      car.visible = true;
      const rad = ((360 - yawDeg) * Math.PI) / 180;
      car.rotation.set(0, rad, 0);
      const { w: extW, h: extH } = bakeExteriorSize();
      const cz = orbitSpriteBake ? ORBIT_CHASE_ZOOM : chasePreset.zoom;
      setupOrthoCam(chaseOrtho, extW / extH, cz);
      _chaseOffset.subVectors(chasePreset.pos, chasePreset.target);
      if (Math.abs(pitchDeg) > 1e-6) {
        _chaseOffset.applyAxisAngle(_chaseAxis, (-pitchDeg * Math.PI) / 180);
      }
      chaseOrtho.position.copy(chasePreset.target).add(_chaseOffset);
      chaseOrtho.lookAt(chasePreset.target);
      bakeRendererSetSize(extW, extH);
      bakeRenderer.clear();
      bakeRenderer.render(bakeScene, chaseOrtho);
      return pixelSnapDataUrl(bakeRenderer.domElement, extW, extH);
    }

    function renderCockpitFrame() {
      setBakeGround(false);
      const car = ensureCockpitCar();
      if (exteriorCar) exteriorCar.visible = false;
      car.visible = true;
      car.rotation.set(0, 0, 0);
      cockPersp.aspect = COCKPIT_SPRITE_W / COCKPIT_SPRITE_H;
      cockPersp.updateProjectionMatrix();
      cockPersp.position.copy(garage.driverEyePos);
      cockPersp.lookAt(garage.driverLookTarget);
      bakeRendererSetSize(COCKPIT_SPRITE_W, COCKPIT_SPRITE_H);
      bakeRenderer.clear();
      bakeRenderer.render(bakeScene, cockPersp);
      return pixelSnapDataUrl(bakeRenderer.domElement, COCKPIT_SPRITE_W, COCKPIT_SPRITE_H);
    }

    function bakeRendererSetSize(w, h) {
      bakeRenderer.setSize(w, h);
    }

    function buildBank() {
      if (baking) return false;
      baking = true;
      const angleAssign = opts.getAngleAssign && opts.getAngleAssign();
      if (!angleAssign) {
        baking = false;
        return false;
      }
      Object.keys(bank).forEach((k) => delete bank[k]);
      const pitchAssign = opts.getPitchAssign && opts.getPitchAssign();
      for (const key of Object.keys(angleAssign)) {
        const v = angleAssign[key];
        if (!v || typeof v.deg !== 'number') continue;
        try {
          bank[key] = renderExteriorFrame(v.deg, 0);
          if (pitchAssign) {
            for (const pk of Object.keys(pitchAssign)) {
              const pv = pitchAssign[pk];
              if (!pv || typeof pv.pitch !== 'number' || Math.abs(pv.pitch) < 1e-6) continue;
              bank[`${key}_${pk}`] = renderExteriorFrame(v.deg, pv.pitch);
            }
          }
        } catch (e) {
          console.warn('bake fail', key, e);
        }
      }
      try {
        bank.cockpit = renderCockpitFrame();
      } catch (e) {
        console.warn('cockpit bake fail', e);
      }
      if (exteriorCar) exteriorCar.visible = mode === MODES.FULL3D;
      if (cockpitCar) cockpitCar.visible = false;
      const ext = Object.keys(bank).filter((k) => /^c\d{2}$/.test(k)).length;
      const need = Math.min(40, Math.max(20, Object.keys(angleAssign).length - 2));
      bankReady = ext >= need && !!bank.cockpit;
      baking = false;
      if (bankReady && typeof opts.onBankReady === 'function') opts.onBankReady(bank);
      return bankReady;
    }

    const _worldEye = new THREE.Vector3();
    const _worldTgt = new THREE.Vector3();

    function applyFirstPersonCamera(camera) {
      if (mode !== MODES.FULL3D || !meshRoot || !camera) return false;
      syncMeshFromCar(opts._lastCar);
      _worldEye.copy(garage.driverEyePos).applyMatrix4(meshRoot.matrixWorld);
      _worldTgt.copy(garage.driverLookTarget).applyMatrix4(meshRoot.matrixWorld);
      camera.position.copy(_worldEye);
      camera.lookAt(_worldTgt);
      return true;
    }

    function syncMeshFromCar(car) {
      if (car) opts._lastCar = car;
      if (!car || !car.pos || !meshRoot) return;
      const yaw = Math.atan2(car.fwd.x, -car.fwd.z);
      meshRoot.position.copy(car.pos);
      meshRoot.position.y = car.pos.y + 0.02;
      meshRoot.rotation.set(0, yaw, 0);
      const steer = car.steer || 0;
      if (typeof garage.applySteeringIk === 'function') {
        garage.applySteeringIk(meshRoot, steer);
      } else if (typeof garage.applySteerAngleToRoot === 'function') {
        garage.applySteerAngleToRoot(meshRoot, steer);
      } else {
        meshRoot.traverse((o) => {
          if (o.userData && o.userData.steerPivot && o.userData.steerAxle === 'front') {
            o.rotation.y = steer * 0.35;
          }
        });
      }
    }

    function syncLiveVisibility(viewMode) {
      if (!meshRoot) return;
      garage.setCarBakeView(meshRoot, viewMode === 0 ? 'cockpit' : 'exterior');
    }

    function update(car, viewMode, camera, hooks) {
      syncLiveVisibility(viewMode);
      if (mode === MODES.FULL3D) {
        meshRoot.visible = viewMode !== 2;
        updateFull3d(car);
        return;
      }
      meshRoot.visible = false;
    }

    function updateFull3d(car) {
      syncMeshFromCar(car);
    }

    function setMode(next) {
      const m = next === MODES.IMAGES ? MODES.IMAGES : MODES.FULL3D;
      if (m === mode) return mode;
      mode = m;
      meshRoot.visible = m === MODES.FULL3D;
      if (m === MODES.IMAGES) buildBank();
      return mode;
    }

    if (!useBlue && global.THREE.GLTFLoader) {
      const url = (global.SPVPixelGarageCatalog && global.SPVPixelGarageCatalog.FINISHED_DRIVE_GLB
        && global.SPVPixelGarageCatalog.FINISHED_DRIVE_GLB.wrcHatch) || 'blender_bases/SM_Hatchback_Fixed.glb';
      new global.THREE.GLTFLoader().load(url, (gltf) => {
        const holder = new THREE.Group();
        holder.name = 'SM_Hatchback_Fixed';
        holder.add(gltf.scene);
        fitFinished(holder);
        finishedTemplate = holder;
        remeshFromBuilder();
      });
    }

    if (!opts.probeOnly) setTimeout(() => buildBank(), 50);

    function remeshFromBuilder() {
      scene.remove(meshRoot);
      meshRoot = rootForDrive();
      meshRoot.visible = mode === MODES.FULL3D;
      scene.add(meshRoot);
      exteriorCar = null;
      cockpitCar = null;
      buildBank();
    }

    return {
      group: meshRoot,
      mesh: meshRoot,
      update,
      setMode,
      getMode: () => mode,
      getBank: () => bank,
      getBuildState: () => garage.getBuildState(),
      loadBuildState: (patch) => {
        garage.applyBuildState(patch);
        remeshFromBuilder();
      },
      loadArchetype: (arch) => {
        garage.loadArchetype(arch);
        remeshFromBuilder();
      },
      usesPixelPass: () => mode === MODES.FULL3D,
      rebuildBank: buildBank,
      bankReady: () => bankReady,
      ready: () => true,
      applyFirstPersonCamera,
      bakeDirectChase: (deg, pitchDeg) => renderExteriorFrame(deg == null ? 0 : deg, pitchDeg),
      bakeDirectTop: (deg) => renderTopFrame(deg == null ? 0 : deg),
      bakeDirectCockpit: () => renderCockpitFrame(),
      MODES,
    };
  }

  function createProbeRig() {
    const THREE = global.THREE;
    const scene = new THREE.Scene();
    return create(scene, { probeOnly: true, mode: MODES.IMAGES });
  }

  function normDeg(d) {
    return ((d % 360) + 360) % 360;
  }

  function snapStepDeg(deg, step) {
    return normDeg(Math.round(deg / step) * step);
  }

  function snapPitchDeg(deg) {
    return Math.max(PITCH_MIN_DEG, Math.min(PITCH_MAX_DEG, Math.round(deg / PITCH_STEP_DEG) * PITCH_STEP_DEG));
  }

  function pitchKeyFromDeg(p) {
    const n = Math.round(p * 10);
    if (n === 0) return '';
    return n < 0 ? `e_m${String(-n).padStart(4, '0')}` : `e_p${String(n).padStart(4, '0')}`;
  }

  /** Car pie vs camera: yaw/pitch in car horizontal frame (0° rear toward camera behind). */
  function compassAnglesFromAnchors(carPos, carFwd, carRight, carUp, cameraPos, cameraFwd, pitchOffsetDeg) {
    const V3 = global.THREE.Vector3;
    const dirToCam = new V3().subVectors(cameraPos, carPos);
    const camFwd = cameraFwd ? cameraFwd.clone() : new V3().copy(dirToCam).normalize();
    dirToCam.addScaledVector(carUp, -dirToCam.dot(carUp));
    camFwd.addScaledVector(carUp, -camFwd.dot(carUp));
    if (dirToCam.lengthSq() > 1e-8) dirToCam.normalize();
    if (camFwd.lengthSq() > 1e-8) camFwd.normalize();
    const blend = dirToCam.lengthSq() > 1e-8 ? dirToCam.clone().lerp(camFwd, 0.35).normalize() : camFwd;
    const x = blend.dot(carRight);
    const z = blend.dot(carFwd);
    const yaw = normDeg((Math.atan2(x, z) * 180) / Math.PI + 180);
    const horiz = Math.sqrt(blend.x * blend.x + blend.z * blend.z) || 1e-6;
    const pitch = snapPitchDeg(
      (Math.atan2(blend.dot(carUp), horiz) * 180) / Math.PI + (pitchOffsetDeg || 0)
    );
    return { yaw, pitch };
  }

  function angDiff(a, b) {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  }

  function resolveChaseBankKey(yawDeg, pitchDeg, angleAssign, bank) {
    const faces = Object.keys(angleAssign).filter((k) => /^c\d{2}$/.test(k)).length >= 40 ? CHASE_SLOT_COUNT : 24;
    const step = 360 / faces;
    const snapped = normDeg(Math.round(yawDeg / step) * step);
    let bestKey = null;
    let bestD = Infinity;
    for (const key of Object.keys(angleAssign)) {
      if (!/^c\d{2}$/.test(key)) continue;
      const v = angleAssign[key];
      if (!v || typeof v.deg !== 'number') continue;
      const d = angDiff(v.deg, snapped);
      if (d < bestD) {
        bestD = d;
        bestKey = key;
      }
    }
    if (!bestKey) return null;
    const pk = pitchKeyFromDeg(pitchDeg);
    const composite = pk ? `${bestKey}_${pk}` : bestKey;
    if (bank && bank[composite]) return { key: bestKey, pitchKey: pk, bankKey: composite, flip: false };
    if (bank && bank[bestKey]) return { key: bestKey, pitchKey: '', bankKey: bestKey, flip: false };
    const v = angleAssign[bestKey];
    const flip = !!(v && v.mirror);
    return { key: bestKey, pitchKey: pk, bankKey: composite, flip };
  }

  global.SPVV3ProcCar = {
    create,
    createProbeRig,
    MODES,
    CHASE_STEP_DEG,
    CHASE_SLOT_COUNT,
    PITCH_STEP_DEG,
    PITCH_MIN_DEG,
    PITCH_MAX_DEG,
    COCKPIT_BAKE_FOV,
    COCKPIT_SPRITE_W,
    COCKPIT_SPRITE_H,
    ORBIT_EXTERIOR_W,
    ORBIT_EXTERIOR_H,
    snapStepDeg,
    snapPitchDeg,
    pitchKeyFromDeg,
    compassAnglesFromAnchors,
    resolveChaseBankKey,
  };
})(typeof window !== 'undefined' ? window : globalThis);