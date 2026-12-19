(function (global) {
'use strict';

/**
 * Viewport shadow + key/rim rig — locked to agent-tools/v3_car_3d_viewer.html.
 * Install once per scene/renderer; call applyViewportMeshShadows after every car remesh.
 */
function installViewportShadowRig(THREE, scene, renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene.add(new THREE.AmbientLight(0x8899bb, 1.55));
  const key = new THREE.DirectionalLight(0xfff6e0, 2.0);
  key.position.set(4.5, 7, 4);
  key.castShadow = true;
  const sd = 11;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.4;
  key.shadow.camera.far = 22;
  key.shadow.camera.left = -sd;
  key.shadow.camera.right = sd;
  key.shadow.camera.top = sd;
  key.shadow.camera.bottom = -sd;
  key.shadow.bias = -0.0004;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x38bdf8, 0.85);
  rim.position.set(-4, 3, -4.5);
  scene.add(rim);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.ShadowMaterial({ opacity: 0.5, color: 0x000000 }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  return { key, rim, shadowPlane };
}

function applyViewportMeshShadows(object3d) {
  if (!object3d) return;
  object3d.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    // Tires: cast onto ground only — no receive (flare shadow acne through tread)
    o.receiveShadow = !o.userData.v3Tire;
  });
}

