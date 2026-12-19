/**
 * Reference-style turntable disc + procedural car preview (garage HUD).
 */
(function (global) {
  'use strict';

  function checkerTexture(THREE) {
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
    tex.repeat.set(4, 4);
    return tex;
  }

  function create(canvasEl) {
    const THREE = global.THREE;
    if (!canvasEl || !global.SPVPixelGarageBuilder) return null;
    const W = canvasEl.width || 128;
    const H = canvasEl.height || 112;
    const garage = global.SPVPixelGarageBuilder.factory(THREE);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x151729);
    scene.add(new THREE.AmbientLight(0x8899bb, 1.55));
    const dir = new THREE.DirectionalLight(0xfff6e0, 2.0);
    dir.position.set(4.5, 7, 4);
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rim.position.set(-4, 3, -4.5);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.45, 0.08, 32),
      new THREE.MeshPhongMaterial({ map: checkerTexture(THREE), shininess: 8 })
    );
    floor.position.y = -0.04;
    scene.add(floor);

    let car = garage.createCarRoot();
    scene.add(car);
    const discQuery = new URLSearchParams(global.location ? global.location.search : '');
    const discBlue = discQuery.get('car') === 'blue' || discQuery.get('car') === 'groupB';
    if (!discBlue && global.THREE.GLTFLoader) {
      const url = (global.SPVPixelGarageCatalog && global.SPVPixelGarageCatalog.FINISHED_DRIVE_GLB
        && global.SPVPixelGarageCatalog.FINISHED_DRIVE_GLB.wrcHatch) || 'blender_bases/SM_Hatchback_Fixed.glb';
      new global.THREE.GLTFLoader().load(url, (gltf) => {
        scene.remove(car);
        car = gltf.scene;
        car.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        const box = new THREE.Box3().setFromObject(car);
        const size = new THREE.Vector3();
        box.getSize(size);
        const span = Math.max(size.x, size.z, 0.001);
        car.scale.multiplyScalar(2.35 / span);
        car.updateMatrixWorld(true);
        const fitted = new THREE.Box3().setFromObject(car);
        car.position.x -= (fitted.min.x + fitted.max.x) * 0.5;
        car.position.z -= (fitted.min.z + fitted.max.z) * 0.5;
        car.position.y -= fitted.min.y;
        scene.add(car);
      });
    }

    const aspect = W / H;
    const frustumSize = 2.6;
    const cam = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2.2,
      -frustumSize / 2.2,
      0.1,
      30
    );
    cam.position.set(3.0, 2.0, 3.0);
    cam.lookAt(0, 0.42, 0);
    cam.zoom = 1.05;
    cam.updateProjectionMatrix();

    const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, alpha: true });
    renderer.setSize(W, H, false);
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x151729, 1);

    let autoSpin = true;
    let targetYaw = 0;
    let spinY = 0;
    let last = performance.now();

    function setAngleDeg(deg) {
      targetYaw = ((deg % 360) + 360) % 360;
    }

    function setAutoSpin(on) {
      autoSpin = !!on;
    }

    function tick() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (autoSpin) spinY += dt * 0.55;
      else {
        const tgt = THREE.MathUtils.degToRad(targetYaw);
        spinY += (tgt - spinY) * (1 - Math.exp(-8 * dt));
      }
      car.rotation.y = spinY;
      renderer.render(scene, cam);
    }

    function start() {
      function loop() {
        tick();
        requestAnimationFrame(loop);
      }
      loop();
    }

    start();
    return { setAngleDeg, setAutoSpin, tick };
  }

  global.SPVV3GarageDisc = { create };
})(typeof window !== 'undefined' ? window : globalThis);