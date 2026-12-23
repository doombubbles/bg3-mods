# Wiki Preview

This directory contains the local Wiki preview shell. Vite serves the processed Markdown, while remark with its GitHub Flavored Markdown plugin renders pages and `_Sidebar.md` in the browser. GitHub Markdown CSS is the only stylesheet applied to article content.

From the repository root, install the preview dependencies once:

```powershell
npm --prefix scripts/wiki-preview install
```

Start the preview and source watcher:

```powershell
npm --prefix scripts/wiki-preview run wiki:preview
```

Vite listens on all network interfaces through `--host 0.0.0.0`. Open
`http://localhost:3003` on this computer or
`http://<host-lan-address>:3003` from another device. Changes under `Wiki`,
the documented mod sources, or their rendered localization rebuild
`build/WikiPreview`; Vite then reloads the preview automatically. The VS Code
Process Wiki task and `wiki:build` use `build/Wiki` by default.

The initial build populates the complete Markdown and image tree. While the
server is running, rebuilds preserve existing static images and copy only new
ones discovered by the incremental image sync. The preview serves Markdown
from the last successful build until the next build succeeds. If a rebuild
fails, its error appears in the terminal and the current preview stays available.

After every rebuild, successful or not, the incremental Wiki image sync runs in
the background over the rendered preview pages and `Wiki/!wikilinks.yaml`,
so image paths built by templates are found too. Only one image sync runs at a
time, and preview rebuilds wait for one second of quiet. Newly converted images
land under `Wiki`, which triggers another rebuild that copies them into the
preview. Existing converted images are left unchanged.

To run the same build watcher and preview server with Docker Compose, first
make sure `bin/ProcessTemplates` contains a Linux build of ProcessTemplates,
then run:

```powershell
npm --prefix scripts/wiki-preview run wiki:preview:docker
```

This runs `docker compose up -d` using
`scripts/wiki-preview/compose.yaml`. The service mounts the repository,
publishes the always-on preview directly to production port 4003, uses the Linux
ProcessTemplates binary automatically, and polls the bind mount for source
changes. It builds into `build/WikiDocker` so it can run alongside the local
preview. Open `http://<host-lan-address>:4003` from another device on the local
network. Caddy on `rainbow-jameso` reaches the LAN host at
`192.168.0.69:4003` and publishes it as `https://bg3.doombubbles.com`. The
setup does not create a persistent Windows port proxy.

Stop and remove the preview container with:

```powershell
docker compose -f scripts/wiki-preview/compose.yaml down
```

For a one-shot processed Wiki build without the web server or watcher, run:

```powershell
npm --prefix scripts/wiki-preview run wiki:build
```

## mod.io descriptions

Edit the templates in `Wiki/Descriptions`, then build the Wiki and export the
HTML. The exporter uses the same Markdown renderer as the preview and resolves
wiki links and images to absolute GitHub URLs. It checks the 50,000-character
limit against the final HTML.

```powershell
npm --prefix scripts/wiki-preview run wiki:build
node scripts/wiki-preview/wiki-description.mjs Spellcrafting
node scripts/wiki-preview/wiki-description.mjs --all --output-dir build/ModDescriptions
```

To use the current live preview output, set `WIKI_PREVIEW_BUILD_DIR` to
`build/WikiPreview` before running the exporter. To update a listing, set
`MODIO_ACCESS_TOKEN` to a write-enabled token and run:

```powershell
node scripts/wiki-preview/wiki-description.mjs Spellcrafting --publish
```

The **Wiki** workflow publishes all descriptions after uploading the wiki pages
and images. It reuses the Markdown built by that run. Store the token in the
`MODIO_ACCESS_TOKEN` Actions secret. Each request updates the listing's
`description` field using its mod's `PublishHandle` from `Values.yaml`.

## PDF export

To render one source Wiki page through the previewer and save it as a PDF under
`output`, run:

```powershell
npm --prefix scripts/wiki-preview run wiki:pdf -- Wiki/Death-Knight.md
```

The command rebuilds the processed Wiki first, waits for the page and its images
to finish rendering, and then writes `output/Death-Knight.pdf`. Paths beneath
`Wiki` are preserved beneath `output`. Install the PDF browser once after
installing dependencies:

```powershell
npx playwright install chromium
```
