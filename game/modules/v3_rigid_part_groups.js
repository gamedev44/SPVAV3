/**
 * Rigid assembly registry + wheel mirror helpers (centerline X mirror).
 */
(function (global) {
  'use strict';

  const WHEEL_MIRROR = { FL: 'FR', FR: 'FL', RL: 'RR', RR: 'RL' };

  const WHEEL_ASSEMBLY_SUFFIXES = ['wheel_assembly', 'wheel_tire', 'wheel_hub', 'tie_rod'];

  function wheelCornerFromPartId(partId) {
    if (!partId) return null;
    const m = String(partId).match(/_((?:FL|FR|RL|RR))$/);
    return m ? m[1] : null;
  }

  function mirrorPartnerCorner(corner) {
    return WHEEL_MIRROR[corner] || null;
  }

  function sameAxle(a, b) {
    return a && b && a.charAt(0) === b.charAt(0);
  }

  function mirrorTransformAcrossCenterline(t) {
    if (!t) return null;
    const pos = t.position
      ? [-t.position[0], t.position[1], t.position[2]]
      : [0, 0, 0];
    const rot = t.rotation
      ? [-t.rotation[0], -t.rotation[1], -t.rotation[2]]
      : [0, 0, 0];
    if (t.rotation && t.rotation.length > 3 && typeof t.rotation[3] === 'string') {
      rot.push(t.rotation[3]);
    }
    const scale = t.scale ? t.scale.slice() : [1, 1, 1];
    return { position: pos, rotation: rot, scale };
  }

  function wheelAssemblyPartIds(corner) {
    return WHEEL_ASSEMBLY_SUFFIXES.map((p) => `${p}_${corner}`);
  }

  const WING_STRUT_SIDES = ['L', 'R'];

  function wingStrutPartId(side) {
    return `wing_strut_${side}`;
  }

  function wingStrutPartnerSide(side) {
    return side === 'L' ? 'R' : side === 'R' ? 'L' : null;
  }

  function wingStrutSideFromPartId(partId) {
    if (partId === 'wing_strut_L') return 'L';
    if (partId === 'wing_strut_R') return 'R';
    return null;
  }

  /** Mirror strut pose: equal length (scale.y), reach (z), height (y), lateral |x|; pin-compatible with centerline. */
  function mirrorWingStrutTransform(t) {
    if (!t) return null;
    const out = mirrorTransformAcrossCenterline(t);
    if (t.scale && out) {
      out.scale = t.scale.slice();
    }
    return out;
  }

  /** master partId → rigid followers (editor gizmo moves master; pick any member). */
  const RIGID_MASTERS = {
    rear_aero_wing: ['rear_aero_wing', 'rear_endplate_L', 'rear_endplate_R', 'wing_strut_cap_L', 'wing_strut_cap_R'],
    gear_shifter_lever: ['gear_shifter_lever', 'gear_shifter_bulb'],
    wheel_assembly_FL: ['wheel_tire_FL', 'wheel_hub_FL', 'tie_rod_FL'],
    wheel_assembly_FR: ['wheel_tire_FR', 'wheel_hub_FR', 'tie_rod_FR'],
    wheel_assembly_RL: ['wheel_tire_RL', 'wheel_hub_RL'],
    wheel_assembly_RR: ['wheel_tire_RR', 'wheel_hub_RR'],
  };

  function rigidMasterForPartId(partId) {
    if (!partId) return null;
    if (RIGID_MASTERS[partId]) return partId;
    const corner = wheelCornerFromPartId(partId);
    if (corner) {
      const asm = `wheel_assembly_${corner}`;
      if (RIGID_MASTERS[asm]) return asm;
    }
    for (const [master, members] of Object.entries(RIGID_MASTERS)) {
      if (members.includes(partId)) return master;
    }
    return null;
  }

  global.SPVRigidPartGroups = {
    WHEEL_MIRROR,
    WHEEL_ASSEMBLY_SUFFIXES,
    wheelCornerFromPartId,
    mirrorPartnerCorner,
    sameAxle,
    mirrorTransformAcrossCenterline,
    wheelAssemblyPartIds,
    WING_STRUT_SIDES,
    wingStrutPartId,
    wingStrutPartnerSide,
    wingStrutSideFromPartId,
    mirrorWingStrutTransform,
    RIGID_MASTERS,
    rigidMasterForPartId,
  };
})(typeof window !== 'undefined' ? window : globalThis);