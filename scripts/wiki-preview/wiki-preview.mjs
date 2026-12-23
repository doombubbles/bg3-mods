import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawn } from 'node:child_process';
import chokidar from 'chokidar';
import { buildRoot, buildWiki, root } from './wiki-build.mjs';

const previewRoot = join(root, 'scripts', 'wiki-preview');
const viteCli = join(previewRoot, 'node_modules', 'vite', 'bin', 'vite.js');
const viteConfig = join(previewRoot, 'vite.config.mjs');
const conceptRegistry = join('Wiki', '!wikilinks.yaml');
const incrementalImageSync = join(root, 'scripts', 'sync-bg3-wiki-images-incremental.sh');
const imageSyncCommand = process.platform === 'win32'
  ? join(root, 'bin', 'busybox.exe')
  : 'bash';
const imageSyncCommandArgs = process.platform === 'win32' ? ['bash'] : [];
const rebuildDebounceMs = 1000;

if (!existsSync(viteCli)) {
  throw new Error(
    'Preview dependencies are missing. Run npm --prefix scripts/wiki-preview install first.'
  );
}
if (!existsSync(incrementalImageSync)) {
  throw new Error(`Missing incremental Wiki image sync script: ${incrementalImageSync}`);
}
if (process.platform === 'win32' && !existsSync(imageSyncCommand)) {
  throw new Error(`Missing Bash runner: ${imageSyncCommand}`);
}

if (process.argv.includes('--build')) {
  await buildWiki();
  process.exit(0);
}

await buildWiki();

const { createServer } = await import('vite');
const server = await createServer({
  configFile: viteConfig,
  server: { host: '0.0.0.0' }
});
await server.listen();
server.printUrls();

let building = false;
let rebuildQueued = false;
let debounce;
let imageSyncRunning = false;
let imageSyncQueued = false;
const watchPaths = [
  join(root, 'Wiki'),
  join(root, 'DoombubblesTweaks'),
  join(root, 'WoWDeathKnight'),
  join(root, 'WoWSubclasses'),
  join(root, 'Spellcrafting'),
  join(root, 'build', 'DoombubblesTweaks', 'Localization'),
  join(root, 'build', 'WoWDeathKnight', 'Localization'),
  join(root, 'build', 'WoWSubclasses', 'Localization'),
  join(root, 'build', 'Spellcrafting', 'Localization')
];

async function rebuild() {
  if (building) {
    rebuildQueued = true;
    return;
  }
  building = true;
  try {
    await buildWiki({ incremental: true });
    server.ws.send({ type: 'full-reload' });
    console.log('Wiki preview reloaded.');
  } catch (error) {
    console.error(`Wiki rebuild failed: ${error.message}`);
  } finally {
    building = false;
    syncNewImages();
    if (rebuildQueued) {
      rebuildQueued = false;
      await rebuild();
    }
  }
}

function runIncrementalImageSync() {
  return new Promise((resolvePromise, reject) => {
    console.log('Checking rendered Wiki pages for new images...');

    const child = spawn(
      imageSyncCommand,
      [...imageSyncCommandArgs, incrementalImageSync, relative(root, buildRoot), conceptRegistry],
      { cwd: root, stdio: 'inherit' }
    );
    child.on('error', reject);
    child.on('exit', code => code === 0
      ? resolvePromise()
      : reject(new Error(`Image sync exited with code ${code}`)));
  });
}

// Scans the rendered pages so templated image paths are found, and the registry
// because a missing registry icon fails the build. Images added under Wiki/
// trigger the watcher, which rebuilds the pages that use them.
function syncNewImages() {
  if (imageSyncRunning) {
    imageSyncQueued = true;
    return;
  }
  imageSyncRunning = true;
  runIncrementalImageSync()
    .catch(error => console.error(`Incremental Wiki image sync failed: ${error.message}`))
    .finally(() => {
      imageSyncRunning = false;
      if (imageSyncQueued) {
        imageSyncQueued = false;
        syncNewImages();
      }
    });
}

const watcher = chokidar.watch(watchPaths, {
  ignoreInitial: true,
  usePolling: process.platform === 'linux',
  interval: process.platform === 'linux' ? 500 : undefined,
  ignored: path => path.includes(buildRoot)
});

watcher.on('all', (event, path) => {
  console.log(`Wiki source changed: ${path}`);
  clearTimeout(debounce);
  debounce = setTimeout(rebuild, rebuildDebounceMs);
});

syncNewImages();

async function shutdown() {
  clearTimeout(debounce);
  await watcher.close();
  await server.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
