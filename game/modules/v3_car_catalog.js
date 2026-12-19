/**
 * Save / load catalog for Pixel Garage procedural cars (local JSON + localStorage).
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'spv_pixel_garage_catalog_v1';
  const FORMAT = 'spv-pixel-garage-car';
  const VERSION = 1;

  const ARCHETYPE_LABELS = {
    wrcHatch: 'WRC Modern Hatchback',
    wedgeCoupe: 'Classic Wedge Rally Coupe',
    groupB: 'Group B Widebody Rally',
    dakarRaid: 'Safari Raid Truck',
    f1GP: 'Formula 1 GP',
  };

  /** Human / game-facing base model reference key stored in exported JSON */
  const BASE_MODEL_REF = {
    wrcHatch: 'hatchback',
    wedgeCoupe: 'wedge_rally_coupe',
    groupB: 'groupB_widebody',
    dakarRaid: 'dakar_safari_raid',
    f1GP: 'f1_gp',
  };

  const DEFAULT_ENGINE = {
    wrcHatch: { engineType: 'I4', cylinders: 4, displacementL: 1.6, powerHP: 380 },
    wedgeCoupe: { engineType: 'V6', cylinders: 6, displacementL: 2.5, powerHP: 320 },
    groupB: { engineType: 'I4', cylinders: 4, displacementL: 2.1, powerHP: 450 },
    dakarRaid: { engineType: 'V6', cylinders: 6, displacementL: 3.8, powerHP: 340 },
    f1GP: { engineType: 'V6', cylinders: 6, displacementL: 1.6, powerHP: 1000 },
  };

  const BUILD_KEYS = [
    'archetype', 'livery', 'bodyLength', 'bodyWidth',
    'lowerBodyLength', 'lowerBodyWidth', 'upperBodyLength', 'upperBodyWidth', 'bodyDimsLinked',
    'wheelbase', 'rideHeight',
    'fenderWidth', 'cabinHeight', 'hoodSlope', 'wingSize', 'wheelRadius', 'tireWidth',
    'primaryColor', 'secondaryColor', 'accentColor', 'wingStrutHeight', 'wingStrutReach',
    'cutaway', 'slicePercent', 'steerDriveMode',
    'engineType', 'cylinders', 'displacementL', 'powerHP',
  ];

  function readStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function writeStore(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function snapshot(state, name) {
    const arch = state.archetype || 'wrcHatch';
    const eng = DEFAULT_ENGINE[arch] || { engineType: 'V6', cylinders: 6, displacementL: 2.0, powerHP: 300 };
    const build = {};
    BUILD_KEYS.forEach((k) => {
      if (state[k] !== undefined) build[k] = state[k];
    });
    build.engineType = build.engineType || eng.engineType;
    build.cylinders = build.cylinders || eng.cylinders;
    build.displacementL = build.displacementL != null ? build.displacementL : eng.displacementL;
    build.powerHP = build.powerHP != null ? build.powerHP : eng.powerHP;
    if (state.partTransforms && Object.keys(state.partTransforms).length) {
      build.partTransforms = state.partTransforms;
    }
    if (state.partClones && state.partClones.length) {
      build.partClones = state.partClones;
    }
    if (state.cameraView) {
      build.cameraView = state.cameraView;
    }
    if (state.removedPartIds && state.removedPartIds.length) {
      build.removedPartIds = state.removedPartIds;
    }
    if (state.partColors && Object.keys(state.partColors).length) {
      build.partColors = state.partColors;
    }
    build.editor = {
      partTransforms: build.partTransforms || {},
      partClones: build.partClones || [],
      removedPartIds: build.removedPartIds || [],
      cameraView: build.cameraView || null,
    };
    return {
      format: FORMAT,
      version: VERSION,
      savedAt: new Date().toISOString(),
      name: String(name || arch).trim() || arch,
      archetype: arch,
      baseModel: BASE_MODEL_REF[arch] || arch,
      archetypeLabel: ARCHETYPE_LABELS[arch] || arch,
      build,
      stats: {
        bodyLength: build.bodyLength,
        bodyWidth: build.bodyWidth,
        wheelbase: build.wheelbase,
        rideHeight: build.rideHeight,
        wheelRadius: build.wheelRadius,
        wingSize: build.wingSize,
      },
      engine: {
        engineType: build.engineType,
        cylinders: build.cylinders,
        displacementL: build.displacementL,
        powerHP: build.powerHP,
      },
    };
  }

  function resolveArchetype(rec) {
    if (rec.build && rec.build.archetype) return rec.build.archetype;
    if (rec.archetype) return rec.archetype;
    const bm = rec.baseModel || (rec.build && rec.build.baseModel);
    if (bm) {
      const hit = Object.keys(BASE_MODEL_REF).find((k) => BASE_MODEL_REF[k] === bm);
      if (hit) return hit;
    }
    return null;
  }

  function validate(rec) {
    if (!rec || rec.format !== FORMAT) return null;
    if (!rec.build || typeof rec.build !== 'object') return null;
    if (!resolveArchetype(rec)) return null;
    return rec;
  }

  function applyToState(state, rec) {
    const b = rec.build;
    const arch = resolveArchetype(rec);
    if (arch) state.archetype = arch;
    BUILD_KEYS.forEach((k) => {
      if (b[k] !== undefined) state[k] = b[k];
    });
    if (b.engineType) state.engineType = b.engineType;
    if (b.cylinders) state.cylinders = b.cylinders;
    if (b.displacementL != null) state.displacementL = b.displacementL;
    if (b.powerHP != null) state.powerHP = b.powerHP;
    if (b.partTransforms) state.partTransforms = b.partTransforms;
    if (b.partClones) state.partClones = b.partClones;
    if (b.removedPartIds) state.removedPartIds = b.removedPartIds;
    if (b.cameraView) state.cameraView = b.cameraView;
    const legL = b.bodyLength;
    const legW = b.bodyWidth;
    if (b.lowerBodyLength == null && legL != null) state.lowerBodyLength = legL;
    if (b.lowerBodyWidth == null && legW != null) state.lowerBodyWidth = legW;
    if (b.upperBodyLength == null && legL != null) state.upperBodyLength = legL;
    if (b.upperBodyWidth == null && legW != null) state.upperBodyWidth = legW;
    if (b.bodyDimsLinked == null) state.bodyDimsLinked = true;
    if (state.lowerBodyLength != null) state.bodyLength = state.lowerBodyLength;
    if (state.lowerBodyWidth != null) state.bodyWidth = state.lowerBodyWidth;
    if (b.steerDriveMode == null) state.steerDriveMode = 'front';
    if (b.partColors) state.partColors = b.partColors;
    if (b.editor) {
      if (b.editor.partTransforms) state.partTransforms = b.editor.partTransforms;
      if (b.editor.partClones) state.partClones = b.editor.partClones;
      if (b.editor.removedPartIds) state.removedPartIds = b.editor.removedPartIds;
      if (b.editor.cameraView) state.cameraView = b.editor.cameraView;
    }
    return state;
  }

  function list() {
    return readStore().map((r) => ({
      name: r.name,
      archetype: r.archetype,
      savedAt: r.savedAt,
      engine: r.engine,
    }));
  }

  function save(state, name) {
    const rec = snapshot(state, name);
    const store = readStore();
    const idx = store.findIndex((x) => x.name.toLowerCase() === rec.name.toLowerCase());
    if (idx >= 0) store[idx] = rec;
    else store.push(rec);
    writeStore(store);
    return rec;
  }

  function loadByName(name) {
    const hit = readStore().find((x) => x.name.toLowerCase() === String(name).toLowerCase());
    return hit ? validate(hit) : null;
  }

  function remove(name) {
    const store = readStore().filter((x) => x.name.toLowerCase() !== String(name).toLowerCase());
    writeStore(store);
  }

  function downloadJson(rec) {
    const blob = new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(rec.name || 'car').replace(/[^\w\-]+/g, '_')}.spv-car.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function parseUploadFile(text) {
    return validate(JSON.parse(text));
  }

  /** Default on-disk .spv-car.json per archetype (relative to v3_pixel_garage_builder.html). */
  /** Drivable red hatch in the V18 ramp scene. Blue groupB stays procedural. */
  const FINISHED_DRIVE_GLB = {
    wrcHatch: 'blender_bases/SM_Hatchback_Fixed.glb',
  };

  const ARCHETYPE_DEFAULT_CAR_URL = {
    wrcHatch: 'core/Hatchback_Base_Start.spv-car.json',
  };

  async function fetchArchetypeDefault(arch) {
    const url = ARCHETYPE_DEFAULT_CAR_URL[arch];
    if (!url) return null;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return null;
      return validate(JSON.parse(await res.text()));
    } catch (_) {
      return null;
    }
  }

  function seedPresets() {
    const presets = Object.keys(ARCHETYPE_LABELS);
    const store = readStore();
    presets.forEach((arch) => {
      const label = ARCHETYPE_LABELS[arch];
      if (store.some((s) => s.name === label)) return;
      const stub = { archetype: arch, ...(global.SPVPixelGarageBuilder && global.SPVPixelGarageBuilder.PRESETS
        ? global.SPVPixelGarageBuilder.PRESETS[arch]
        : {}) };
      save(stub, label);
    });
  }

  global.SPVPixelGarageCatalog = {
    ARCHETYPE_LABELS,
    BASE_MODEL_REF,
    DEFAULT_ENGINE,
    snapshot,
    save,
    loadByName,
    list,
    remove,
    applyToState,
    downloadJson,
    parseUploadFile,
    fetchArchetypeDefault,
    ARCHETYPE_DEFAULT_CAR_URL,
    FINISHED_DRIVE_GLB,
    resolveArchetype,
    seedPresets,
  };
})(typeof window !== 'undefined' ? window : globalThis);