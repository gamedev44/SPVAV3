/**
 * Lightweight procedural-car scene editor (enclose-studio gizmo + fly cam).
 * First-class: selection, gizmo TRS, duplicate, fly/orbit camera, JSON scene document.
 */
(function (global) {
  'use strict';

  const HISTORY_MAX = 10;

  function mount(ctx) {
    const { THREE, scene, camera, canvas, garage, getCar, remesh, setStatus } = ctx;
    const undoStack = [];
    const redoStack = [];

    function captureEditorSnapshot() {
      const s = garage.state;
      exportCameraView();
      return JSON.stringify({
        partTransforms: s.partTransforms || {},
        partClones: s.partClones || [],
        removedPartIds: s.removedPartIds || [],
        cameraView: s.cameraView || null,
        primaryColor: s.primaryColor,
        secondaryColor: s.secondaryColor,
        accentColor: s.accentColor,
      });
    }

    function restoreEditorSnapshot(json) {
      const snap = JSON.parse(json);
      const s = garage.state;
      s.partTransforms = snap.partTransforms || {};
      s.partClones = snap.partClones || [];
      s.removedPartIds = snap.removedPartIds || [];
      s.cameraView = snap.cameraView || null;
      if (snap.primaryColor) s.primaryColor = snap.primaryColor;
      if (snap.secondaryColor) s.secondaryColor = snap.secondaryColor;
      if (snap.accentColor) s.accentColor = snap.accentColor;
      remesh();
      if (snap.cameraView) importCameraView(snap.cameraView);
      refreshPartList();
      updateUndoButtons();
    }

    function pushUndo() {
      undoStack.push(captureEditorSnapshot());
      if (undoStack.length > HISTORY_MAX) undoStack.shift();
      redoStack.length = 0;
      updateUndoButtons();
    }

    function undo() {
      if (undoStack.length < 1) return;
      redoStack.push(captureEditorSnapshot());
      restoreEditorSnapshot(undoStack.pop());
      setStatus && setStatus('Undo');
    }

    function redo() {
      if (redoStack.length < 1) return;
      undoStack.push(captureEditorSnapshot());
      restoreEditorSnapshot(redoStack.pop());
      setStatus && setStatus('Redo');
    }

    function updateUndoButtons() {
      if (ctx.onHistoryChange) {
        ctx.onHistoryChange({
          canUndo: undoStack.length > 0,
          canRedo: redoStack.length > 0,
        });
      }
    }

    function refreshPartList() {
      const root = getCar();
      const listEl = ctx.partListEl;
      if (!listEl || !root) return;
      const removed = new Set(garage.state.removedPartIds || []);
      const items = [];
      root.traverse((o) => {
        if (!o.isMesh || !o.userData.v3PartId || o.userData.v3Pickable === false) return;
        if (removed.has(o.userData.v3PartId)) return;
        items.push({ id: o.userData.v3PartId, mesh: o });
      });
      items.sort((a, b) => a.id.localeCompare(b.id));
      const selId = selected && selected.userData.v3PartId;
      listEl.innerHTML = '';
      items.forEach(({ id, mesh }) => {
        const li = document.createElement('li');
        li.textContent = id;
        if (id === selId) li.className = 'on';
        li.onclick = () => highlight(mesh);
        listEl.appendChild(li);
      });
      if (ctx.selectedPartEl) {
        ctx.selectedPartEl.textContent = selId ? `Selected: ${selId}` : 'No part selected';
      }
    }

    ctx.pushUndoSnapshot = pushUndo;
    if (!THREE.TransformControls) {
      setStatus && setStatus('TransformControls missing — load three/examples TransformControls.js');
      return null;
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const held = Object.create(null);
    let flyMode = false;
    let flySpeed = 6;
    let orbitDrag = false;
    let lookDrag = false;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let gizmoDrag = false;
    let selected = null;
    let selectEmissive = null;

    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const orbit = { yaw: 0.55, pitch: 0.35, dist: 6.2, focus: new THREE.Vector3(0, 0.42, 0) };

    const gizmo = new THREE.TransformControls(camera, canvas);
    gizmo.setSpace('world');
    if (gizmo._gizmo && gizmo._gizmo.updateMatrixWorld) {
      const gz = gizmo._gizmo;
      const origUpdate = gz.updateMatrixWorld;
      const worldIdentity = new THREE.Quaternion();
      gz.updateMatrixWorld = function (force) {
        origUpdate.call(this, force);
        const useLocal = this.mode === 'scale' || this.space === 'local';
        const q = useLocal ? this.worldQuaternion : worldIdentity;
        if (!q) return;
        ['translate', 'rotate'].forEach((mode) => {
          if (this.gizmo[mode]) this.gizmo[mode].quaternion.copy(q);
          if (this.helper[mode]) this.helper[mode].quaternion.copy(q);
        });
        if (this.gizmo.scale && this.worldQuaternion) {
          this.gizmo.scale.quaternion.copy(this.worldQuaternion);
          this.helper.scale.quaternion.copy(this.worldQuaternion);
        }
        THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
      };
    }
    scene.add(gizmo);

    gizmo.addEventListener('dragging-changed', (ev) => {
      if (ev.value) pushUndo();
      gizmoDrag = ev.value;
    });
    gizmo.addEventListener('objectChange', () => {
      if (!gizmo.object) return;
      const pid = gizmo.object.userData.v3PartId;
      const car = getCar();
      if (garage.afterGizmoTransform) garage.afterGizmoTransform(gizmo.object, car);
      else garage.capturePartTransform(gizmo.object);
      if (garage.isWingStrutPartId && garage.isWingStrutPartId(pid) && ctx.onWingStrutSlidersReset) {
        ctx.onWingStrutSlidersReset();
      }
    });

    function syncOrbitFromCamera() {
      const off = camera.position.clone().sub(orbit.focus);
      orbit.dist = off.length() || orbit.dist;
      orbit.yaw = Math.atan2(off.x, off.z);
      orbit.pitch = Math.asin(Math.max(-1, Math.min(1, off.y / orbit.dist)));
    }

    function applyOrbitCamera() {
      const cp = Math.cos(orbit.pitch);
      const sp = Math.sin(orbit.pitch);
      const cy = Math.cos(orbit.yaw);
      const sy = Math.sin(orbit.yaw);
      camera.position.set(
        orbit.focus.x + orbit.dist * cp * sy,
        orbit.focus.y + orbit.dist * sp,
        orbit.focus.z + orbit.dist * cp * cy
      );
      camera.lookAt(orbit.focus);
    }

    function exportCameraView() {
      garage.state.cameraView = flyMode
        ? {
            mode: 'fly',
            position: camera.position.toArray(),
            quaternion: camera.quaternion.toArray(),
            flySpeed,
          }
        : {
            mode: 'orbit',
            yaw: orbit.yaw,
            pitch: orbit.pitch,
            dist: orbit.dist,
            focus: orbit.focus.toArray(),
          };
    }

    function importCameraView(cv) {
      if (!cv) return;
      if (cv.mode === 'fly') {
        flyMode = true;
        if (cv.position) camera.position.fromArray(cv.position);
        if (cv.quaternion) camera.quaternion.fromArray(cv.quaternion);
        if (cv.flySpeed) flySpeed = cv.flySpeed;
      } else {
        flyMode = false;
        if (cv.yaw != null) orbit.yaw = cv.yaw;
        if (cv.pitch != null) orbit.pitch = cv.pitch;
        if (cv.dist != null) orbit.dist = cv.dist;
        if (cv.focus) orbit.focus.fromArray(cv.focus);
        applyOrbitCamera();
      }
      ctx.onFlyModeChange && ctx.onFlyModeChange(flyMode);
    }

    function clearHighlight() {
      if (!selected || !selected.material) return;
      if (selectEmissive != null && selected.material.emissive) {
        selected.material.emissive.copy(selectEmissive);
      }
      selected = null;
      selectEmissive = null;
    }

    function highlight(mesh) {
      clearHighlight();
      selected = mesh;
      if (mesh.material && mesh.material.emissive) {
        selectEmissive = mesh.material.emissive.clone();
        mesh.material.emissive.setHex(0x224488);
      }
      const car = getCar();
      const gizmoTarget = (garage.resolveGizmoTarget && car)
        ? garage.resolveGizmoTarget(car, mesh) || mesh
        : mesh;
      gizmo.attach(gizmoTarget);
      const pid = mesh.userData.v3PartId || '(mesh)';
      setStatus && setStatus(`Selected: ${pid}`);
      ctx.onSelect && ctx.onSelect(mesh);
      refreshPartList();
    }

    function deselect() {
      clearHighlight();
      gizmo.detach();
      setStatus && setStatus('');
      refreshPartList();
    }

    function removeSelected() {
      if (!selected || !selected.userData.v3PartId) {
        setStatus && setStatus('Select a part to remove.');
        return;
      }
      pushUndo();
      const pid = selected.userData.v3PartId;
      garage.removePartById(pid);
      deselect();
      remesh();
      refreshPartList();
      setStatus && setStatus(`Removed ${pid}`);
    }

    function pickMeshes() {
      const car = getCar();
      if (!car) return [];
      const list = [];
      car.traverse((o) => {
        if (o.isMesh && o.userData.v3Pickable !== false && o.visible) list.push(o);
      });
      return list;
    }

    function pickAt(ev) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickMeshes(), false);
      if (!hits.length) return null;
      let best = hits[0];
      const d0 = hits[0].distance;
      for (let i = 1; i < hits.length; i++) {
        const h = hits[i];
        if (h.distance > d0 + 0.03) break;
        const geo = h.object.geometry;
        const bgeo = best.object.geometry;
        if (!geo || !bgeo) continue;
        if (!geo.boundingBox) geo.computeBoundingBox();
        if (!bgeo.boundingBox) bgeo.computeBoundingBox();
        const bb = geo.boundingBox;
        const bbb = bgeo.boundingBox;
        if (!bb || !bbb) continue;
        const vol = (bb.max.x - bb.min.x) * (bb.max.y - bb.min.y) * (bb.max.z - bb.min.z);
        const bvol = (bbb.max.x - bbb.min.x) * (bbb.max.y - bbb.min.y) * (bbb.max.z - bbb.min.z);
        if (vol < bvol * 0.85) best = h;
      }
      return best.object;
    }

    function toggleFly() {
      flyMode = !flyMode;
      if (!flyMode) {
        syncOrbitFromCamera();
        applyOrbitCamera();
      }
      ctx.onFlyModeChange && ctx.onFlyModeChange(flyMode);
      setStatus && setStatus(flyMode ? 'Fly cam — WASD+Q/E, RMB look, wheel = speed' : 'Orbit cam — drag to orbit, wheel zoom');
    }

    function duplicateSelected() {
      if (!selected) {
        setStatus && setStatus('Select a part first (click mesh).');
        return;
      }
      pushUndo();
      const id = garage.registerPartClone(selected);
      if (!id) return;
      remesh();
      const car = getCar();
      const mesh = garage.findMeshByPartId(car, id);
      if (mesh) highlight(mesh);
      refreshPartList();
      setStatus && setStatus(`Duplicated → ${id}`);
    }

    syncOrbitFromCamera();

    canvas.addEventListener('pointerdown', (ev) => {
      if (gizmoDrag) return;
      if (ev.button === 2) {
        lookDrag = true;
        lastX = ev.clientX;
        lastY = ev.clientY;
        return;
      }
      if (ev.button !== 0) return;
      downX = ev.clientX;
      downY = ev.clientY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      orbitDrag = false;
      if (!flyMode) canvas.setPointerCapture(ev.pointerId);
    });

    canvas.addEventListener('pointerup', (ev) => {
      if (ev.button === 0 && !flyMode && !orbitDrag && !gizmoDrag) {
        const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
        if (dist < 6) {
          const hit = pickAt(ev);
          if (hit) highlight(hit);
          else deselect();
        }
      }
      orbitDrag = false;
      lookDrag = false;
      try { canvas.releasePointerCapture(ev.pointerId); } catch (_) { /* noop */ }
    });

    canvas.addEventListener('pointermove', (ev) => {
      if (gizmoDrag) return;
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (lookDrag || (flyMode && ev.buttons & 2)) {
        euler.setFromQuaternion(camera.quaternion);
        euler.y -= dx * 0.004;
        euler.x -= dy * 0.004;
        euler.x = Math.max(-1.52, Math.min(1.52, euler.x));
        camera.quaternion.setFromEuler(euler);
        return;
      }
      if (!flyMode && (ev.buttons & 1)) {
        if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 5) orbitDrag = true;
        if (orbitDrag) {
          orbit.yaw -= dx * 0.008;
          orbit.pitch += dy * 0.008;
          orbit.pitch = Math.max(-0.5, Math.min(1.1, orbit.pitch));
          applyOrbitCamera();
        }
      }
    });

    canvas.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      if (flyMode) {
        flySpeed = Math.min(24, Math.max(1, flySpeed * (ev.deltaY > 0 ? 0.9 : 1.1)));
        return;
      }
      orbit.dist *= ev.deltaY > 0 ? 1.04 : 0.96;
      orbit.dist = Math.max(4.2, Math.min(14, orbit.dist));
      applyOrbitCamera();
    }, { passive: false });

    canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

    window.addEventListener('keydown', (ev) => {
      const k = ev.key.toLowerCase();
      if (k === 'f' && !ev.ctrlKey && !ev.metaKey) {
        toggleFly();
        ev.preventDefault();
        return;
      }
      if (k === 'g') { gizmo.setMode('translate'); ev.preventDefault(); }
      if (k === 'r' && !ev.ctrlKey) { gizmo.setMode('rotate'); ev.preventDefault(); }
      if (k === 't') { gizmo.setMode('scale'); ev.preventDefault(); }
      if (k === 'd' && (ev.ctrlKey || ev.metaKey)) {
        ev.preventDefault();
        duplicateSelected();
      }
      if ((ev.key === 'Delete' || ev.key === 'Backspace') && !ev.ctrlKey && !ev.metaKey) {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
        ev.preventDefault();
        removeSelected();
      }
      if (k === 'z' && (ev.ctrlKey || ev.metaKey) && !ev.shiftKey) {
        ev.preventDefault();
        undo();
      }
      if ((k === 'y' && (ev.ctrlKey || ev.metaKey)) || (k === 'z' && (ev.ctrlKey || ev.metaKey) && ev.shiftKey)) {
        ev.preventDefault();
        redo();
      }
      if (ev.key === 'Escape') deselect();
      if (flyMode && 'wasdqez'.includes(k)) {
        held[k] = true;
        ev.preventDefault();
      }
    });
    window.addEventListener('keyup', (ev) => {
      held[ev.key.toLowerCase()] = false;
    });

    let lastT = performance.now();
    function flyTick(now) {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (flyMode) {
        const ahead = new THREE.Vector3();
        camera.getWorldDirection(ahead);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const move = new THREE.Vector3();
        if (held.w) move.add(ahead);
        if (held.s) move.sub(ahead);
        if (held.d) move.add(right);
        if (held.a) move.sub(right);
        if (held.e || held.q) {
          const up = new THREE.Vector3(0, 1, 0);
          if (held.e) move.add(up);
          if (held.q) move.sub(up);
        }
        if (held.z) move.add(new THREE.Vector3(0, 1, 0));
        if (move.lengthSq() > 0) {
          camera.position.addScaledVector(move.normalize(), flySpeed * dt);
        }
      }
      requestAnimationFrame(flyTick);
    }
    requestAnimationFrame(flyTick);

    return {
      gizmo,
      setMode: (m) => gizmo.setMode(m),
      setSpace: (s) => gizmo.setSpace(s),
      duplicateSelected,
      removeSelected,
      undo,
      redo,
      refreshPartList,
      pushUndoSnapshot: pushUndo,
      toggleFly,
      deselect,
      reselectAfterRemesh(partId) {
        if (!partId) return;
        const car = getCar();
        const mesh = garage.findMeshByPartId(car, partId);
        if (mesh) highlight(mesh);
      },
      getSelectedPartId() {
        return selected && selected.userData.v3PartId;
      },
      exportCameraView,
      importCameraView,
      flushSceneToState() {
        exportCameraView();
        return garage.getSceneDocument();
      },
      applySceneFromState(st) {
        if (st.cameraView) importCameraView(st.cameraView);
      },
      resetOrbit(yaw, pitch, dist) {
        flyMode = false;
        orbit.yaw = yaw;
        orbit.pitch = pitch;
        orbit.dist = dist;
        applyOrbitCamera();
        ctx.onFlyModeChange && ctx.onFlyModeChange(false);
      },
      isGizmoDragging: () => gizmoDrag,
    };
  }

  /**
   * Single entry: procedural mesh factory + viewport editor session + catalog I/O.
   */
  function createSceneEditor(opts) {
    const {
      THREE,
      scene,
      camera,
      canvas,
      garage,
      catalog,
      setStatus,
      camDefault = { yaw: 0.55, pitch: 0.35, dist: 6.2 },
      onFlyModeChange,
    } = opts;

    let sceneRoot = null;
    let tools = null;

    function remeshScene() {
      const pick = tools && tools.getSelectedPartId();
      if (sceneRoot) scene.remove(sceneRoot);
      sceneRoot = garage.createCarRoot();
      if (global.SPVPixelGarageBuilder && global.SPVPixelGarageBuilder.applyViewportMeshShadows) {
        global.SPVPixelGarageBuilder.applyViewportMeshShadows(sceneRoot);
      }
      scene.add(sceneRoot);
      if (tools && pick) tools.reselectAfterRemesh(pick);
      return sceneRoot;
    }

    tools = mount({
      THREE,
      scene,
      camera,
      canvas,
      garage,
      getCar: () => sceneRoot,
      remesh: remeshScene,
      setStatus,
      onFlyModeChange,
      partListEl: opts.partListEl,
      selectedPartEl: opts.selectedPartEl,
      onHistoryChange: opts.onHistoryChange,
      onSelect: opts.onSelect,
      onWingStrutSlidersReset: opts.onWingStrutSlidersReset,
    });

    function resetCamera() {
      if (tools) tools.resetOrbit(camDefault.yaw, camDefault.pitch, camDefault.dist);
    }

    function saveScene(name) {
      if (tools) tools.flushSceneToState();
      return catalog.save(garage.state, name);
    }

    function loadScene(rec) {
      const arch = catalog.resolveArchetype(rec);
      garage.loadArchetype(arch);
      catalog.applyToState(garage.state, rec);
      garage.applySceneDocument({
        partTransforms: rec.build && rec.build.partTransforms,
        partClones: rec.build && rec.build.partClones,
        removedPartIds: rec.build && rec.build.removedPartIds,
        cameraView: rec.build && rec.build.cameraView,
      });
      if (garage.captureWingStrutBaselines) garage.captureWingStrutBaselines();
      garage.state.wingSpoilerBaseline = null;
      garage.state.wingStrutSpan = null;
      garage.state.wingBodyLength = null;
      garage.state.wingStrutHeightBase = null;
      garage.state.wingDragOffset = null;
      garage.state.wingSpoilerDragWorld = null;
      garage.state.wingStrutPins = null;
      garage.state.wingSpoilerAttachLocal = null;
      garage.state.wingStrutGeomH = null;
      garage.state.wingStrutDeckLock = null;
      remeshScene();
      if (tools) {
        tools.applySceneFromState(garage.getSceneDocument());
        tools.refreshPartList();
      }
      return rec;
    }

    function verifyAllArchetypes() {
      const archs = Object.keys(garage.PRESETS || {});
      const out = {};
      const keep = garage.state.archetype;
      archs.forEach((arch) => {
        garage.loadArchetype(arch);
        const root = garage.createCarRoot();
        out[arch] = garage.countPickableMeshes(root);
        if (sceneRoot !== root) scene.remove(root);
      });
      if (keep) garage.loadArchetype(keep);
      remeshScene();
      return out;
    }

    resetCamera();

    return {
      remeshScene,
      saveScene,
      loadScene,
      resetCamera,
      verifyAllArchetypes,
      getSceneRoot: () => sceneRoot,
      tools,
    };
  }

  global.SPVGarageSceneEditor = { createSceneEditor, mount };
  global.SPVGaragePartEditor = global.SPVGarageSceneEditor;
})(typeof window !== 'undefined' ? window : globalThis);