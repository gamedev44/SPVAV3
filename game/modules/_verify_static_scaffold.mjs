import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function run() {
  const g = { __SPV_NATIVE_CACHE__: { enabled: false } };
  globalThis.fetch = async (url) => {
    const rel = url.replace(/^\.\//, '').replace(/\//g, path.sep);
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) throw new Error(`fetch_failed:${url}:404`);
    return { ok: true, text: async () => fs.readFileSync(file, 'utf8') };
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'modules/mod_loader.js'), 'utf8'), {
    globalThis: g,
    window: g,
    console,
    fetch: globalThis.fetch,
  });
  g.SPVModLoader.configure({ modsRoot: 'mods/', manifestUrl: 'mods/manifest.json' });
  const disc = await g.SPVModLoader.discover();
  if (!disc.ok) throw new Error('discover failed');
  const mods = g.SPVModLoader.listMods({ includeInactive: true });
  if (mods.length < 2) throw new Error('expected 2 scaffold mods, got ' + mods.length);

  vm.runInNewContext(fs.readFileSync(path.join(root, 'modules/procedural_unlock_cache.js'), 'utf8'), {
    globalThis: g,
    window: g,
  });
  const cache = await g.SPVUnlockCache.cacheProceduralAssetIfUnlocked({ carId: 'x', owned: { x: true } });
  if (cache.reason !== 'static_no_persist') throw new Error('cache: ' + cache.reason);
  console.log('path_b_scaffold_ok', mods.map((m) => m.id).join(','));
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});