function factory(THREE) {
  const slicePlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
const LIVERIES = {
      rallyBlue:     { primary: '#1e40af', secondary: '#facc15', accent: '#ef4444' },
      classicRed:    { primary: '#dc2626', secondary: '#f8fafc', accent: '#facc15' },
      martini:       { primary: '#f1f5f9', secondary: '#0284c7', accent: '#dc2626' },
      gulf:          { primary: '#38bdf8', secondary: '#f97316', accent: '#0f172a' },
      papayaF1:      { primary: '#f97316', secondary: '#1e293b', accent: '#38bdf8' },
      rossoF1:       { primary: '#b91c1c', secondary: '#111827', accent: '#facc15' },
      forestSafari:  { primary: '#166534', secondary: '#d6d3d1', accent: '#f59e0b' },
      carbonStealth: { primary: '#1e293b', secondary: '#0f172a', accent: '#22d3ee' }
    };

    const PRESETS = {
        groupB: {
        archetype: 'groupB',
        livery: 'rallyBlue',
        steerDriveMode: 'front',
        bodyLength: 2.25,
        bodyWidth: 0.96,
        wheelbase: 1.42,
        rideHeight: 0.24,
        fenderWidth: 0.14,
        cabinHeight: 0.44,
        hoodSlope: 0.18,
        wingSize: 1.0,
        wheelRadius: 0.25,
        tireWidth: 0.19
      },
      wrcHatch: {
        archetype: 'wrcHatch',
        livery: 'classicRed',
        bodyLength: 2.08,
        bodyWidth: 0.98,
        wheelbase: 1.38,
        rideHeight: 0.22,
        fenderWidth: 0.15,
        cabinHeight: 0.48,
        hoodSlope: 0.24,
        wingSize: 1.25,
        wheelRadius: 0.24,
        tireWidth: 0.19,
        steerDriveMode: 'front',
      },
      wedgeCoupe: {
        archetype: 'wedgeCoupe',
        livery: 'martini',
        bodyLength: 2.20,
        bodyWidth: 0.92,
        wheelbase: 1.36,
        rideHeight: 0.21,
        fenderWidth: 0.10,
        cabinHeight: 0.36,
        hoodSlope: 0.34,
        wingSize: 0.85,
        wheelRadius: 0.23,
        tireWidth: 0.17,
        steerDriveMode: 'front',
      },
      dakarRaid: {
        archetype: 'dakarRaid',
        livery: 'forestSafari',
        bodyLength: 2.32,
        bodyWidth: 1.02,
        wheelbase: 1.50,
        rideHeight: 0.40,
        fenderWidth: 0.16,
        cabinHeight: 0.50,
        hoodSlope: 0.14,
        wingSize: 0.60,
        wheelRadius: 0.33,
        tireWidth: 0.24,
        steerDriveMode: 'front',
      },
      f1GP: {
        archetype: 'f1GP',
        livery: 'papayaF1',
        bodyLength: 2.75,
        bodyWidth: 0.62,
        wheelbase: 1.82,
        rideHeight: 0.12,
        fenderWidth: 0.24, // acts as sidepod width for F1
        cabinHeight: 0.30,
        hoodSlope: 0.28,
        wingSize: 1.05,
        wheelRadius: 0.24,
        tireWidth: 0.25,
        steerDriveMode: 'front',
      }
    };

    const BODY_DIM_SLIDER_DEFS = [
      { key: 'lowerBodyLength', label: 'Lower body length', tier: 'lower', axis: 'length', min: 1.8, max: 3.0, step: 0.02 },
      { key: 'lowerBodyWidth',  label: 'Lower body width',  tier: 'lower', axis: 'width',  min: 0.5, max: 1.25, step: 0.02 },
      { key: 'upperBodyLength', label: 'Upper body length', tier: 'upper', axis: 'length', min: 1.8, max: 3.0, step: 0.02 },
      { key: 'upperBodyWidth',  label: 'Upper body width',  tier: 'upper', axis: 'width',  min: 0.5, max: 1.25, step: 0.02 },
    ];

    const GEOM_SLIDER_DEFS = [
      { key: 'wheelbase',   label: 'Wheelbase',    min: 1.1, max: 2.1, step: 0.02 },
      { key: 'rideHeight',  label: 'Ride Height',  min: 0.08, max: 0.48, step: 0.01 },
      { key: 'fenderWidth', label: 'Flare / Sidepod', min: 0.04, max: 0.30, step: 0.01 },
      { key: 'cabinHeight', label: 'Cabin Height', min: 0.24, max: 0.60, step: 0.01 },
      { key: 'hoodSlope',   label: 'Hood Slope',   min: 0.05, max: 0.42, step: 0.01 },
      { key: 'wingSize',    label: 'Wing Size',    min: 0.0, max: 1.6, step: 0.05 },
      { key: 'wingStrutHeight', label: 'Wing Strut Height', min: 0.45, max: 1.6, step: 0.05 },
      { key: 'wingStrutReach',  label: 'Wing Strut Reach',  min: 0.45, max: 1.5, step: 0.05 },
      { key: 'wheelRadius', label: 'Wheel Radius', min: 0.18, max: 0.38, step: 0.01 },
      { key: 'tireWidth',   label: 'Tire Width',   min: 0.12, max: 0.30, step: 0.01 }
    ];

  function normalizeBodyDims(st) {
    const s = st || state;
    const legL = s.bodyLength ?? 2.08;
    const legW = s.bodyWidth ?? 0.98;
    if (s.lowerBodyLength == null) s.lowerBodyLength = legL;
    if (s.lowerBodyWidth == null) s.lowerBodyWidth = legW;
    if (s.upperBodyLength == null) s.upperBodyLength = legL;
    if (s.upperBodyWidth == null) s.upperBodyWidth = legW;
    if (s.bodyDimsLinked == null) s.bodyDimsLinked = true;
    if (s.bodyDimsLinked) {
      s.upperBodyLength = s.lowerBodyLength;
      s.upperBodyWidth = s.lowerBodyWidth;
    }
    s.bodyLength = s.lowerBodyLength;
    s.bodyWidth = s.lowerBodyWidth;
    return s;
  }

  const WING_STRUT_PART_IDS = ['wing_strut_L', 'wing_strut_R'];
  const WING_STRUT_REACH_STEP = 0.12;

  function isWingStrutPartId(partId) {
    return WING_STRUT_PART_IDS.includes(partId);
  }

  function captureWingStrutBaselines() {
    if (!state.wingStrutBaselines) state.wingStrutBaselines = {};
    WING_STRUT_PART_IDS.forEach((id) => {
      const t = state.partTransforms && state.partTransforms[id];
      if (t) state.wingStrutBaselines[id] = JSON.parse(JSON.stringify(t));
    });
  }

  const WING_SPOILER_RIG_IDS = ['rear_aero_wing', 'rear_endplate_L', 'rear_endplate_R'];
  const _wingUp = new THREE.Vector3(0, 1, 0);
  const _wingA = new THREE.Vector3();
  const _wingB = new THREE.Vector3();
  const _wingC = new THREE.Vector3();
  const _wingD = new THREE.Vector3();
  const _wingQ = new THREE.Quaternion();
  const _wingE = new THREE.Euler(0, 0, 0, 'XYZ');
  const _wingM = new THREE.Matrix4();

  function wingStrutGeomHeight(mesh) {
    if (!mesh || !mesh.geometry) return 1;
    if (mesh.geometry.parameters && mesh.geometry.parameters.height) {
      return mesh.geometry.parameters.height;
    }
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    return bb ? Math.max(1e-4, bb.max.y - bb.min.y) : 1;
  }

  function wingStrutEndpointLocal(mesh, endSign, out) {
    const gh = wingStrutGeomHeight(mesh);
    const v = out || new THREE.Vector3();
    return v.set(0, endSign * 0.5 * gh * mesh.scale.y, 0);
  }

  function wingRootLocalFromWorld(root, worldPt, out) {
    root.updateWorldMatrix(true, true);
    return out.copy(worldPt).applyMatrix4(_wingM.copy(root.matrixWorld).invert());
  }

  function wingWorldFromRootLocal(root, localPt, out) {
    root.updateWorldMatrix(true, true);
    return out.copy(localPt).applyMatrix4(root.matrixWorld);
  }

  function captureWingStrutPins(root) {
    if (!root) return;
    if (!state.wingStrutPins) state.wingStrutPins = {};
    if (!state.wingStrutGeomH) state.wingStrutGeomH = {};
    if (!state.wingSpoilerAttachLocal) state.wingSpoilerAttachLocal = {};
    ['L', 'R'].forEach((side) => {
      const mesh = findMeshByPartId(root, `wing_strut_${side}`);
      if (!mesh) return;
      state.wingStrutGeomH[side] = wingStrutGeomHeight(mesh);
      const endA = wingStrutEndpointLocal(mesh, -1);
      const endB = wingStrutEndpointLocal(mesh, 1);
      mesh.localToWorld(endA);
      mesh.localToWorld(endB);
      const lower = endA.y <= endB.y ? endA : endB;
      const upper = lower === endA ? endB : endA;
      state.wingStrutPins[side] = {
        bottom: wingRootLocalFromWorld(root, lower, new THREE.Vector3()).toArray(),
        top: wingRootLocalFromWorld(root, upper, new THREE.Vector3()).toArray(),
      };
      const cap = findMeshByPartId(root, `wing_strut_cap_${side}`);
      const spoil = findObjectByPartId(root, 'rear_aero_wing');
      if (cap && spoil) {
        cap.getWorldPosition(_wingA);
        state.wingSpoilerAttachLocal[side] = spoil.worldToLocal(_wingA.clone()).toArray();
      }
    });
  }

  function normalizeWingStrutsFromRight() {
    if (!state.partTransforms) state.partTransforms = {};
    if (!state.wingStrutBaselines) state.wingStrutBaselines = {};
    const tR = state.wingStrutBaselines.wing_strut_R || state.partTransforms.wing_strut_R;
    if (!tR || !global.SPVRigidPartGroups) return;
    const tL = global.SPVRigidPartGroups.mirrorWingStrutTransform(tR);
    state.partTransforms.wing_strut_L = JSON.parse(JSON.stringify(tL));
    state.wingStrutBaselines.wing_strut_L = JSON.parse(JSON.stringify(tL));
  }

  function wingStrutTargetTopRoot(side, h, r, out) {
    const pin = state.wingStrutPins && state.wingStrutPins[side];
    if (!pin) return null;
    _wingA.fromArray(pin.bottom);
    _wingB.fromArray(pin.top);
    _wingC.subVectors(_wingB, _wingA);
    const baseLen = _wingC.length();
    if (baseLen < 1e-6) return null;
    _wingC.normalize();
    out.copy(_wingA).addScaledVector(_wingC, baseLen * h);
    out.z += (r - 1) * WING_STRUT_REACH_STEP;
    return out;
  }

  function solveStrutTransformFromEndpoints(root, bottomR, topR, geomH, dest) {
    _wingC.subVectors(topR, bottomR);
    const len = _wingC.length();
    if (len < 1e-6) return null;
    _wingC.normalize();
    _wingD.addVectors(bottomR, topR).multiplyScalar(0.5);
    const sy = len / geomH;
    _wingQ.setFromUnitVectors(_wingUp, _wingC);
    _wingE.setFromQuaternion(_wingQ, 'XYZ');
    dest.position = _wingD.toArray();
    dest.rotation = [_wingE.x, _wingE.y, _wingE.z, 'XYZ'];
    dest.scale = [1, sy, 1];
    return dest;
  }

  function captureWingSpoilerBaseline(root) {
    if (!root) return;
    if (!state.wingSpoilerBaseline) state.wingSpoilerBaseline = {};
    WING_SPOILER_RIG_IDS.forEach((id) => {
      const o = findObjectByPartId(root, id);
      if (!o) return;
      state.wingSpoilerBaseline[id] = {
        position: o.position.toArray(),
        rotation: o.rotation.toArray(),
        scale: o.scale.toArray(),
      };
    });
  }

  function writeTransformToState(pid, t) {
    if (!state.partTransforms) state.partTransforms = {};
    state.partTransforms[pid] = {
      position: t.position.slice(),
      rotation: t.rotation.slice(),
      scale: t.scale.slice(),
    };
  }

  function applyStrutsFromSpoilerAttach(root) {
    const spoil = findObjectByPartId(root, 'rear_aero_wing');
    if (!spoil || !state.wingSpoilerAttachLocal) return false;
    const geomR = state.wingStrutGeomH && state.wingStrutGeomH.R;
    const geomL = state.wingStrutGeomH && state.wingStrutGeomH.L;
    if (!geomR || !state.wingStrutPins) return false;
    spoil.updateWorldMatrix(true, true);
    const tR = { position: [0, 0, 0], rotation: [0, 0, 0, 'XYZ'], scale: [1, 1, 1] };
    const tL = { position: [0, 0, 0], rotation: [0, 0, 0, 'XYZ'], scale: [1, 1, 1] };
    _wingA.fromArray(state.wingSpoilerAttachLocal.R);
    _wingB.fromArray(state.wingSpoilerAttachLocal.L || state.wingSpoilerAttachLocal.R);
    spoil.localToWorld(_wingA);
    spoil.localToWorld(_wingB);
    wingRootLocalFromWorld(root, _wingA, _wingA);
    wingRootLocalFromWorld(root, _wingB, _wingB);
    _wingC.fromArray(state.wingStrutPins.R.bottom);
    solveStrutTransformFromEndpoints(root, _wingC, _wingA, geomR, tR);
    writeTransformToState('wing_strut_R', tR);
    const tLm = global.SPVRigidPartGroups.mirrorWingStrutTransform(tR);
    writeTransformToState('wing_strut_L', tLm);
    return true;
  }

  function enforceWingStrutHardRig(root, opts) {
    if (!root || !state.wingStrutPins || !state.wingStrutPins.R) return;
    opts = opts || {};
    if (!state.partTransforms) state.partTransforms = {};
    const h = state.wingStrutHeight != null ? state.wingStrutHeight : 1;
    const r = state.wingStrutReach != null ? state.wingStrutReach : 1;
    const geomR = state.wingStrutGeomH && state.wingStrutGeomH.R;
    if (!geomR) return;

    if (opts.spoilerDriven && applyStrutsFromSpoilerAttach(root)) {
      WING_STRUT_PART_IDS.forEach((id) => {
        const o = findObjectByPartId(root, id);
        const t = state.partTransforms[id];
        if (o && t) applyPartTransformToObject(o, t);
      });
      return;
    }

    const bottomR = _wingA.fromArray(state.wingStrutPins.R.bottom);
    const topR = wingStrutTargetTopRoot('R', h, r, _wingB);
    if (!topR) return;
    const tR = { position: [0, 0, 0], rotation: [0, 0, 0, 'XYZ'], scale: [1, 1, 1] };
    solveStrutTransformFromEndpoints(root, bottomR, topR, geomR, tR);
    writeTransformToState('wing_strut_R', tR);
    const tL = global.SPVRigidPartGroups.mirrorWingStrutTransform(tR);
    writeTransformToState('wing_strut_L', tL);

    WING_STRUT_PART_IDS.forEach((id) => {
      const o = findObjectByPartId(root, id);
      const t = state.partTransforms[id];
      if (o && t) applyPartTransformToObject(o, t);
    });

    const spoil = findObjectByPartId(root, 'rear_aero_wing');
    const spoilBase = state.wingSpoilerBaseline && state.wingSpoilerBaseline.rear_aero_wing;
    if (!spoil || !spoilBase || !state.wingSpoilerAttachLocal) return;

    const meshR = findMeshByPartId(root, 'wing_strut_R');
    const meshL = findMeshByPartId(root, 'wing_strut_L');
    if (!meshR || !meshL) return;
    meshR.updateWorldMatrix(true, true);
    meshL.updateWorldMatrix(true, true);
    const topRWorld = strutHigherWorld(meshR);
    const topLWorld = strutHigherWorld(meshL);

    spoil.position.fromArray(spoilBase.position);
    spoil.rotation.fromArray(spoilBase.rotation);
    if (spoilBase.rotation.length > 3) spoil.rotation.order = spoilBase.rotation[3];
    spoil.scale.fromArray(spoilBase.scale);
    spoil.updateWorldMatrix(true, true);

    _wingA.fromArray(state.wingSpoilerAttachLocal.R);
    _wingB.fromArray(state.wingSpoilerAttachLocal.L || state.wingSpoilerAttachLocal.R);
    spoil.localToWorld(_wingA);
    spoil.localToWorld(_wingB);
    const deltaR = _wingC.subVectors(topRWorld, _wingA);
    const deltaL = _wingD.subVectors(topLWorld, _wingB);
    spoil.position.x += (deltaR.x + deltaL.x) * 0.5;
    spoil.position.y += (deltaR.y + deltaL.y) * 0.5;
    spoil.position.z += (deltaR.z + deltaL.z) * 0.5;

    writeTransformToState('rear_aero_wing', {
      position: spoil.position.toArray(),
      rotation: spoil.rotation.toArray(),
      scale: spoil.scale.toArray(),
    });

    const dy = spoil.position.y - spoilBase.position[1];
    const dz = spoil.position.z - spoilBase.position[2];
    WING_SPOILER_RIG_IDS.forEach((wid) => {
      if (wid === 'rear_aero_wing') return;
      const wb = state.wingSpoilerBaseline[wid];
      const o = findObjectByPartId(root, wid);
      if (!wb || !o) return;
      o.position.set(wb.position[0], wb.position[1] + dy, wb.position[2] + dz);
      writeTransformToState(wid, {
        position: o.position.toArray(),
        rotation: o.rotation.toArray(),
        scale: o.scale.toArray(),
      });
    });

    ['L', 'R'].forEach((side) => {
      const cap = findMeshByPartId(root, `wing_strut_cap_${side}`);
      if (!cap) return;
      cap.getWorldPosition(_wingA);
      _wingB.fromArray(state.wingSpoilerAttachLocal[side]);
      spoil.localToWorld(_wingB);
      const err = _wingA.distanceTo(_wingB);
      if (err > 1e-4) {
        spoil.position.add(_wingC.subVectors(_wingA, _wingB));
        spoil.updateWorldMatrix(true, true);
      }
    });

  }

  function strutHigherWorld(mesh) {
    const a = wingStrutEndpointLocal(mesh, -1);
    const b = wingStrutEndpointLocal(mesh, 1);
    mesh.localToWorld(a);
    mesh.localToWorld(b);
    return (a.y >= b.y ? a : b).clone();
  }

  function refreshWingStrutGeomH(root) {
    if (!root) return;
    if (!state.wingStrutGeomH) state.wingStrutGeomH = {};
    ['L', 'R'].forEach((side) => {
      const mesh = findMeshByPartId(root, `wing_strut_${side}`);
      if (mesh) state.wingStrutGeomH[side] = wingStrutGeomHeight(mesh);
    });
  }

  function strutEndWorld(mesh, sign, out) {
    wingStrutEndpointLocal(mesh, sign, out);
    return mesh.localToWorld(out);
  }

  function strutTipWorld(mesh) {
    mesh.updateWorldMatrix(true, true);
    const yHalf = 0.5 * wingStrutGeomHeight(mesh);
    const endA = mesh.localToWorld(new THREE.Vector3(0, -yHalf, 0));
    const endB = mesh.localToWorld(new THREE.Vector3(0, yHalf, 0));
    return endA.y >= endB.y ? endA : endB;
  }

  function mirrorRightStrutFromLeft(root) {
    const meshL = findMeshByPartId(root, 'wing_strut_L');
    const meshR = findMeshByPartId(root, 'wing_strut_R');
    if (!meshL || !meshR) return;
    meshL.updateWorldMatrix(true, true);
    const yHalf = 0.5 * wingStrutGeomHeight(meshL);
    const endA = meshL.localToWorld(new THREE.Vector3(0, -yHalf, 0));
    const endB = meshL.localToWorld(new THREE.Vector3(0, yHalf, 0));
    const low = endA.y <= endB.y ? endA : endB;
    const high = low === endA ? endB : endA;
    const bot = wingRootLocalFromWorld(root, low, new THREE.Vector3());
    const top = wingRootLocalFromWorld(root, high, new THREE.Vector3());
    bot.x = -bot.x;
    top.x = -top.x;
    const tR = { position: [0, 0, 0], rotation: [0, 0, 0, 'XYZ'], scale: [1, 1, 1] };
    solveStrutTransformFromEndpoints(root, bot, top, wingStrutGeomHeight(meshR), tR);
    applyPartTransformToObject(meshR, tR);
    writeTransformToState('wing_strut_R', tR);
  }

  function shiftLeftStrutTop(root, delta) {
    const meshL = findMeshByPartId(root, 'wing_strut_L');
    if (!meshL || !delta) return;
    meshL.updateWorldMatrix(true, true);
    const yHalf = 0.5 * wingStrutGeomHeight(meshL);
    const endA = meshL.localToWorld(new THREE.Vector3(0, -yHalf, 0));
    const endB = meshL.localToWorld(new THREE.Vector3(0, yHalf, 0));
    const low = endA.y <= endB.y ? endA : endB;
    const high = (low === endA ? endB : endA).clone().add(delta);
    const bot = wingRootLocalFromWorld(root, low, new THREE.Vector3());
    const top = wingRootLocalFromWorld(root, high, new THREE.Vector3());
    const tL = { position: [0, 0, 0], rotation: [0, 0, 0, 'XYZ'], scale: [1, 1, 1] };
    solveStrutTransformFromEndpoints(root, bot, top, wingStrutGeomHeight(meshL), tL);
    applyPartTransformToObject(meshL, tL);
    writeTransformToState('wing_strut_L', tL);
    mirrorRightStrutFromLeft(root);
  }

  function parentSpoilerPieces(root, spoil) {
    if (!spoil) return;
    ['rear_endplate_L', 'rear_endplate_R', 'wing_strut_cap_L', 'wing_strut_cap_R'].forEach((id) => {
      const o = findObjectByPartId(root, id);
      if (o && o.parent !== spoil) spoil.attach(o);
    });
  }

  function weldWingPieces(root, spoil, spoilNow) {
    if (!spoil) return;
    parentSpoilerPieces(root, spoil);
    const params = spoil.geometry && spoil.geometry.parameters ? spoil.geometry.parameters : {};
    const halfY = (params.height || 0.035) * 0.5 * Math.abs(spoil.scale.y);
    const halfX = (params.width || 1) * 0.5 * Math.abs(spoil.scale.x);
    const halfZ = (params.depth || 0.225) * 0.5 * Math.abs(spoil.scale.z);
    spoil.updateWorldMatrix(true, true);
    ['L', 'R'].forEach((side) => {
      const cap = findObjectByPartId(root, `wing_strut_cap_${side}`);
      const tip = spoilNow && spoilNow[side];
      if (!cap || !tip) return;
      const local = spoil.worldToLocal(tip.clone());
      const capH = (cap.geometry && cap.geometry.parameters && cap.geometry.parameters.height) || 0.045;
      local.y = -halfY - capH * 0.5 * Math.abs(cap.scale.y);
      const xPad = capH;
      const zPad = capH;
      local.x = Math.max(-halfX + xPad, Math.min(halfX - xPad, local.x));
      local.z = Math.max(-halfZ + zPad, Math.min(halfZ - zPad, local.z));
      cap.position.set(local.x, local.y, local.z);
    });
  }

  function syncWingStrutTransformsFromSliders(root) {
    if (!root || !state.wingStrutBaselines || !state.wingStrutBaselines.wing_strut_R) return;
    if (!findMeshByPartId(root, 'wing_strut_R')) return;
    const h = state.wingStrutHeight != null ? state.wingStrutHeight : 1;
    if (!state.wingStrutSpan) {
      state.wingStrutSpan = {};
      ['L', 'R'].forEach((side) => {
        const mesh = findMeshByPartId(root, `wing_strut_${side}`);
        const base = state.wingStrutBaselines[`wing_strut_${side}`];
        const mount = findMeshByPartId(root, `wing_mount_${side}`);
        const cap = findMeshByPartId(root, `wing_strut_cap_${side}`);
        if (!mesh || !base || !mount) return;
        applyPartTransformToObject(mesh, base);
        mesh.updateWorldMatrix(true, true);
        const yHalf = 0.5 * wingStrutGeomHeight(mesh);
        const wNeg = mesh.localToWorld(new THREE.Vector3(0, -yHalf, 0));
        const wPos = mesh.localToWorld(new THREE.Vector3(0, yHalf, 0));
        const pinY = wNeg.y <= wPos.y ? -yHalf : yHalf;
        const spoilY = -pinY;
        const pinWorld = mesh.localToWorld(new THREE.Vector3(0, pinY, 0));
        const spoilWorld = mesh.localToWorld(new THREE.Vector3(0, spoilY, 0));
        state.wingStrutSpan[side] = {
          pinY, spoilY,
          pinSign: pinY < 0 ? -1 : 1,
          geomH: wingStrutGeomHeight(mesh),
          pinWorld: pinWorld.toArray(),
          spoilWorld: spoilWorld.toArray(),
        };
      });
      state.wingBodyLength = state.lowerBodyLength;
      state.wingStrutHeightBase = h;
      if (!state.wingSpoilerBaseline || !state.wingSpoilerBaseline.rear_aero_wing) {
        captureWingSpoilerBaseline(root);
      }
      const spoil0 = findObjectByPartId(root, 'rear_aero_wing');
      parentSpoilerPieces(root, spoil0);
      if (spoil0) {
        spoil0.updateWorldMatrix(true, true);
        state.wingSpoilerDragWorld = spoil0.getWorldPosition(new THREE.Vector3()).toArray();
      }
      return;
    }
    if (state.wingBodyLength == null) state.wingBodyLength = state.lowerBodyLength;
    const rearDelta = -0.5 * ((state.lowerBodyLength || 0) - state.wingBodyLength);
    const spoilNow = {};
    ['L', 'R'].forEach((side) => {
      const span = state.wingStrutSpan[side];
      const mesh = findMeshByPartId(root, `wing_strut_${side}`);
      const base = state.wingStrutBaselines[`wing_strut_${side}`];
      if (!span || !mesh || !base) return;
      const geomH = wingStrutGeomHeight(mesh);
      const pinSign = span.pinSign != null ? span.pinSign : (span.pinY < 0 ? -1 : 1);
      const pinY = pinSign * 0.5 * geomH;
      const spoilY = -pinY;
      const t = JSON.parse(JSON.stringify(base));
      const refGeom = span.geomH || geomH;
      const h0 = state.wingStrutHeightBase || 1;
      t.scale[1] = ((base.scale && base.scale[1]) || 1) * (h / h0) * (refGeom / geomH);
      applyPartTransformToObject(mesh, t);
      mesh.updateWorldMatrix(true, true);
      const cur = mesh.localToWorld(new THREE.Vector3(0, pinY, 0));
      const target = new THREE.Vector3().fromArray(span.pinWorld);
      target.z += rearDelta;
      const parent = mesh.parent;
      mesh.position.add(parent.worldToLocal(target.clone()).sub(parent.worldToLocal(cur.clone())));
      mesh.updateWorldMatrix(true, true);
      spoilNow[side] = mesh.localToWorld(new THREE.Vector3(0, spoilY, 0));
      writeTransformToState(`wing_strut_${side}`, {
        position: mesh.position.toArray(),
        rotation: mesh.rotation.toArray(),
        scale: mesh.scale.toArray(),
      });
    });
    mirrorRightStrutFromLeft(root);
    const spoil = findObjectByPartId(root, 'rear_aero_wing');
    const spoilBase = state.wingSpoilerBaseline && state.wingSpoilerBaseline.rear_aero_wing;
    const spanR = state.wingStrutSpan.R;
    if (!spoil || !spoilBase || !spanR || !spoilNow.R) return;
    if (state.wingDragOffset) {
      shiftLeftStrutTop(root, new THREE.Vector3().fromArray(state.wingDragOffset));
      const meshL2 = findMeshByPartId(root, 'wing_strut_L');
      const meshR2 = findMeshByPartId(root, 'wing_strut_R');
      if (meshL2) spoilNow.L = strutTipWorld(meshL2);
      if (meshR2) spoilNow.R = strutTipWorld(meshR2);
    }
    const dWorld = (state.wingStrutSpan.L && spoilNow.L)
      ? spoilNow.L.clone().sub(new THREE.Vector3().fromArray(state.wingStrutSpan.L.spoilWorld))
      : spoilNow.R.clone().sub(new THREE.Vector3().fromArray(spanR.spoilWorld));
    spoil.position.fromArray(spoilBase.position);
    spoil.rotation.fromArray(spoilBase.rotation);
    if (spoilBase.rotation.length > 3) spoil.rotation.order = spoilBase.rotation[3];
    spoil.scale.fromArray(spoilBase.scale);
    spoil.updateWorldMatrix(true, true);
    const moved = spoil.getWorldPosition(new THREE.Vector3()).add(dWorld);
    spoil.parent.worldToLocal(moved);
    spoil.position.copy(moved);
    spoil.updateWorldMatrix(true, true);
    if (spoilNow.L && spoil.geometry) {
      const topLocal = spoil.worldToLocal(spoilNow.L.clone());
      const params = spoil.geometry.parameters || {};
      const halfY = ((params.height) || 0.035) * 0.5 * Math.abs(spoil.scale.y);
      const halfZ = ((params.depth) || 0.225) * 0.5 * Math.abs(spoil.scale.z);
      let z = topLocal.z;
      const rear = -halfZ + 0.04;
      const front = halfZ - 0.02;
      if (z < rear) z = rear;
      if (z > front) z = front;
      const want = new THREE.Vector3(topLocal.x, -halfY, z);
      const shift = topLocal.clone().sub(want).applyQuaternion(spoil.quaternion);
      const seated = spoil.getWorldPosition(new THREE.Vector3()).add(shift);
      spoil.parent.worldToLocal(seated);
      spoil.position.copy(seated);
    }
    const dx = spoil.position.x - spoilBase.position[0];
    const dy = spoil.position.y - spoilBase.position[1];
    const dz = spoil.position.z - spoilBase.position[2];
    writeTransformToState('rear_aero_wing', {
      position: spoil.position.toArray(),
      rotation: spoil.rotation.toArray(),
      scale: spoil.scale.toArray(),
    });
    WING_SPOILER_RIG_IDS.forEach((wid) => {
      if (wid === 'rear_aero_wing') return;
      const wb = state.wingSpoilerBaseline[wid];
      const o = findObjectByPartId(root, wid);
      if (!wb || !o) return;
      o.position.set(wb.position[0] + dx, wb.position[1] + dy, wb.position[2] + dz);
      writeTransformToState(wid, {
        position: o.position.toArray(),
        rotation: o.rotation.toArray(),
        scale: o.scale.toArray(),
      });
    });
    weldWingPieces(root, spoil, spoilNow);
    spoil.updateWorldMatrix(true, true);
    state.wingSpoilerDragWorld = spoil.getWorldPosition(new THREE.Vector3()).toArray();
  }

  function syncStrutTopsFromSpoilerGizmo() {}

  function applyRigidSpoilerFollowers(root, masterId) {
    if (!root || masterId !== 'rear_aero_wing') return;
    enforceWingStrutHardRig(root, { spoilerDriven: true });
    WING_SPOILER_RIG_IDS.forEach((id) => {
      const t = state.partTransforms && state.partTransforms[id];
      const o = findObjectByPartId(root, id);
      if (t && o) applyPartTransformToObject(o, t);
    });
  }

  let state = Object.assign({}, PRESETS.wrcHatch, {
    archetype: 'wrcHatch',
    lowerBodyLength: 2.08,
    lowerBodyWidth: 0.98,
    upperBodyLength: 2.08,
    upperBodyWidth: 0.98,
    bodyDimsLinked: true,
    primaryColor: LIVERIES.classicRed.primary,
    secondaryColor: LIVERIES.classicRed.secondary,
    accentColor: LIVERIES.classicRed.accent,
    steerAngle: 0,
    steerDriveMode: 'front',
    wheelSpinSpeed: 0,
    cutaway: false,
    slicePercent: 100,
    wingStrutHeight: 1.0,
    wingStrutReach: 1.0,
    partTransforms: {},
    partClones: [],
    removedPartIds: [],
    cameraView: null,
    wingStrutBaselines: {},
    wingSpoilerBaseline: null,
    wingStrutHalfLen: {},
    partColors: {},
  });
  let partIdSeq = 0;
  let carMaxHeight = 1.4;
  let steeringPivots = [], spinningWheels = [], steeringWheelMesh = null, steeringWheelSteerAxis = null;
  const _ikWorldA = new THREE.Vector3();
  const _ikWorldB = new THREE.Vector3();
  const _ikLocal = new THREE.Vector3();
  let shellMeshes = [], glassMeshes = [], labeledParts = [];
  const driverEyePos = new THREE.Vector3(0, 0.7, 0);
  const driverLookTarget = new THREE.Vector3(0, 0.6, 2);

    function makeMat(color, opts = {}) {
      return new THREE.MeshPhongMaterial({
        color,
        shininess: opts.shininess ?? 28,
        specular: opts.specular ?? 0x333333,
        emissive: opts.emissive ?? 0x000000,
        transparent: opts.transparent ?? false,
        opacity: opts.opacity ?? 1.0,
        flatShading: opts.flatShading ?? true,
        side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        clippingPlanes: [slicePlane],
        clipShadows: true
      });
    }

    function assignPartId(mesh, opts = {}) {
      if (opts.partId) {
        mesh.userData.v3PartId = opts.partId;
      } else {
        const base = (opts.label || 'part').replace(/\W+/g, '_');
        mesh.userData.v3PartId = `${base}_${partIdSeq++}`;
      }
      mesh.userData.v3Pickable = opts.pickable !== false;
      if (opts.tire) mesh.userData.v3Tire = true;
      if (opts.rigidGroupMaster) mesh.userData.v3RigidGroupMaster = opts.rigidGroupMaster;
      if (opts.wheelCorner) mesh.userData.v3WheelCorner = opts.wheelCorner;
    }

    function meshMaterialInstance(mat) {
      if (!mat) return mat;
      return Array.isArray(mat) ? mat.map((m) => m.clone()) : mat.clone();
    }

    function addPart(parent, geo, mat, pos = [0,0,0], rot = [0,0,0], opts = {}) {
      const mesh = new THREE.Mesh(geo, meshMaterialInstance(mat));
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.rotation.set(rot[0], rot[1], rot[2]);
      mesh.castShadow = opts.castShadow ?? true;
      mesh.receiveShadow = opts.receiveShadow ?? true;
      assignPartId(mesh, opts);
      const pid = mesh.userData.v3PartId;
      if (pid && state.partColors && state.partColors[pid] && mesh.material && mesh.material.color) {
        mesh.material.color.set(state.partColors[pid]);
      }
      parent.add(mesh);

      if (opts.shell) {
        mesh.userData.v3Shell = true;
        shellMeshes.push(mesh);
      }
      if (opts.glass) {
        mesh.userData.v3Glass = true;
        glassMeshes.push(mesh);
      }
      if (opts.category === 'interior') mesh.userData.v3Interior = true;
      if (opts.label) {
        labeledParts.push({
          name: opts.label,
          obj: mesh,
          category: opts.category || 'exterior'
        });
      }
      return mesh;
    }

    function disposeHierarchy(group) {
      if (!group) return;
      group.traverse((child) => {
        if (child.isMesh) {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
            else child.material.dispose();
          }
        }
      });
    }

    function buildWheelAssembly(mats, isFront, isLeft, isF1) {
      const r = state.wheelRadius;
      const w = state.tireWidth;
      const sideSign = isLeft ? 1 : -1;
      const corner = `${isFront ? 'F' : 'R'}${isLeft ? 'L' : 'R'}`;
      const assemblyId = `wheel_assembly_${corner}`;
      const rigidMaster = assemblyId;

      const pivot = new THREE.Group();
      pivot.userData.v3PartId = assemblyId;
      pivot.userData.v3WheelCorner = corner;
      pivot.userData.v3Pickable = true;
      const spinGroup = new THREE.Group();
      pivot.add(spinGroup);

      const wheelChildOpts = { rigidGroupMaster: rigidMaster, wheelCorner: corner };

      // Tire (chunky cylinder rotated on Z)
      const tireGeo = new THREE.CylinderGeometry(r, r, w, isF1 ? 18 : 16);
      tireGeo.rotateZ(Math.PI / 2);
      addPart(spinGroup, tireGeo, mats.tire, [0, 0, 0], [0, 0, 0], Object.assign({}, wheelChildOpts, {
        label: (isFront && isLeft) ? (isF1 ? 'Slick Tire & Aero Cover' : 'Rally Tire & Rim') : null,
        partId: `wheel_tire_${corner}`,
        tire: true,
      }));

      // Tire sidewall accent ring (F1 colored compound ring or rally tread blocks)
      const ringGeo = new THREE.TorusGeometry(r * 0.78, r * 0.055, 6, 16);
      ringGeo.rotateY(Math.PI / 2);
      addPart(spinGroup, ringGeo, isF1 ? mats.accent : mats.darkMetal, [sideSign * (w * 0.49), 0, 0]);

      if (isF1) {
        // F1 Aero Wheel Cover
        const coverGeo = new THREE.CylinderGeometry(r * 0.62, r * 0.64, w * 0.96, 14);
        coverGeo.rotateZ(Math.PI / 2);
        addPart(spinGroup, coverGeo, mats.carbon, [sideSign * 0.01, 0, 0]);
        // Center lock nut
        const nutGeo = new THREE.CylinderGeometry(r * 0.16, r * 0.16, w * 1.06, 8);
        nutGeo.rotateZ(Math.PI / 2);
        addPart(spinGroup, nutGeo, mats.accent, [0, 0, 0]);
      } else {
        // Deep-dish rally rim + 5 spokes
        const rimGeo = new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 0.85, 12);
        rimGeo.rotateZ(Math.PI / 2);
        addPart(spinGroup, rimGeo, mats.rim, [0, 0, 0]);

        for (let i = 0; i < 5; i++) {
          const ang = (i / 5) * Math.PI * 2;
          const spokeGeo = new THREE.BoxGeometry(w * 0.96, r * 0.14, r * 1.12);
          addPart(spinGroup, spokeGeo, mats.rim, [0, 0, 0], [ang, 0, 0]);
        }
        // Hub cap
        const hubMat = makeMat(0xffdd22, { emissive: 0x886600, shininess: 48 });
        const hubGeo = new THREE.CylinderGeometry(r * 0.14, r * 0.14, w * 1.04, 10);
        hubGeo.rotateZ(Math.PI / 2);
        addPart(spinGroup, hubGeo, hubMat, [0, 0, 0], [0, 0, 0], Object.assign({}, wheelChildOpts, {
          partId: `wheel_hub_${corner}`,
          label: (isFront && isLeft) ? 'Wheel Hub Marker' : null,
        }));
      }

      if (isFront && !isF1) {
        const rodLen = w * 0.55;
        addPart(pivot, new THREE.CylinderGeometry(0.012, 0.012, rodLen, 6), mats.metal, [
          sideSign * (rodLen * 0.5 + r * 0.12),
          0,
          -r * 0.08,
        ], [0, 0, Math.PI / 2], Object.assign({}, wheelChildOpts, {
          partId: `tie_rod_${corner}`,
          label: isLeft ? 'Front Tie Rod' : null,
        }));
      }

      // Brake Disc & Colored Caliper (mounted on pivot, doesn't spin with tire)
      const discGeo = new THREE.CylinderGeometry(r * 0.54, r * 0.54, 0.03, 12);
      discGeo.rotateZ(Math.PI / 2);
      addPart(pivot, discGeo, mats.metal, [-sideSign * (w * 0.35), 0, 0]);

      const caliperGeo = new THREE.BoxGeometry(0.06, r * 0.32, r * 0.24);
      addPart(pivot, caliperGeo, mats.accent, [-sideSign * (w * 0.38), r * 0.12, -r * 0.32], [0, 0, 0], {
        label: (!isFront && !isLeft) ? 'Brake Caliper & Disc' : null
      });

      pivot.userData.steerPivot = true;
      pivot.userData.steerAxle = isFront ? 'front' : 'rear';
      steeringPivots.push(pivot);
      spinningWheels.push(spinGroup);
      return pivot;
    }

    const _v3a = new THREE.Vector3();
    const _v3b = new THREE.Vector3();
    const _v3mid = new THREE.Vector3();
    const _v3dir = new THREE.Vector3();
    const _v3up = new THREE.Vector3(0, 1, 0);
    const _v3q = new THREE.Quaternion();

    function addTubeBetween(parent, ax, ay, az, bx, by, bz, radius, mat, opts) {
      _v3a.set(ax, ay, az);
      _v3b.set(bx, by, bz);
      _v3dir.subVectors(_v3b, _v3a);
      const len = _v3dir.length();
      if (len < 1e-4) return null;
      _v3mid.addVectors(_v3a, _v3b).multiplyScalar(0.5);
      const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
      const mesh = new THREE.Mesh(geo, meshMaterialInstance(mat));
      mesh.position.copy(_v3mid);
      _v3q.setFromUnitVectors(_v3up, _v3dir.normalize());
      mesh.quaternion.copy(_v3q);
      parent.add(mesh);
      if (opts) {
        assignPartId(mesh, opts);
        if (opts.label) {
          labeledParts.push({ name: opts.label, obj: mesh, category: opts.category || 'exterior' });
        }
      }
      return mesh;
    }

    function addCageJoint(parent, x, y, z, radius, mat) {
      addPart(parent, new THREE.SphereGeometry(radius * 1.35, 8, 8), mat, [x, y, z]);
    }

    function buildRallyInterior(parent, mats, dims) {
      const { floorY, bodyW, cabinZ, cabinLen, cabinH } = dims;
      const intGroup = new THREE.Group();
      parent.add(intGroup);

      // Floorpan carpet & transmission tunnel
      addPart(intGroup, new THREE.BoxGeometry(bodyW * 0.84, 0.04, cabinLen * 1.05), mats.interiorDark, [0, floorY + 0.03, cabinZ]);
      addPart(intGroup, new THREE.BoxGeometry(0.16, 0.12, cabinLen * 0.95), mats.carbon, [0, floorY + 0.08, cabinZ]);

      // Dashboard & Instrument Cluster
      const dashZ = cabinZ + cabinLen * 0.42;
      addPart(intGroup, new THREE.BoxGeometry(bodyW * 0.82, 0.18, 0.24), mats.interiorDark, [0, floorY + 0.28, dashZ], [0, 0, 0], {
        label: 'Dashboard & Gauges', category: 'interior'
      });
      // Glowing digital gauge blocks
      addPart(intGroup, new THREE.BoxGeometry(0.22, 0.07, 0.04), mats.glowCyan, [bodyW * 0.22, floorY + 0.33, dashZ - 0.11]);
      addPart(intGroup, new THREE.BoxGeometry(0.08, 0.05, 0.04), mats.glowAmber, [0, floorY + 0.32, dashZ - 0.11]);

      // Center Console, Gear Shifter & Rally Hydraulic Handbrake
      const shifterMaster = 'gear_shifter_lever';
      addPart(intGroup, new THREE.CylinderGeometry(0.015, 0.015, 0.18, 6), mats.metal, [0, floorY + 0.20, cabinZ + 0.10], [0.15, 0, 0], {
        partId: shifterMaster,
        label: 'Gear Shifter',
        category: 'interior',
        rigidGroupMaster: shifterMaster,
      });
      addPart(intGroup, new THREE.SphereGeometry(0.028, 8, 8), mats.accent, [0, floorY + 0.29, cabinZ + 0.12], [0, 0, 0], {
        partId: 'gear_shifter_bulb',
        rigidGroupMaster: shifterMaster,
      });
      // Tall Hydraulic Handbrake
      addPart(intGroup, new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6), mats.accent, [0.05, floorY + 0.24, cabinZ - 0.02], [-0.2, 0, 0], {
        label: 'Hydraulic Handbrake', category: 'interior'
      });

      // Pedals (Gas, Brake, Clutch) on driver side (+X)
      const driverX = bodyW * 0.22;
      for (let i = -1; i <= 1; i++) {
        addPart(intGroup, new THREE.BoxGeometry(0.04, 0.09, 0.02), mats.metal, [driverX + i * 0.065, floorY + 0.11, dashZ + 0.02], [-0.35, 0, 0]);
      }

      // Steering Column + Interactive Rotating 3-Spoke Deep-Dish Rally Wheel
      const colZ = dashZ - 0.14;
      const colY = floorY + 0.31;
      addPart(intGroup, new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), mats.darkMetal, [driverX, colY, colZ], [Math.PI / 2 - 0.28, 0, 0], {
        partId: 'steering_column',
        label: 'Steering Column',
        category: 'interior',
      });

      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(driverX, colY + 0.02, colZ - 0.10);
      wheelGroup.rotation.order = 'YXZ';
      wheelGroup.rotation.x = -0.28;
      intGroup.add(wheelGroup);
      steeringWheelMesh = wheelGroup;
      wheelGroup.userData.v3PartId = 'steering_wheel';
      wheelGroup.userData.v3Pickable = true;

      const steerAxis = new THREE.Group();
      steerAxis.position.set(0, 0.115, 0);
      wheelGroup.add(steerAxis);
      steeringWheelSteerAxis = steerAxis;

      // Wheel rim
      const swRim = new THREE.TorusGeometry(0.115, 0.018, 8, 16);
      addPart(steerAxis, swRim, mats.interiorDark, [0, -0.115, 0], [0, 0, 0], {
        label: 'Steering Wheel',
        category: 'interior',
        partId: 'steering_wheel_rim',
        rigidGroupMaster: 'steering_wheel',
      });
      addPart(steerAxis, new THREE.BoxGeometry(0.024, 0.04, 0.04), makeMat(0xffdd22, { emissive: 0x886600 }), [0, 0, 0], [0, 0, 0], {
        partId: 'steering_wheel_marker',
        rigidGroupMaster: 'steering_wheel',
      });
      // 3 spokes
      addPart(steerAxis, new THREE.BoxGeometry(0.21, 0.022, 0.015), mats.metal, [0, -0.115, 0]);
      addPart(steerAxis, new THREE.BoxGeometry(0.024, 0.11, 0.015), mats.metal, [0, -0.17, 0]);
      addPart(steerAxis, new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), mats.accent, [0, -0.115, 0], [Math.PI / 2, 0, 0]);

      // Driver & Co-Driver Racing Bucket Seats
      const seatZ = cabinZ - 0.14;
      [-1, 1].forEach((side) => {
        const sx = side * (bodyW * 0.22);
        const seatGroup = new THREE.Group();
        seatGroup.position.set(sx, floorY + 0.07, seatZ);
        intGroup.add(seatGroup);
        // Base cushion
        addPart(seatGroup, new THREE.BoxGeometry(0.26, 0.07, 0.28), mats.seat, [0, 0.03, 0.02], [0, 0, 0], {
          label: side === 1 ? 'Racing Bucket Seats' : null, category: 'interior'
        });
        // Backrest + side bolsters
        addPart(seatGroup, new THREE.BoxGeometry(0.25, 0.42, 0.07), mats.seat, [0, 0.24, -0.10], [-0.16, 0, 0]);
        addPart(seatGroup, new THREE.BoxGeometry(0.04, 0.32, 0.12), mats.accent, [-0.12, 0.21, -0.05], [-0.16, 0, 0]);
        addPart(seatGroup, new THREE.BoxGeometry(0.04, 0.32, 0.12), mats.accent, [0.12, 0.21, -0.05], [-0.16, 0, 0]);
        // Harness straps
        addPart(seatGroup, new THREE.BoxGeometry(0.03, 0.34, 0.02), mats.secondary, [-0.06, 0.25, -0.06], [-0.16, 0, 0]);
        addPart(seatGroup, new THREE.BoxGeometry(0.03, 0.34, 0.02), mats.secondary, [0.06, 0.25, -0.06], [-0.16, 0, 0]);
      });

      const cageW = bodyW * 0.38;
      const cageTopY = floorY + cabinH + 0.22;
      const cageFrontZ = cabinZ + cabinLen * 0.34;
      const cageRearZ = cabinZ - cabinLen * 0.4;
      const floorPad = floorY + 0.06;
      const tubeR = 0.02;
      const corners = [
        { s: 1, z: cageFrontZ, fl: true },
        { s: -1, z: cageFrontZ, fl: true },
        { s: 1, z: cageRearZ, fl: false },
        { s: -1, z: cageRearZ, fl: false },
      ];
      corners.forEach((c) => {
        const x = c.s * cageW;
        const topY = c.fl ? cageTopY + tubeR * 0.55 : cageTopY;
        addTubeBetween(intGroup, x, floorPad, c.z, x, topY, c.z, tubeR, mats.rollCage,
          c.s === 1 && !c.fl ? { label: 'Tubular Roll Cage', category: 'interior' } : {});
        addCageJoint(intGroup, x, cageTopY, c.z, tubeR, mats.rollCage);
        addCageJoint(intGroup, x, floorPad, c.z, tubeR, mats.rollCage);
      });
      addTubeBetween(intGroup, cageW, cageTopY, cageFrontZ, cageW, cageTopY, cageRearZ, tubeR, mats.rollCage);
      addTubeBetween(intGroup, -cageW, cageTopY, cageFrontZ, -cageW, cageTopY, cageRearZ, tubeR, mats.rollCage);
      addTubeBetween(intGroup, -cageW, cageTopY, cageFrontZ, cageW, cageTopY, cageFrontZ, tubeR, mats.rollCage);
      addTubeBetween(intGroup, -cageW, cageTopY, cageRearZ, cageW, cageTopY, cageRearZ, tubeR, mats.rollCage);
      const rearBarZ = cageRearZ + 0.08;
      addTubeBetween(intGroup, -cageW, cageTopY, rearBarZ, cageW, floorPad, rearBarZ, tubeR, mats.rollCage);
      addTubeBetween(intGroup, cageW, cageTopY, rearBarZ, -cageW, floorPad, rearBarZ, tubeR, mats.rollCage);
      addCageJoint(intGroup, -cageW, cageTopY, rearBarZ, tubeR, mats.rollCage);
      addCageJoint(intGroup, cageW, cageTopY, rearBarZ, tubeR, mats.rollCage);
      addCageJoint(intGroup, -cageW, floorPad, rearBarZ, tubeR, mats.rollCage);
      addCageJoint(intGroup, cageW, floorPad, rearBarZ, tubeR, mats.rollCage);
      addCageJoint(intGroup, 0, cageTopY, cageFrontZ, tubeR, mats.rollCage);
      addCageJoint(intGroup, 0, cageTopY, cageRearZ, tubeR, mats.rollCage);

      // Driver cockpit camera coordinates
      driverEyePos.set(driverX, floorY + 0.48, seatZ - 0.06);
      driverLookTarget.set(driverX, floorY + 0.34, dashZ + 1.2);
    }

    function buildRallyCar(root, mats) {
      const arch = state.archetype;
      normalizeBodyDims(state);
      const LL = state.lowerBodyLength;
      const WL = state.lowerBodyWidth;
      const LU = state.upperBodyLength;
      const WU = state.upperBodyWidth;
      const WB = state.wheelbase;
      const RH = state.rideHeight;
      const FW = state.fenderWidth;
      const CH = state.cabinHeight;
      const HS = state.hoodSlope;
      const WS = state.wingSize;

      const lowerH = 0.28;
      const bodyY = RH + lowerH / 2;
      const frontAxleZ = WB / 2;
      const rearAxleZ = -WB / 2;

      // 1. Chassis Floorpan & Lower Tub
      addPart(root, new THREE.BoxGeometry(WL * 0.94, 0.08, LL * 0.96), mats.carbon, [0, RH + 0.04, 0], [0, 0, 0], {
        label: 'Chassis Floorpan'
      });

      // Side Skirts (left & right)
      [-1, 1].forEach(s => {
        addPart(root, new THREE.BoxGeometry(0.08, 0.14, WB * 0.72), mats.secondary, [s * (WL / 2 + 0.02), RH + 0.10, 0], [0, 0, 0], { shell: true });
      });

      // Lower body side panels (leave open cabin core)
      [-1, 1].forEach(s => {
        addPart(root, new THREE.BoxGeometry(0.08, lowerH, LL * 0.92), mats.primary, [s * (WL / 2 - 0.04), bodyY, 0], [0, 0, 0], { shell: true });
      });

      // 2. Hood / Bonnet (sloped — lower footprint)
      const hoodLen = LL * 0.34;
      const hoodZ = LL / 2 - hoodLen / 2 - 0.05;
      addPart(root, new THREE.BoxGeometry(WL * 0.92, 0.10, hoodLen), mats.primary, [0, RH + lowerH - 0.02 - HS * 0.14, hoodZ], [HS, 0, 0], {
        shell: true, label: 'Sloped Hood & Vent'
      });
      // Hood Vent / Louvers
      addPart(root, new THREE.BoxGeometry(WL * 0.36, 0.04, hoodLen * 0.35), mats.carbon, [0, RH + lowerH + 0.02 - HS * 0.12, hoodZ - 0.04], [HS, 0, 0], { shell: true });

      // 3. Front Bumper, Splitter & Grille
      const frontZ = LL / 2;
      addPart(root, new THREE.BoxGeometry(WL + FW * 0.8, 0.18, 0.14), mats.primary, [0, RH + 0.14, frontZ - 0.02], [0, 0, 0], { shell: true });
      addPart(root, new THREE.BoxGeometry(WL * 0.65, 0.10, 0.06), mats.carbon, [0, RH + 0.16, frontZ + 0.04]);
      // Front Splitter
      addPart(root, new THREE.BoxGeometry(WL + FW * 1.1, 0.035, 0.18), mats.carbon, [0, RH + 0.03, frontZ + 0.05], [0, 0, 0], {
        label: 'Front Splitter'
      });

      // Headlights
      [-1, 1].forEach(s => {
        addPart(root, new THREE.BoxGeometry(0.18, 0.09, 0.05), mats.headlight, [s * (WL * 0.36), RH + 0.21, frontZ + 0.03]);
      });

      // 4-Lamp Rally Light Pod (on Group B, Wedge Coupe, Dakar)
      if (arch === 'groupB' || arch === 'wedgeCoupe' || arch === 'dakarRaid') {
        const podZ = frontZ + 0.06;
        const podY = RH + 0.27;
        addPart(root, new THREE.BoxGeometry(WL * 0.56, 0.06, 0.10), mats.carbon, [0, podY - 0.02, podZ - 0.02], [0, 0, 0], {
          label: '4-Lamp Rally Pod'
        });
        [-0.21, -0.07, 0.07, 0.21].forEach(lx => {
          const lampGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10);
          lampGeo.rotateX(Math.PI / 2);
          addPart(root, lampGeo, mats.headlight, [lx * WL, podY + 0.02, podZ + 0.02]);
        });
      }

      // Dakar Bullbar & Skidplate
      if (arch === 'dakarRaid') {
        addPart(root, new THREE.BoxGeometry(WL * 0.6, 0.04, 0.28), mats.metal, [0, RH + 0.01, frontZ + 0.04], [-0.45, 0, 0]);
        addPart(root, new THREE.CylinderGeometry(0.02, 0.02, WL * 0.72, 6), mats.darkMetal, [0, RH + 0.24, frontZ + 0.12], [0, 0, Math.PI / 2], {
          label: 'Front Bullbar'
        });
        [-1, 1].forEach(s => {
          addPart(root, new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), mats.darkMetal, [s * WL * 0.32, RH + 0.14, frontZ + 0.12]);
        });
      }

      // 4. Widebody Box Fender Flares / Arches
      const flareW = FW;
      const flareH = 0.22;
      const flareL = state.wheelRadius * 2.15;
      [-1, 1].forEach(s => {
        // Front flare
        addPart(root, new THREE.BoxGeometry(flareW, flareH, flareL), mats.primary, [s * (WL / 2 + flareW / 2 - 0.02), RH + 0.18, frontAxleZ], [0, 0, 0], {
          shell: true, label: (s === 1) ? 'Widebody Fenders' : null
        });
        // Rear flare
        addPart(root, new THREE.BoxGeometry(flareW * 1.15, flareH * 1.05, flareL * 1.05), mats.primary, [s * (WL / 2 + flareW / 2 - 0.01), RH + 0.19, rearAxleZ], [0, 0, 0], {
          shell: true
        });
        // Mudflaps behind rear wheels
        addPart(root, new THREE.BoxGeometry(state.tireWidth * 0.95, 0.16, 0.02), mats.accent, [s * (WL / 2 + flareW * 0.35), RH + 0.05, rearAxleZ - state.wheelRadius - 0.05], [0.12, 0, 0]);
      });

      // 5. Cabin, Roof, Pillars & Recessed Tinted Glass (upper footprint)
      const isHatch = arch === 'wrcHatch' || arch === 'dakarRaid';
      const cabinLen = isHatch ? LU * 0.48 : LU * 0.40;
      const cabinZ = isHatch ? -LU * 0.14 : -LU * 0.06;
      const roofY = RH + lowerH + CH;
      const roofW = WU * 0.78;
      const roofLen = isHatch ? cabinLen * 0.85 : cabinLen * 0.68;

      // Roof panel
      addPart(root, new THREE.BoxGeometry(roofW, 0.05, roofLen), mats.primary, [0, roofY, cabinZ - (isHatch ? 0.06 : 0.02)], [0, 0, 0], {
        shell: true, label: 'Roof & Scoop'
      });
      // Roof Scoop (Rally) or Roof Rack + Lightbar (Dakar)
      if (arch === 'dakarRaid') {
        addPart(root, new THREE.BoxGeometry(roofW * 0.85, 0.06, roofLen * 0.85), mats.darkMetal, [0, roofY + 0.06, cabinZ - 0.06], [0, 0, 0], { shell: true });
        addPart(root, new THREE.BoxGeometry(roofW * 0.72, 0.05, 0.05), mats.headlight, [0, roofY + 0.09, cabinZ + roofLen * 0.34], [0, 0, 0], { shell: true });
        // Side Snorkel
        addPart(root, new THREE.CylinderGeometry(0.028, 0.028, CH + 0.12, 6), mats.darkMetal, [WU / 2 + 0.04, RH + lowerH + CH * 0.5, cabinZ + cabinLen * 0.44], [0.22, 0, 0]);
      } else {
        addPart(root, new THREE.BoxGeometry(0.18, 0.07, 0.24), mats.secondary, [0, roofY + 0.045, cabinZ + 0.06], [0, 0, 0], { shell: true });
      }

      // A-Pillars & Windshield
      const wsZ = cabinZ + cabinLen * 0.45;
      addPart(root, new THREE.BoxGeometry(roofW * 0.96, CH * 1.12, 0.03), mats.glass, [0, RH + lowerH + CH * 0.48, wsZ], [-0.42, 0, 0], { glass: true });
      [-1, 1].forEach(s => {
        addPart(root, new THREE.BoxGeometry(0.045, CH * 1.15, 0.045), mats.primary, [s * (roofW * 0.49), RH + lowerH + CH * 0.48, wsZ], [-0.42, 0, s * 0.14], { shell: true });
        // Side Windows (tinted glass)
        addPart(root, new THREE.BoxGeometry(0.025, CH * 0.88, roofLen * 0.95), mats.glass, [s * (roofW * 0.51), RH + lowerH + CH * 0.46, cabinZ - 0.04], [0, 0, s * 0.14], { glass: true });
        // C-Pillars
        addPart(root, new THREE.BoxGeometry(0.05, CH * 1.12, 0.08), mats.primary, [s * (roofW * 0.49), RH + lowerH + CH * 0.48, cabinZ - cabinLen * 0.45], [isHatch ? 0.25 : 0.55, 0, s * 0.14], { shell: true });
        // Side Mirrors
        addPart(root, new THREE.BoxGeometry(0.10, 0.06, 0.07), mats.secondary, [s * (WU / 2 + 0.04), RH + lowerH + 0.08, wsZ - 0.04], [0, 0, 0], { shell: true });
      });

      // Rear Window / Louvered Deck
      const rwZ = cabinZ - cabinLen * 0.46;
      addPart(root, new THREE.BoxGeometry(roofW * 0.94, CH * 1.05, 0.03), mats.glass, [0, RH + lowerH + CH * 0.48, rwZ], [isHatch ? 0.25 : 0.58, 0, 0], { glass: true });
      if (arch === 'wedgeCoupe') {
        for (let i = 0; i < 4; i++) {
          addPart(root, new THREE.BoxGeometry(roofW * 0.88, 0.02, 0.08), mats.carbon, [0, RH + lowerH + CH * (0.25 + i * 0.2), rwZ - 0.04 + i * 0.06], [0.58, 0, 0], { shell: true });
        }
      }

      // Rear Deck / Trunk
      const rearZ = -LL / 2;
      if (!isHatch) {
        const trunkLen = LL * 0.26;
        addPart(root, new THREE.BoxGeometry(WL * 0.92, 0.12, trunkLen), mats.primary, [0, RH + lowerH - 0.04, rearZ + trunkLen / 2 + 0.04], [0, 0, 0], { shell: true });
      }

      // 6. Rear Bumper, Taillights, Diffuser & Twin Exhausts
      addPart(root, new THREE.BoxGeometry(WL + FW * 0.7, 0.18, 0.14), mats.primary, [0, RH + 0.15, rearZ + 0.02], [0, 0, 0], { shell: true });
      // Taillight bar
      [-1, 1].forEach(s => {
        addPart(root, new THREE.BoxGeometry(0.24, 0.08, 0.04), mats.taillight, [s * (WL * 0.34), RH + 0.21, rearZ - 0.04]);
      });
      // Diffuser
      addPart(root, new THREE.BoxGeometry(WL * 0.76, 0.10, 0.14), mats.carbon, [0, RH + 0.06, rearZ - 0.03], [0, 0, 0], {
        label: 'Rear Diffuser & Exhaust'
      });
      // Twin Exhaust Pipes
      [-0.14, 0.14].forEach(ex => {
        const exGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.14, 8);
        exGeo.rotateX(Math.PI / 2);
        addPart(root, exGeo, mats.metal, [ex, RH + 0.06, rearZ - 0.08]);
      });

      // Dakar Rear Spare Tire
      if (arch === 'dakarRaid') {
        const spareGeo = new THREE.CylinderGeometry(state.wheelRadius * 0.85, state.wheelRadius * 0.85, state.tireWidth * 0.85, 14);
        spareGeo.rotateX(Math.PI / 2);
        addPart(root, spareGeo, mats.tire, [0, RH + 0.36, rearZ - 0.12], [0, 0, 0], { label: 'Rear Spare Tire', tire: true });
      }

      // 7. Rear Wing / Spoiler + support struts (all rally archetypes with wingSize)
      if (WS > 0.05) {
        const strutH = state.wingStrutHeight != null ? state.wingStrutHeight : 1.0;
        const strutR = state.wingStrutReach != null ? state.wingStrutReach : 1.0;
        const wingW = (Math.max(WL, WU) + FW * 0.6) * Math.min(1.15, 0.75 + WS * 0.25);
        const wingY = isHatch ? roofY + 0.04 : RH + lowerH + 0.22 * WS;
        const wingZ = rearZ + 0.08;
        const mountY = isHatch ? roofY - 0.02 : RH + lowerH + 0.08;
        const mountZ = rearZ - 0.02 + 0.12 * strutR;
        const strutLift = (wingY - mountY) * strutH;
        const strutW = wingW * 0.3 * strutR;
        addPart(root, new THREE.BoxGeometry(wingW, 0.035, 0.18 * WS), mats.secondary, [0, wingY, wingZ], [0.12, 0, 0], {
          label: 'Rear Aero Wing',
          partId: 'rear_aero_wing',
          rigidGroupMaster: 'rear_aero_wing',
        });
        [-1, 1].forEach((s) => {
          const side = s === 1 ? 'R' : 'L';
          addPart(root, new THREE.BoxGeometry(0.03, 0.18 * WS, 0.24 * WS), mats.primary, [s * wingW / 2, wingY - 0.02, wingZ], [0, 0, 0], {
            label: 'Rear Wing Endplate',
            partId: `rear_endplate_${side}`,
            rigidGroupMaster: 'rear_aero_wing',
          });
          if (arch === 'wrcHatch' || arch === 'dakarRaid') {
            const wingAttach = [s * wingW * 0.36, wingY - 0.02, wingZ + 0.02];
            const deckZ = arch === 'dakarRaid' ? rearZ + 0.14 : rwZ + 0.1;
            const deckY = roofY - 0.04;
            const bodyX = s * (roofW * 0.36);
            const mountTopY = deckY + 0.028;
            addPart(root, new THREE.BoxGeometry(0.09, 0.056, 0.085), mats.metal, [bodyX, deckY + 0.028, deckZ], [0, 0, s * 0.06], {
              label: s === 1 ? 'Wing Support Mount' : null,
              partId: `wing_mount_${side}`,
            });
            addTubeBetween(root, bodyX, mountTopY, deckZ, wingAttach[0], wingAttach[1], wingAttach[2], 0.026, mats.metal, {
              label: s === 1 ? 'Wing Support Strut' : null,
              partId: `wing_strut_${side}`,
              rigidGroupMaster: 'rear_aero_wing',
            });
            addPart(root, new THREE.BoxGeometry(0.06, 0.045, 0.07), mats.metal, [wingAttach[0], wingAttach[1] - 0.022, wingAttach[2]], [0, 0, 0], {
              partId: `wing_strut_cap_${side}`,
              rigidGroupMaster: 'rear_aero_wing',
            });
          } else if (!isHatch) {
            const footX = s * strutW;
            const wingAttach = [s * wingW * 0.36, wingY - 0.02, wingZ + 0.02];
            const foot = [footX, mountY, mountZ];
            addTubeBetween(root, foot[0], foot[1], foot[2], wingAttach[0], wingAttach[1], wingAttach[2], 0.018, mats.carbon, {
              label: s === 1 ? 'Wing Support Strut' : null,
              partId: `wing_strut_${side}`,
            });
            addPart(root, new THREE.BoxGeometry(0.03, 0.22 * WS, 0.10), mats.carbon, [s * wingW * 0.32, wingY - 0.11 * WS, wingZ + 0.02], [0, 0, 0], {
              label: 'Wing Strut Foot',
              partId: `rear_wing_strut_foot_${side}`,
            });
            addPart(root, new THREE.BoxGeometry(0.05, strutLift * 0.08, 0.06), mats.carbon, [footX, mountY + strutLift * 0.04, mountZ], [0, 0, 0], {
              partId: `wing_strut_base_${side}`,
            });
          }
        });
      }

      // 8. Build Full Rally Interior
      buildRallyInterior(root, mats, {
        floorY: RH + 0.04,
        bodyW: WU,
        cabinZ,
        cabinLen,
        cabinH: CH
      });

      // 9. Build 4 Wheels + Steering Pivots + Axles
      const trackHalf = WL / 2 + FW * 0.25;
      const wheelY = state.wheelRadius;
      // Front & Rear Axles
      addPart(root, new THREE.CylinderGeometry(0.03, 0.03, trackHalf * 1.9, 6), mats.darkMetal, [0, wheelY, frontAxleZ], [0, 0, Math.PI / 2]);
      addPart(root, new THREE.CylinderGeometry(0.03, 0.03, trackHalf * 1.9, 6), mats.darkMetal, [0, wheelY, rearAxleZ], [0, 0, Math.PI / 2]);

      const corners = [
        { x:  trackHalf, z: frontAxleZ, front: true,  left: true },
        { x: -trackHalf, z: frontAxleZ, front: true,  left: false },
        { x:  trackHalf, z: rearAxleZ,  front: false, left: true },
        { x: -trackHalf, z: rearAxleZ,  front: false, left: false }
      ];
      corners.forEach(c => {
        const wPivot = buildWheelAssembly(mats, c.front, c.left, false);
        wPivot.position.set(c.x, wheelY, c.z);
        root.add(wPivot);
      });

      carMaxHeight = roofY + 0.28;
    }

    function buildF1Car(root, mats) {
      normalizeBodyDims(state);
      const L = state.lowerBodyLength;
      const W = state.lowerBodyWidth;
      const WB = state.wheelbase;
      const RH = state.rideHeight;
      const SP = state.fenderWidth;
      const WS = state.wingSize;
      const frontAxleZ = WB / 2;
      const rearAxleZ = -WB / 2;
      const trackHalf = W / 2 + SP + state.tireWidth * 0.72;
      const wheelY = state.wheelRadius;

      addPart(root, new THREE.BoxGeometry(W + SP * 1.9, 0.035, L * 0.66), mats.carbon, [0, RH + 0.02, -0.05], [0, 0, 0], {
        label: 'Ground-Effect Floor',
      });

      const tubZ = 0.02;
      addPart(root, new THREE.BoxGeometry(W * 0.72, 0.24, L * 0.4), mats.primary, [0, RH + 0.15, tubZ], [0, 0, 0], { shell: true });
      const noseLen = L * 0.36;
      const noseZ = L / 2 - noseLen / 2 - 0.12;
      addPart(root, new THREE.BoxGeometry(W * 0.38, 0.14, noseLen), mats.primary, [0, RH + 0.13, noseZ], [0.14, 0, 0], {
        shell: true, label: 'Nose Cone',
      });

      const fwZ = L / 2 - 0.04;
      const fwW = trackHalf * 1.95;
      addPart(root, new THREE.BoxGeometry(fwW, 0.03, 0.22), mats.primary, [0, RH + 0.04, fwZ], [0.06, 0, 0], {
        label: 'Multi-Element Front Wing',
      });
      addPart(root, new THREE.BoxGeometry(fwW * 0.92, 0.025, 0.12), mats.secondary, [0, RH + 0.08, fwZ - 0.07], [0.22, 0, 0]);
      [-1, 1].forEach((s) => {
        addPart(root, new THREE.BoxGeometry(0.03, 0.16, 0.28), mats.carbon, [s * fwW / 2, RH + 0.1, fwZ - 0.02]);
      });

      [-1, 1].forEach((s) => {
        addPart(root, new THREE.BoxGeometry(SP, 0.22, L * 0.34), mats.primary, [s * (W * 0.36 + SP / 2), RH + 0.15, -0.14], [0, 0, 0], {
          shell: true, label: s === 1 ? 'Sculpted Sidepods' : null,
        });
        addPart(root, new THREE.BoxGeometry(SP * 0.85, 0.15, 0.05), mats.carbon, [s * (W * 0.36 + SP / 2), RH + 0.16, -0.14 + L * 0.17]);
      });

      const seatZ = -0.02;
      const cockpitY = RH + 0.22;
      const dashZ = seatZ + 0.38;
      addPart(root, new THREE.BoxGeometry(W * 0.5, 0.18, 0.06), mats.carbon, [0, cockpitY + 0.12, dashZ], [-0.38, 0, 0], { shell: true });
      addPart(root, new THREE.BoxGeometry(W * 0.42, 0.04, 0.14), mats.secondary, [0, cockpitY + 0.2, dashZ - 0.04], [-0.42, 0, 0], { shell: true });
      addPart(root, new THREE.CylinderGeometry(0.11, 0.11, 0.028, 12), mats.carbon, [0, cockpitY + 0.1, dashZ - 0.08], [1.15, 0, 0], { shell: true });
      [-1, 1].forEach((s) => {
        addPart(root, new THREE.BoxGeometry(0.06, 0.24, 0.44), mats.primary, [s * W * 0.36, cockpitY + 0.08, seatZ + 0.02], [0, 0, 0.08], {
          shell: true,
        });
        addPart(root, new THREE.BoxGeometry(0.22, 0.08, 0.26), mats.seat, [s * W * 0.14, cockpitY + 0.05, seatZ - 0.02], [-0.1, 0, s * 0.06], { shell: true });
      });
      addPart(root, new THREE.BoxGeometry(W * 0.48, 0.05, 0.34), mats.carbon, [0, cockpitY + 0.2, seatZ - 0.1], [-0.12, 0, 0], { shell: true });

      const airboxY = RH + 0.46;
      addPart(root, new THREE.BoxGeometry(0.2, 0.14, 0.28), mats.primary, [0, airboxY, -0.22], [0, 0, 0], {
        shell: true, label: 'Airbox & T-Cam',
      });
      addPart(root, new THREE.BoxGeometry(0.12, 0.08, 0.05), mats.carbon, [0, airboxY + 0.02, -0.06]);
      addPart(root, new THREE.BoxGeometry(0.03, 0.08, 0.03), mats.carbon, [0, airboxY + 0.12, -0.18]);
      addPart(root, new THREE.BoxGeometry(0.2, 0.02, 0.03), mats.accent, [0, airboxY + 0.16, -0.18]);

      const coverZ0 = -0.32;
      const coverZ1 = -L * 0.34;
      addPart(root, new THREE.BoxGeometry(W * 0.52, 0.12, 0.42), mats.secondary, [0, RH + 0.3, coverZ0], [-0.08, 0, 0], { shell: true });
      addPart(root, new THREE.BoxGeometry(W * 0.42, 0.1, L * 0.22), mats.secondary, [0, RH + 0.34, coverZ1], [-0.04, 0, 0], {
        shell: true, label: 'Engine Cover',
      });
      addPart(root, new THREE.BoxGeometry(0.05, 0.2, L * 0.28), mats.secondary, [0, RH + 0.38, -0.58], [0.06, 0, 0], { shell: true });

      const haloY = RH + 0.39;
      const haloZ = seatZ + 0.14;
      const pillarBaseY = cockpitY + 0.06;
      const pillarTopY = haloY - 0.02;
      const pillarH = pillarTopY - pillarBaseY;
      [-1, 1].forEach((s) => {
        const px = s * W * 0.21;
        addTubeBetween(root, px, pillarBaseY, haloZ - 0.04, px, pillarTopY, haloZ + 0.02, 0.022, mats.carbon);
        addCageJoint(root, px, pillarTopY, haloZ + 0.02, 0.022, mats.carbon);
      });
      addTubeBetween(root, 0, pillarBaseY + pillarH * 0.35, haloZ + 0.16, 0, pillarTopY, haloZ + 0.04, 0.02, mats.carbon);
      const haloR = W * 0.36;
      const haloGeo = new THREE.TorusGeometry(haloR, 0.02, 8, 24, Math.PI);
      haloGeo.rotateY(Math.PI / 2);
      addPart(root, haloGeo, mats.carbon, [0, haloY, haloZ + 0.04], [0, 0, Math.PI], {
        label: 'Halo Safety Bar',
      });
      addPart(root, new THREE.CylinderGeometry(0.024, 0.024, 0.05, 8), mats.carbon, [0, haloY, haloZ + haloR + 0.02], [Math.PI / 2, 0, 0]);

      const rearZ = -L / 2 + 0.08;
      addPart(root, new THREE.BoxGeometry(W * 0.95, 0.12, 0.22), mats.carbon, [0, RH + 0.08, rearZ + 0.06]);
      addPart(root, new THREE.BoxGeometry(0.05, 0.09, 0.04), mats.taillight, [0, RH + 0.12, rearZ - 0.06]);

      if (WS > 0.05) {
        const strutH = state.wingStrutHeight != null ? state.wingStrutHeight : 1.0;
        const rwW = (W + SP * 1.3) * Math.min(1.2, 0.75 + WS * 0.25);
        const rwY = RH + 0.44;
        addPart(root, new THREE.BoxGeometry(rwW, 0.03, 0.18), mats.primary, [0, rwY, rearZ], [0.12, 0, 0], {
          label: 'DRS Rear Wing',
        });
        addPart(root, new THREE.BoxGeometry(rwW * 0.96, 0.025, 0.1), mats.secondary, [0, rwY + 0.06, rearZ - 0.04], [0.28, 0, 0]);
        addPart(root, new THREE.BoxGeometry(0.04, 0.3 * strutH, 0.12), mats.carbon, [0, rwY - 0.14 * strutH, rearZ + 0.04], [0.18, 0, 0]);
        [-1, 1].forEach((s) => {
          addPart(root, new THREE.BoxGeometry(0.03, 0.24, 0.24), mats.carbon, [s * rwW / 2, rwY - 0.05, rearZ]);
        });
      }

      addPart(root, new THREE.BoxGeometry(0.28, 0.06, 0.44), mats.seat, [0, RH + 0.07, seatZ + 0.04], [0, 0, 0], {
        label: 'Monocoque Seat', category: 'interior',
      });
      addPart(root, new THREE.BoxGeometry(0.26, 0.3, 0.06), mats.seat, [0, RH + 0.2, seatZ - 0.14], [-0.45, 0, 0]);
      addPart(root, new THREE.BoxGeometry(0.05, 0.09, 0.02), mats.metal, [-0.05, RH + 0.12, 0.42], [-0.3, 0, 0]);
      addPart(root, new THREE.BoxGeometry(0.05, 0.09, 0.02), mats.metal, [0.05, RH + 0.12, 0.42], [-0.3, 0, 0]);

      const f1WheelGroup = new THREE.Group();
      f1WheelGroup.position.set(0, RH + 0.26, 0.24);
      f1WheelGroup.rotation.x = -0.22;
      root.add(f1WheelGroup);
      steeringWheelMesh = f1WheelGroup;
      addPart(f1WheelGroup, new THREE.BoxGeometry(0.2, 0.11, 0.025), mats.carbon, [0, 0, 0], [0, 0, 0], {
        label: 'F1 Steering Wheel', category: 'interior',
      });
      addPart(f1WheelGroup, new THREE.BoxGeometry(0.09, 0.05, 0.03), mats.glowCyan, [0, -0.005, -0.004]);
      addPart(f1WheelGroup, new THREE.BoxGeometry(0.11, 0.015, 0.03), mats.glowAmber, [0, 0.036, -0.004]);
      [-0.095, 0.095].forEach((gx) => {
        addPart(f1WheelGroup, new THREE.BoxGeometry(0.028, 0.11, 0.035), mats.accent, [gx, 0, 0]);
      });

      driverEyePos.set(0, RH + 0.34, seatZ + 0.02);
      driverLookTarget.set(0, RH + 0.3, dashZ + 0.55);

      const corners = [
        { x: trackHalf, z: frontAxleZ, front: true, left: true },
        { x: -trackHalf, z: frontAxleZ, front: true, left: false },
        { x: trackHalf, z: rearAxleZ, front: false, left: true },
        { x: -trackHalf, z: rearAxleZ, front: false, left: false },
      ];
      corners.forEach((c) => {
        const wPivot = buildWheelAssembly(mats, c.front, c.left, true);
        wPivot.position.set(c.x, wheelY, c.z);
        root.add(wPivot);
        const armLen = Math.abs(c.x) - W * 0.25;
        const armX = Math.sign(c.x) * (W * 0.25 + armLen / 2);
        addPart(root, new THREE.BoxGeometry(armLen, 0.022, 0.03), mats.carbon, [armX, wheelY + 0.05, c.z + 0.05]);
        addPart(root, new THREE.BoxGeometry(armLen, 0.022, 0.03), mats.carbon, [armX, wheelY - 0.04, c.z - 0.04]);
      });

      carMaxHeight = airboxY + 0.25;
    }

  function findObjectByPartId(root, partId) {
    let hit = null;
    root.traverse((o) => {
      if (hit || o.userData.v3PartId !== partId) return;
      hit = o;
    });
    return hit;
  }

  function findMeshByPartId(root, partId) {
    const o = findObjectByPartId(root, partId);
    return o && o.isMesh ? o : null;
  }

  function applyPartTransformToObject(obj, t) {
    if (!t || !obj) return;
    if (t.position) obj.position.fromArray(t.position);
    if (t.rotation) {
      if (t.rotation.length > 3 && typeof t.rotation[3] === 'string') {
        obj.rotation.order = t.rotation[3];
      }
      obj.rotation.fromArray(t.rotation);
    }
    if (t.scale) obj.scale.fromArray(t.scale);
  }

  const applyPartTransformToMesh = applyPartTransformToObject;

  function applyPartTransforms(root) {
    const tr = state.partTransforms;
    if (tr && typeof tr === 'object') {
      root.traverse((o) => {
        if (!o.userData.v3PartId) return;
        const t = tr[o.userData.v3PartId];
        if (!t) return;
        if (o.isMesh || o.isGroup) applyPartTransformToObject(o, t);
      });
    }
    if (findMeshByPartId(root, 'wing_strut_R') && state.wingStrutBaselines && state.wingStrutBaselines.wing_strut_R) {
      syncWingStrutTransformsFromSliders(root);
    }
  }

  const RIGID = global.SPVRigidPartGroups;

  function resolveGizmoTarget(root, mesh) {
    if (!mesh || !root) return mesh;
    const pid = mesh.userData.v3PartId;
    const rigidMaster = RIGID && RIGID.rigidMasterForPartId(pid);
    if (rigidMaster) {
      const m = findObjectByPartId(root, rigidMaster);
      if (m) return m;
    }
    const masterId = mesh.userData.v3RigidGroupMaster;
    if (masterId) {
      const m = findObjectByPartId(root, masterId);
      if (m) return m;
    }
    const corner = mesh.userData.v3WheelCorner || (RIGID && RIGID.wheelCornerFromPartId(pid));
    if (corner) {
      const asm = findObjectByPartId(root, `wheel_assembly_${corner}`);
      if (asm) return asm;
    }
    return mesh;
  }

  function mirrorWheelCornerTransforms(corner) {
    if (!RIGID) return;
    const partner = RIGID.mirrorPartnerCorner(corner);
    if (!partner || !RIGID.sameAxle(corner, partner)) return;
    if (!state.partTransforms) state.partTransforms = {};
    RIGID.wheelAssemblyPartIds(corner).forEach((srcId, i) => {
      const dstId = RIGID.wheelAssemblyPartIds(partner)[i];
      const src = state.partTransforms[srcId];
      if (src) state.partTransforms[dstId] = RIGID.mirrorTransformAcrossCenterline(src);
    });
  }

  function applyMirroredWheelTransformsToRoot(root, corner) {
    if (!RIGID) return;
    const partner = RIGID.mirrorPartnerCorner(corner);
    if (!partner) return;
    RIGID.wheelAssemblyPartIds(partner).forEach((id) => {
      const t = state.partTransforms && state.partTransforms[id];
      const o = findObjectByPartId(root, id);
      if (t && o) applyPartTransformToObject(o, t);
    });
  }

  function mirrorWingStrutTransforms(fromSide) {
    if (!RIGID || !fromSide) return;
    const toSide = RIGID.wingStrutPartnerSide(fromSide);
    if (!toSide) return;
    const srcId = RIGID.wingStrutPartId(fromSide);
    const dstId = RIGID.wingStrutPartId(toSide);
    if (!state.partTransforms) state.partTransforms = {};
    if (!state.wingStrutBaselines) state.wingStrutBaselines = {};
    const srcT = state.partTransforms[srcId];
    if (srcT) {
      state.partTransforms[dstId] = RIGID.mirrorWingStrutTransform(srcT);
    }
    const srcB = state.wingStrutBaselines[srcId];
    if (srcB) {
      state.wingStrutBaselines[dstId] = RIGID.mirrorWingStrutTransform(srcB);
    }
  }

  function applyMirroredWingStrutTransformsToRoot(root, fromSide) {
    if (!RIGID || !root || !fromSide) return;
    const dstId = RIGID.wingStrutPartId(RIGID.wingStrutPartnerSide(fromSide));
    const t = state.partTransforms && state.partTransforms[dstId];
    const o = findObjectByPartId(root, dstId);
    if (t && o) applyPartTransformToObject(o, t);
  }

  function capturePartTransform(node) {
    if (!node || !node.userData.v3PartId) return;
    if (!state.partTransforms) state.partTransforms = {};
    const pid = node.userData.v3PartId;
    state.partTransforms[pid] = {
      position: node.position.toArray(),
      rotation: node.rotation.toArray(),
      scale: node.scale.toArray(),
    };
    if (isWingStrutPartId(pid)) {
      if (!state.wingStrutBaselines) state.wingStrutBaselines = {};
      state.wingStrutBaselines[pid] = JSON.parse(JSON.stringify(state.partTransforms[pid]));
      state.wingStrutHeight = 1;
      state.wingStrutReach = 1;
    }
  }

  function afterGizmoTransform(node, root) {
    if (!node) return;
    const pid = node.userData.v3PartId;
    capturePartTransform(node);
    if (pid === 'rear_aero_wing' && root) {
      node.updateWorldMatrix(true, true);
      const now = node.getWorldPosition(new THREE.Vector3());
      const prev = state.wingSpoilerDragWorld
        ? new THREE.Vector3().fromArray(state.wingSpoilerDragWorld)
        : now.clone();
      const delta = now.clone().sub(prev);
      if (delta.lengthSq() > 1e-10) {
        if (!state.wingDragOffset) state.wingDragOffset = [0, 0, 0];
        state.wingDragOffset[0] += delta.x;
        state.wingDragOffset[1] += delta.y;
        state.wingDragOffset[2] += delta.z;
        shiftLeftStrutTop(root, delta);
      }
      const tips = {};
      const meshL = findMeshByPartId(root, 'wing_strut_L');
      const meshR = findMeshByPartId(root, 'wing_strut_R');
      if (meshL) tips.L = strutTipWorld(meshL);
      if (meshR) tips.R = strutTipWorld(meshR);
      weldWingPieces(root, node, tips);
      state.wingSpoilerDragWorld = now.toArray();
      return;
    }
    const strutSide = RIGID && RIGID.wingStrutSideFromPartId(pid);
    if (strutSide && pid !== 'rear_aero_wing' && root) {
      mirrorWingStrutTransforms(strutSide);
      applyMirroredWingStrutTransformsToRoot(root, strutSide);
    }
    const corner = node.userData.v3WheelCorner || (RIGID && RIGID.wheelCornerFromPartId(pid));
    if (corner && root) {
      mirrorWheelCornerTransforms(corner);
      applyMirroredWheelTransformsToRoot(root, corner);
    }
  }

  function setPartColor(partId, hex) {
    if (!partId) return;
    if (!state.partColors) state.partColors = {};
    state.partColors[partId] = hex;
  }

  function attachPartClones(root) {
    const list = state.partClones;
    if (!Array.isArray(list) || !list.length) return;
    const removed = new Set(state.removedPartIds || []);
    list.forEach((c) => {
      if (!c || !c.id || !c.sourcePartId) return;
      if (removed.has(c.id)) return;
      const src = findMeshByPartId(root, c.sourcePartId);
      if (!src) return;
      const mesh = src.clone();
      mesh.userData.v3PartId = c.id;
      mesh.userData.v3Clone = true;
      mesh.userData.v3SourcePartId = c.sourcePartId;
      mesh.userData.v3Pickable = true;
      root.add(mesh);
    });
    applyPartTransforms(root);
  }

  function registerPartClone(sourceMesh) {
    const sourcePartId = sourceMesh.userData.v3Clone
      ? sourceMesh.userData.v3SourcePartId
      : sourceMesh.userData.v3PartId;
    if (!sourcePartId) return null;
    if (!state.partClones) state.partClones = [];
    const id = `clone_${state.partClones.length + 1}_${Date.now().toString(36)}`;
    const entry = {
      id,
      sourcePartId,
      position: sourceMesh.position.toArray(),
      rotation: sourceMesh.rotation.toArray(),
      scale: sourceMesh.scale.toArray(),
    };
    entry.position[0] += 0.08;
    state.partClones.push(entry);
    if (!state.partTransforms) state.partTransforms = {};
    state.partTransforms[id] = {
      position: entry.position.slice(),
      rotation: entry.rotation.slice(),
      scale: entry.scale.slice(),
    };
    return id;
  }

  function removePartById(partId) {
    if (!partId) return false;
    if (!state.removedPartIds) state.removedPartIds = [];
    if (!state.removedPartIds.includes(partId)) state.removedPartIds.push(partId);
    if (state.partClones) state.partClones = state.partClones.filter((c) => c.id !== partId);
    if (state.partTransforms && state.partTransforms[partId]) {
      delete state.partTransforms[partId];
    }
    return true;
  }

  function applyRemovedParts(root) {
    const removed = new Set(state.removedPartIds || []);
    if (!removed.size) return;
    const drop = [];
    root.traverse((o) => {
      if (o.isMesh && o.userData.v3PartId && removed.has(o.userData.v3PartId)) drop.push(o);
    });
    drop.forEach((mesh) => {
      if (mesh.parent) mesh.parent.remove(mesh);
      if (mesh.geometry) mesh.geometry.dispose();
    });
  }

  function rebuildCar() {
    partIdSeq = 0;
    steeringPivots = []; spinningWheels = []; steeringWheelMesh = null; steeringWheelSteerAxis = null;
    shellMeshes = []; glassMeshes = []; labeledParts = [];
    const carRoot = new THREE.Group();
    const mats = {
      primary: makeMat(state.primaryColor, { shininess: 35 }),
      secondary: makeMat(state.secondaryColor, { shininess: 30 }),
      accent: makeMat(state.accentColor, { shininess: 40 }),
      carbon: makeMat(0x1e2436, { shininess: 18 }),
      darkMetal: makeMat(0x2d3548, { shininess: 22 }),
      metal: makeMat(0x94a3b8, { shininess: 65 }),
      tire: makeMat(0x181a24, { shininess: 6 }),
      rim: makeMat(state.archetype === 'groupB' ? 0xfacc15 : 0xe2e8f0, { shininess: 55 }),
      glass: makeMat(0x0f172a, { transparent: true, opacity: 0.58, shininess: 90 }),
      headlight: makeMat(0xfef9c3, { emissive: 0xca8a04, shininess: 80 }),
      taillight: makeMat(0xef4444, { emissive: 0x991b1b, shininess: 60 }),
      interiorDark: makeMat(0x1c2030, { shininess: 10 }),
      seat: makeMat(0x282e42, { shininess: 12 }),
      rollCage: makeMat(0xf8fafc, { shininess: 45 }),
      glowCyan: makeMat(0x38bdf8, { emissive: 0x0284c7 }),
      glowAmber: makeMat(0xfbbf24, { emissive: 0xd97706 }),
    };
    if (state.archetype === 'f1GP') buildF1Car(carRoot, mats);
    else buildRallyCar(carRoot, mats);
    applyPartTransforms(carRoot);
    attachPartClones(carRoot);
    applyRemovedParts(carRoot);
    if (!state.wingSpoilerBaseline || !state.wingSpoilerBaseline.rear_aero_wing) {
      captureWingSpoilerBaseline(carRoot);
    }
    applySteeringIk(carRoot, state.steerAngle);
    applyCutawayState();
    updateSlicePlane();
    return carRoot;
  }

  function applyCutawayState() {
    shellMeshes.forEach((m) => {
      m.visible = !state.cutaway;
    });
    glassMeshes.forEach((m) => {
      m.visible = !state.cutaway;
    });
  }

  function updateSlicePlane() {
    if (state.slicePercent >= 100) {
      slicePlane.constant = 10;
    } else {
      slicePlane.constant = (state.slicePercent / 100) * carMaxHeight;
    }
  }

  function toggleCutaway() {
    state.cutaway = !state.cutaway;
    applyCutawayState();
    return state.cutaway;
  }

  const STEER_PIVOT_GAIN = 0.35;

  function applySteerAngleToRoot(root, steerNorm) {
    if (!root) return;
    const mode = state.steerDriveMode || 'front';
    const ang = (steerNorm || 0) * STEER_PIVOT_GAIN;
    root.traverse((o) => {
      if (!o.userData || !o.userData.steerPivot) return;
      const axle = o.userData.steerAxle || 'front';
      let active = false;
      if (mode === 'front') active = axle === 'front';
      else if (mode === 'rear') active = axle === 'rear';
      else if (mode === 'four') active = true;
      o.rotation.y = active ? ang : 0;
    });
  }

  function applySteeringIk(root, steerNorm) {
    const ang = (steerNorm || 0) * STEER_PIVOT_GAIN;
    applySteerAngleToRoot(root, steerNorm);
    if (steeringWheelSteerAxis) {
      steeringWheelSteerAxis.rotation.z = ang;
    }
    if (!root) return;
    const marker = findObjectByPartId(root, 'steering_wheel_marker');
    if (marker) {
      marker.getWorldPosition(_ikWorldA);
    } else if (steeringWheelSteerAxis) {
      steeringWheelSteerAxis.getWorldPosition(_ikWorldA);
    } else {
      return;
    }
    ['FL', 'FR'].forEach((corner) => {
      const rod = findMeshByPartId(root, `tie_rod_${corner}`);
      if (!rod || !rod.parent) return;
      rod.parent.getWorldPosition(_ikWorldB);
      _ikLocal.copy(_ikWorldA).sub(_ikWorldB);
      const len = _ikLocal.length();
      if (len < 1e-4) return;
      rod.rotation.set(0, Math.atan2(_ikLocal.x, _ikLocal.z), Math.asin(Math.max(-1, Math.min(1, _ikLocal.y / len))), 'YXZ');
    });
  }

  function createCarRoot() { return rebuildCar(); }
  function applyBuildState(patch) {
    if (!patch) return state;
    Object.assign(state, patch);
    normalizeBodyDims(state);
    if (patch.cutaway !== undefined || patch.slicePercent !== undefined) {
      applyCutawayState();
      updateSlicePlane();
    }
    return state;
  }
  function loadArchetype(arch) {
    const p = PRESETS[arch];
    if (!p) return state;
    Object.assign(state, p);
    state.lowerBodyLength = p.bodyLength;
    state.lowerBodyWidth = p.bodyWidth;
    state.upperBodyLength = p.bodyLength;
    state.upperBodyWidth = p.bodyWidth;
    state.bodyDimsLinked = true;
    normalizeBodyDims(state);
    return state;
  }
  function getBuildState() {
    return Object.assign({}, state);
  }

  /** Scene-editor document slice (merged into catalog JSON on save). */
  function getSceneDocument() {
    return {
      partTransforms: state.partTransforms || {},
      partClones: state.partClones || [],
      removedPartIds: state.removedPartIds || [],
      cameraView: state.cameraView || null,
    };
  }

  function applySceneDocument(doc) {
    if (!doc) return state;
    if (doc.partTransforms) state.partTransforms = doc.partTransforms;
    if (doc.partClones) state.partClones = doc.partClones;
    if (doc.removedPartIds) state.removedPartIds = doc.removedPartIds;
    if (doc.cameraView) state.cameraView = doc.cameraView;
    return state;
  }

  function countPickableMeshes(root) {
    let n = 0;
    root.traverse((o) => {
      if (o.isMesh && o.userData.v3Pickable !== false) n += 1;
    });
    return n;
  }
  function setCarBakeView(root, view) {
    if (!root) return;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const shell = !!o.userData.v3Shell;
      const glass = !!o.userData.v3Glass;
      const interior = !!o.userData.v3Interior;
      if (view === 'exterior') {
        o.visible = true;
      } else if (view === 'cockpit') {
        o.visible = !shell && !glass;
      } else {
        o.visible = true;
      }
    });
  }
  return {
    createCarRoot,
    applySteerAngleToRoot,
    applySteeringIk,
    captureWingSpoilerBaseline,
    setPartColor,
    setCarBakeView,
    applyBuildState,
    loadArchetype,
    getBuildState,
    applyCutawayState,
    updateSlicePlane,
    toggleCutaway,
    capturePartTransform,
    afterGizmoTransform,
    resolveGizmoTarget,
    findObjectByPartId,
    registerPartClone,
    removePartById,
    findMeshByPartId,
    applyPartTransforms,
    getSceneDocument,
    applySceneDocument,
    countPickableMeshes,
    driverEyePos,
    driverLookTarget,
    state,
    PRESETS,
    LIVERIES,
    GEOM_SLIDER_DEFS,
    BODY_DIM_SLIDER_DEFS,
    normalizeBodyDims,
    captureWingStrutBaselines,
    captureWingStrutPins,
    normalizeWingStrutsFromRight,
    syncWingStrutTransformsFromSliders,
    enforceWingStrutHardRig,
    isWingStrutPartId,
  };
}
global.SPVPixelGarageBuilder = {
  factory,
  installViewportShadowRig,
  applyViewportMeshShadows,
};
})(typeof window !== 'undefined' ? window : globalThis);
