import { existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const defaultBuildRoot = join(root, 'build', 'Wiki');
export const buildRoot = resolve(root, process.env.WIKI_PREVIEW_BUILD_DIR || defaultBuildRoot);
export const previewBuildRoot = process.env.WIKI_PREVIEW_BUILD_DIR
  ? buildRoot
  : join(root, 'build', 'WikiPreview');

const processTemplatesName = process.platform === 'win32'
  ? 'ProcessTemplates.exe'
  : 'ProcessTemplates';
const processTemplates = join(root, 'bin', processTemplatesName);
const processTemplateArgs = [
  '-s', 'Wiki',
  '-v', 'DoombubblesTweaks',
  '-v', 'build/DoombubblesTweaks/Localization',
  '-v', 'WoWDeathKnight',
  '-v', 'build/WoWDeathKnight/Localization',
  '-v', 'WoWSubclasses',
  '-v', 'build/WoWSubclasses/Localization',
  '-v', 'Spellcrafting',
  '-v', 'build/Spellcrafting/Localization'
];
function run(command, args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', code => code === 0
      ? resolvePromise()
      : reject(new Error(`${command} exited with code ${code}`)));
  });
}

export async function buildWiki({ incremental = false, outputRoot = buildRoot } = {}) {
  if (!existsSync(processTemplates)) {
    throw new Error(
      `Missing ${processTemplates}; build ProcessTemplates for ${process.platform} before building the Wiki.`
    );
  }

  const destination = relative(root, outputRoot);
  const args = [...processTemplateArgs, '-d', destination];
  if (outputRoot !== defaultBuildRoot) args.push('-r', `${destination}-values.yaml`);
  if (incremental) args.push('--incremental');
  await run(processTemplates, args);
  console.log('Wiki Markdown updated.');
}
