/**
 * V3 — low-res render target + nearest upscale (pixelation pass).
 */
(function (global) {
  'use strict';

  function create(renderer, w, h) {
    const THREE = global.THREE;
    w = w || 480;
    h = h || 270;
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    const quadScene = new THREE.Scene();
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadMat = new THREE.MeshBasicMaterial({ map: rt.texture, depthTest: false, depthWrite: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadMat);
    quadScene.add(quad);

    function render(scene, camera) {
      renderer.setRenderTarget(rt);
      renderer.setClearColor(0x151729, 1);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(quadScene, quadCam);
    }

    return { render, rt };
  }

  global.SPVV3PixelPass = { create };
})(typeof window !== 'undefined' ? window : globalThis);