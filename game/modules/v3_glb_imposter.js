/**
 * GLB frame imposter. Reads car.pos / car.fwd from the existing V18 stepVehicle.
 * Does not integrate forces.
 */
(function (global) {
  'use strict';

  const YAWS = [];
  for (let i = 0; i < 24; i++) YAWS.push(i * 15);
  const PITCHES = [-25, 5, 30, 55];
  const LOOK_YAW = [-55, -45, -35, -25, -15, -5, 5, 15, 25, 35, 45, 55];
  const TOP_YAWS = [];
  for (let i = 0; i < 96; i++) TOP_YAWS.push(Math.round(i * 375) / 100);
  const LOOK_PITCH = [-12, 6];
  const BASE = 'assets/glb_frames/';
  const FX = {
    first_person: { pixelMin: 1, pixelMax: 4, zoomIn: 0.6, zoomOut: 2, posterize: 3, dither: 0.9, edge: 2, depthEdge: 1, fuse: 0.5, saturation: 1, contrast: 1, palette: 0, mode: 3 },
    third_person: { pixelMin: 6, pixelMax: 4, zoomIn: 4.2, zoomOut: 10, posterize: 6, dither: 0.8, edge: 0.45, depthEdge: 0.35, fuse: 0.55, saturation: 1, contrast: 1, palette: 0, mode: 3 },
    top_down: { pixelMin: 4, pixelMax: 2, zoomIn: 1, zoomOut: 22, posterize: 4, dither: 1.25, edge: 1.45, depthEdge: 0.45, fuse: 0.3, saturation: 2, contrast: 1.15, palette: 4, mode: 3 },
  };

  function nearest(list, value, wrap) {
    let best = list[0];
    let bestD = 1e9;
    for (let i = 0; i < list.length; i++) {
      let d = Math.abs(list[i] - value);
      if (wrap) d = Math.min(d, 360 - d);
      if (d < bestD) { bestD = d; best = list[i]; }
    }
    return best;
  }

  function signed(n, width) {
    const body = String(Math.abs(Math.round(n))).padStart(width, '0');
    return (n < 0 ? '-' : '+') + body;
  }

  function create(THREE, scene) {
    const loader = new THREE.TextureLoader();
    const cache = new Object(null);
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    plane.name = 'glbImposter';
    plane.renderOrder = 10;
    plane.frustumCulled = false;
    scene.add(plane);
    const fp = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    fp.name = 'glbCockpitImposter';
    fp.renderOrder = 20;
    fp.frustumCulled = false;

    function tex(url) {
      let t = cache[url];
      if (!t) {
        t = loader.load(url);
        t.magFilter = THREE.NearestFilter;
        t.minFilter = THREE.NearestFilter;
        t.generateMipmaps = false;
        t.wrapS = THREE.ClampToEdgeWrapping;
        t.wrapT = THREE.ClampToEdgeWrapping;
        t.premultiplyAlpha = false;
        t.anisotropy = 1;
        cache[url] = t;
      }
      return t;
    }

    function hideMeshCar() {
      const root = scene.getObjectByName('SM_Hatchback_Fixed');
      if (root) root.visible = false;
      scene.traverse((o) => {
        if (!o.userData) return;
        if (o.userData.v3Shell || o.userData.v3Finished || o.userData.v3Glass) o.visible = false;
      });
    }

    function showWorld() {
      const track = scene.getObjectByName('trackGroup');
      const obstacles = scene.getObjectByName('obstacleGroup');
      if (track) track.visible = true;
      if (obstacles) obstacles.visible = true;
    }

    function yawOf(car, camera) {
      const dx = camera.position.x - car.pos.x;
      const dz = camera.position.z - car.pos.z;
      const rx = dx * car.right.x + dz * car.right.z;
      const rz = dx * car.fwd.x + dz * car.fwd.z;
      return (Math.atan2(rx, -rz) * 180 / Math.PI + 360) % 360;
    }

    function pitchOf(car, camera) {
      const dx = camera.position.x - car.pos.x;
      const dy = camera.position.y - car.pos.y;
      const dz = camera.position.z - car.pos.z;
      const horiz = Math.hypot(dx, dz) || 0.001;
      return Math.atan2(dy, horiz) * 180 / Math.PI;
    }

    function thirdUrl(yaw, pitch) {
      const y = nearest(YAWS, yaw, true);
      const p = nearest(PITCHES, pitch);
      const yawName = y.toFixed(1).padStart(5, '0');
      return BASE + 'third_person/glb/third_yaw_' + yawName + '_pitch_' + signed(p, 3) + '.png';
    }

    function topUrl(yaw) {
      const y = nearest(TOP_YAWS, yaw, true);
      return BASE + 'top_down/glb/top_yaw_' + y.toFixed(2).padStart(6, '0') + '.png';
    }

    function cockpitUrl(steer) {
      const yaw = nearest(LOOK_YAW, steer * 55);
      const pitch = steer === 0 ? -12 : nearest(LOOK_PITCH, -8);
      return BASE + 'first_person/glb/cockpit_look_yaw_' + signed(yaw, 2) + '_pitch_' + signed(pitch, 2) + '.png';
    }

    plane.material.premultipliedAlpha = false;
    plane.material.alphaTest = 0.08;
    fp.material.premultipliedAlpha = false;
    fp.material.alphaTest = 0.08;
    if (!plane.parent) scene.add(plane);

    const rt = new THREE.WebGLRenderTarget(320, 180, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    rt.texture.generateMipmaps = false;
    const blitScene = new THREE.Scene();
    const blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const blitMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: rt.texture },
        uPoster: { value: 6 }, uDither: { value: 0.8 }, uMode: { value: 3 },
        uEdge: { value: 0.45 }, uDepth: { value: 0.35 }, uFuse: { value: 0.55 },
        uSat: { value: 1 }, uContrast: { value: 1 }, uPalette: { value: 0 },
        uTexel: { value: new THREE.Vector2(1 / 320, 1 / 180) },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
      fragmentShader: [
        'uniform sampler2D tColor; uniform float uPoster,uDither,uMode,uEdge,uDepth,uFuse,uSat,uContrast,uPalette; uniform vec2 uTexel; varying vec2 vUv;',
        'float bayer(vec2 p){ int x=int(mod(p.x,4.0)); int y=int(mod(p.y,4.0)); int i=y*4+x; float v=0.0;',
        'if(i==0)v=0.0; else if(i==1)v=8.0; else if(i==2)v=2.0; else if(i==3)v=10.0;',
        'else if(i==4)v=12.0; else if(i==5)v=4.0; else if(i==6)v=14.0; else if(i==7)v=6.0;',
        'else if(i==8)v=3.0; else if(i==9)v=11.0; else if(i==10)v=1.0; else if(i==11)v=9.0;',
        'else if(i==12)v=15.0; else if(i==13)v=7.0; else if(i==14)v=13.0; else v=5.0; return v/16.0-0.5; }',
        'float luma(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }',
        'void main(){ vec3 c=texture2D(tColor,vUv).rgb;',
        ' float e=abs(luma(c)-luma(texture2D(tColor,vUv+vec2(uTexel.x,0.0)).rgb));',
        ' e+=abs(luma(c)-luma(texture2D(tColor,vUv+vec2(0.0,uTexel.y)).rgb));',
        ' float levels=max(uPoster,2.0);',
        ' if(uMode>2.5 && uMode<3.5) levels=max(2.0, levels*(1.0-uFuse*0.65));',
        ' vec3 mid=vec3(0.5); c=(c-mid)*uContrast+mid; float l=luma(c); c=mix(vec3(l), c, uSat);',
        ' float step=1.0/max(levels-1.0,1.0);',
        ' float n=bayer(gl_FragCoord.xy);',
        ' vec3 q=floor((clamp(c+n*step*uDither,0.0,1.0))/step+0.5)*step;',
        ' if(uPalette>1.5){ float s=1.0/uPalette; q=floor(q/s+0.5)*s; }',
        ' if(uMode>2.5 && uMode<3.5) q=mix(q, vec3(0.02), uFuse);',
        ' q=mix(q, vec3(0.0), clamp(e*(uEdge+uDepth),0.0,1.0)); gl_FragColor=vec4(q,1.0); }',
      ].join('\n'),
    });
    blitScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMat));
    const overlay = new THREE.Scene();
    const overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: false, alphaTest: 0.08 })
    );
    card.frustumCulled = false;
    overlay.add(card);

    function profileFor(viewMode) {
      if (viewMode === 0) return FX.first_person;
      if (viewMode === 2) return FX.top_down;
      return FX.third_person;
    }

    function pixelSize(profile, dist) {
      const span = Math.max(0.001, profile.zoomOut - profile.zoomIn);
      const t = Math.min(1, Math.max(0, (dist - profile.zoomIn) / span));
      return Math.max(1, Math.round(profile.pixelMin + (profile.pixelMax - profile.pixelMin) * t));
    }

    function sync(opts) {
      const car = opts.car;
      const camera = opts.camera;
      const viewMode = opts.viewMode;
      if (!car || !camera) return;
      hideMeshCar();
      showWorld();
      if (viewMode === 0) {
        plane.visible = false;
        fp.visible = false;
        if (fp.parent) fp.parent.remove(fp);
        return;
      }
      if (fp.parent) fp.parent.remove(fp);
      const yaw = yawOf(car, camera);
      const dist = camera.position.distanceTo(car.pos);
      const url = viewMode === 2 ? topUrl(yaw) : thirdUrl(yaw, pitchOf(car, camera));
      plane.visible = true;
      fp.visible = false;
      plane.material.map = tex(url);
      plane.material.needsUpdate = true;
      plane.position.copy(car.pos).addScaledVector(car.up, 0.75);
      plane.lookAt(camera.position);
      plane.scale.set(2.5 * (1536 / 896), 2.5, 1);
    }

    function render(renderer, scene, camera, viewMode, car) {
      sync({ car, camera, viewMode });
      const prev = renderer.autoClear;
      renderer.autoClear = true;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.autoClear = prev;
    }

    return { sync, render, fx: FX };
  }

  global.SPVGlbImposter = { create };
})(typeof window !== 'undefined' ? window : globalThis);
