import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { buildRoot, root } from './wiki-build.mjs';
import { createWikiMarkdown } from './wiki-markdown.mjs';

const sourceDir = join(root, 'Wiki', 'Descriptions');
const wikiUrl = 'https://github.com/doombubbles/bg3-mods/wiki/';
const wikiAssetsUrl = 'https://raw.githubusercontent.com/wiki/doombubbles/bg3-mods/';
const apiUrl = 'https://g-6715.modapi.io/v1/games/6715/mods/';
const maxDescriptionLength = 50_000;
const usage = `Usage: npm --prefix scripts/wiki-preview run wiki:description -- <ModName | --all> [--output-dir DIR] [--publish]
Reads processed Markdown from build/Wiki/Descriptions. Preview writes HTML to stdout or DIR.
--publish updates mod.io using MODIO_ACCESS_TOKEN.`;

function absolutizeWikiUrls(modName) {
  const descriptionPage = new URL(`Descriptions/${encodeURIComponent(modName)}`, wikiUrl);

  function visit(node) {
    if (node.type === 'element') {
      for (const attribute of ['href', 'src']) {
        const value = node.properties[attribute];
        if (typeof value !== 'string' || !value || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) continue;

        if (value.startsWith('#')) {
          node.properties[attribute] = new URL(value, descriptionPage).href;
        } else {
          const path = value.replace(/^(?:\.\/|\/)/, '');
          const isAsset = attribute === 'src' || /^(?:Game|Gustav_Textures|Icons|images)\//.test(path);
          const target = isAsset ? path : path.replace(/\.md(?=[?#]|$)/i, '');
          node.properties[attribute] = new URL(target, isAsset ? wikiAssetsUrl : wikiUrl).href;
        }
      }
    }
    for (const child of node.children ?? []) visit(child);
  }

  return visit;
}

export async function renderDescription(markdown, modName) {
  // Multipart form fields use CRLF. Count and preview the same HTML that is sent.
  const html = String(await createWikiMarkdown().use(absolutizeWikiUrls, modName).process(markdown))
    .trim().replace(/\r\n?|\n/g, '\r\n');
  if (!html) throw new Error(`${modName}: Description is empty.`);
  if (html.length > maxDescriptionLength) {
    throw new Error(`${modName}: ${html.length} HTML characters exceeds the ${maxDescriptionLength}-character limit.`);
  }
  return html;
}

async function readPublishHandle(modName) {
  const source = await readFile(join(root, modName, 'Values.yaml'), 'utf8');
  // PublishHandle is a top-level quoted decimal string in each mod's Values.yaml.
  const matches = [...source.matchAll(/^PublishHandle:[ \t]*(['"])([1-9]\d*)\1[ \t]*(?:#[^\r\n]*)?\r?$/gm)];
  if (matches.length !== 1) throw new Error(`${modName}/Values.yaml must define one quoted numeric PublishHandle.`);
  return matches[0][2];
}

export async function publishDescription(modId, html, token, request = fetch) {
  const body = new FormData();
  body.set('description', html);
  const response = await request(new URL(modId, apiUrl), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(30_000)
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = result?.error?.message;
    throw new Error(`mod.io mod ${modId}: HTTP ${response.status}${detail ? ` (${detail})` : ''}`);
  }
  if (String(result?.id) !== modId || !result.description?.trim()) {
    throw new Error(`mod.io did not return an updated description for mod ${modId}.`);
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      all: { type: 'boolean' },
      publish: { type: 'boolean' },
      'output-dir': { type: 'string' }
    }
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (values.all ? positionals.length !== 0 : positionals.length !== 1) throw new Error(usage);
  if (values.all && !values.publish && !values['output-dir']) {
    throw new Error('Use --output-dir when previewing multiple descriptions.');
  }

  const names = (await readdir(sourceDir, { withFileTypes: true }))
    .filter(file => file.isFile() && /^[A-Za-z0-9_-]+\.md$/.test(file.name))
    .map(file => file.name.slice(0, -3))
    .sort();
  const selected = values.all ? names : positionals;
  if (selected.length === 0) throw new Error('No wiki description templates found.');
  for (const name of selected) {
    if (!names.includes(name)) throw new Error(`Unknown mod description ${name}. Choose from ${names.join(', ')}.`);
  }

  const token = process.env.MODIO_ACCESS_TOKEN?.trim();
  if (values.publish && !token) throw new Error('Set MODIO_ACCESS_TOKEN to publish descriptions.');

  const descriptions = await Promise.all(selected.map(async name => {
    const markdown = await readFile(join(buildRoot, 'Descriptions', `${name}.md`), 'utf8').catch(error => {
      if (error.code === 'ENOENT') throw new Error(`Missing built description for ${name}. Run the Wiki build first.`);
      throw error;
    });
    return {
      name,
      html: await renderDescription(markdown, name),
      modId: values.publish ? await readPublishHandle(name) : null
    };
  }));

  if (values['output-dir']) {
    const dir = resolve(root, values['output-dir']);
    await mkdir(dir, { recursive: true });
    for (const { name, html } of descriptions) {
      await writeFile(join(dir, `${name}.html`), html);
      console.error(`${name}: ${html.length} HTML characters`);
    }
  } else if (!values.publish) {
    console.log(descriptions[0].html);
  }

  if (values.publish) {
    for (const { name, html, modId } of descriptions) {
      await publishDescription(modId, html, token);
      console.log(`Published ${name} (${modId}, ${html.length} HTML characters).`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
