/**
 * SPV mod loader — static-site scaffold (Path B).
 *
 * HARD CONSTRAINT: GitHub Pages = pure static. No Node, no build step, no server APIs.
 * Discovery uses fetch() on relative URLs only (mods/manifest.json → per-mod config).
 * TAURI-NOTE: optional fs.readdir + native cache is a separate layer; never required here.
 */
(function (global) {
  'use strict';

  const ORIGIN = { OFFICIAL: 'official', COMMUNITY: 'community' };
  const KIND = {
    CAR: 'car',
    TRACK: 'track',
    COSMETIC: 'cosmetic',
    SCRIPT: 'script',
    GARAGE_PRESET: 'garage_preset',
  };

  const state = {
    modsRoot: 'mods/',
    manifestUrl: 'mods/manifest.json',
    communityModeEnabled: false,
    mods: [],
    lastError: null,
  };

  function configCandidates(folder) {
    const base = state.modsRoot + folder + '/';
    return [base + 'mod.json', base + 'mod.ini', base + 'mod.cfg'];
  }

  function detectFormat(path) {
    if (path.endsWith('.json')) return 'json';
    if (path.endsWith('.ini')) return 'ini';
    if (path.endsWith('.cfg')) return 'cfg';
    return null;
  }

  function parseIniOrCfg(text) {
    const out = { _sections: {} };
    let section = '_flat';
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      const t = line.trim();
      if (!t || t.startsWith(';') || t.startsWith('#')) continue;
      const sec = /^\[(.+)\]$/.exec(t);
      if (sec) {
        section = sec[1];
        out._sections[section] = out._sections[section] || {};
        continue;
      }
      const kv = /^([^=]+)=(.*)$/.exec(t);
      if (!kv) continue;
      const key = kv[1].trim();
      const val = kv[2].trim().replace(/^["']|["']$/g, '');
      const target = section === '_flat' ? out : out._sections[section];
      target[key] = val;
    }
    return out;
  }

  function normalizeRecord(folder, parsed, format) {
    const flat = format === 'json' ? parsed : { ...parsed, ...(parsed._sections && parsed._sections.mod) };
    const id = String(flat.id || folder);
    const originRaw = (flat.origin || flat.Origin || 'community').toLowerCase();
    const origin = originRaw === 'official' ? ORIGIN.OFFICIAL : ORIGIN.COMMUNITY;
    return {
      id,
      name: String(flat.name || id),
      version: String(flat.version || '0.0.0'),
      origin,
      kind: String(flat.kind || KIND.COSMETIC),
      folder,
      requires: {
        communityMode: flat.requires_community_mode === 'true' ||
          flat.requires_community_mode === true ||
          flat.requires_community_mode === '1' ||
          !!(parsed._sections && parsed._sections.requires && parsed._sections.requires.community_mode === 'true') ||
          origin === ORIGIN.COMMUNITY && flat.kind === 'garage_preset',
      },
      entry: flat.entry ? String(flat.entry) : undefined,
      preset: flat.preset || undefined,
      raw: parsed,
    };
  }

  async function fetchText(url) {
    const fetchFn = typeof fetch !== 'undefined' ? fetch : globalThis.fetch;
    if (!fetchFn) throw new Error('fetch_unavailable');
    const res = await fetchFn(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error('fetch_failed:' + url + ':' + res.status);
    return res.text();
  }

  async function loadConfigForFolder(folder) {
    for (const url of configCandidates(folder)) {
      try {
        const text = await fetchText(url);
        const format = detectFormat(url);
        if (format === 'json') return normalizeRecord(folder, JSON.parse(text), format);
        if (format === 'ini' || format === 'cfg') return normalizeRecord(folder, parseIniOrCfg(text), format);
      } catch (e) {
        if (String(e.message || e).startsWith('fetch_failed:')) continue;
        throw e;
      }
    }
    return null;
  }

  function isModActive(mod) {
    if (mod.origin === ORIGIN.OFFICIAL) return true;
    if (mod.requires && mod.requires.communityMode && !state.communityModeEnabled) return false;
    return state.communityModeEnabled;
  }

  const api = {
    ORIGIN,
    KIND,
    configure(opts) {
      if (opts.modsRoot) state.modsRoot = opts.modsRoot.endsWith('/') ? opts.modsRoot : opts.modsRoot + '/';
      if (opts.manifestUrl) state.manifestUrl = opts.manifestUrl;
    },
    setCommunityMode(enabled) { state.communityModeEnabled = !!enabled; },
    getCommunityMode() { return state.communityModeEnabled; },
    async discover() {
      state.mods = [];
      state.lastError = null;
      let folders = [];
      try {
        const manifest = JSON.parse(await fetchText(state.manifestUrl));
        folders = Array.isArray(manifest.mods) ? manifest.mods.map(String) : [];
      } catch (e) {
        state.lastError = e;
        return { ok: false, mods: [], error: 'manifest_unavailable' };
      }
      for (const folder of folders) {
        if (folder.startsWith('_')) continue;
        try {
          const rec = await loadConfigForFolder(folder);
          if (rec) state.mods.push(rec);
        } catch (e) {
          console.warn('[SPVModLoader] skip', folder, e);
        }
      }
      return { ok: true, mods: state.mods.slice() };
    },
    listMods(opts) {
      const all = opts && opts.includeInactive ? state.mods : state.mods.filter(isModActive);
      return all.map((m) => ({
        id: m.id, name: m.name, version: m.version, origin: m.origin, kind: m.kind, folder: m.folder, active: isModActive(m),
      }));
    },
    getMod(id) { return state.mods.find((m) => m.id === id) || null; },
    async applyRegistered(_hooks) {
      const active = state.mods.filter(isModActive);
      return { ok: true, applied: active.length, pending: true };
    },
    importGaragePresetFromObject(preset, meta) {
      if (!state.communityModeEnabled) return { ok: false, reason: 'community_mode_off' };
      const rec = {
        id: meta && meta.id ? meta.id : 'import_' + Date.now(),
        name: (meta && meta.name) || 'Imported garage preset',
        version: '0.0.0',
        origin: ORIGIN.COMMUNITY,
        kind: KIND.GARAGE_PRESET,
        folder: '(inline)',
        requires: { communityMode: true },
        preset,
        raw: { inline: true },
      };
      state.mods.push(rec);
      return { ok: true, mod: rec };
    },
  };

  global.SPVModLoader = api;
})(typeof window !== 'undefined' ? window : globalThis);