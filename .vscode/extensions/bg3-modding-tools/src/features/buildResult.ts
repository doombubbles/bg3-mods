import type * as vscode from "vscode";
import { findBuildSelection } from "./buildResultSelection";
import { findMappedBuildSelection } from "./buildSourceMap";

const COMMAND = "bg3ModdingTools.openBuildResult";
const CONTEXT = "bg3ModdingTools.buildResultSources";

async function fileExists(vscodeApi: typeof vscode, uri: vscode.Uri): Promise<boolean> {
  try {
    const { type } = await vscodeApi.workspace.fs.stat(uri);
    return (type & vscodeApi.FileType.File) !== 0;
  } catch {
    return false;
  }
}

async function readBuildSourceMap(vscodeApi: typeof vscode, result: vscode.Uri): Promise<string | undefined> {
  const workspace = vscodeApi.workspace;
  const folder = workspace.getWorkspaceFolder(result);
  const relative = workspace.asRelativePath(result, false).replaceAll("\\", "/");
  if (!folder || !relative.startsWith("build/")) return undefined;
  const map = vscodeApi.Uri.joinPath(folder.uri, "build", ".sourcemaps", relative.slice(6) + ".map.json");
  try {
    return Buffer.from(await workspace.fs.readFile(map)).toString("utf8");
  } catch {
    return undefined;
  }
}

export async function buildResultFor(
  vscodeApi: typeof vscode,
  source: vscode.Uri
): Promise<vscode.Uri | undefined> {
  const workspace = vscodeApi.workspace;
  const folder = source.scheme === "file" && workspace.getWorkspaceFolder(source);
  if (!folder) {
    return undefined;
  }

  const segments = workspace.asRelativePath(source, false).replaceAll("\\", "/").split("/");
  const [mod, ...sourcePath] = segments;
  const filename = sourcePath.at(-1);
  if (!mod || !filename || filename.startsWith(".") || filename.endsWith(".tpl") ||
      filename.toLowerCase() === "!wikilinks.yaml") {
    return undefined;
  }

  // ProcessTemplates mirrors the source tree and serializes YAML as JSON.
  segments[segments.length - 1] = filename.replace(/\.ya?ml$/, ".json");
  const result = vscodeApi.Uri.joinPath(folder.uri, "build", ...segments);
  if (mod === "Wiki") {
    return /\.md$/i.test(filename) && await fileExists(vscodeApi, result) ? result : undefined;
  }
  const meta = vscodeApi.Uri.joinPath(folder.uri, mod, "Mods", mod, "meta.lsx");
  return (await fileExists(vscodeApi, result)) && (await fileExists(vscodeApi, meta))
    ? result : undefined;
}

export function registerBuildResultFeature(
  vscodeApi: typeof vscode,
  context: vscode.ExtensionContext
): void {
  const { commands, window, workspace } = vscodeApi;
  const { tabGroups } = window;
  const resourceFor = (tab: vscode.Tab | undefined): vscode.Uri | undefined => {
    const input = tab?.input;
    return input instanceof vscodeApi.TabInputText || input instanceof vscodeApi.TabInputCustom
      ? input.uri : undefined;
  };

  const watcher = workspace.createFileSystemWatcher("**/build/**", false, true, false);
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  let refreshId = 0;
  const scheduleRefresh = (): void => {
    const id = ++refreshId;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      const sources = tabGroups.all.map(({ activeTab }) => resourceFor(activeTab));
      const available = await Promise.all(sources.map(async (source) =>
        source && await buildResultFor(vscodeApi, source) ? [source.fsPath, source.path] : []
      ));
      if (id === refreshId) {
        await commands.executeCommand("setContext", CONTEXT, [...new Set(available.flat())]);
      }
    }, 75);
  };

  context.subscriptions.push(
    commands.registerCommand(COMMAND, async (
      source: vscode.Uri | undefined = resourceFor(tabGroups.activeTabGroup.activeTab)
    ) => {
      const sourceEditor = source && [window.activeTextEditor, ...window.visibleTextEditors]
        .find((editor) => editor?.document.uri.toString() === source.toString());
      const selection = sourceEditor?.selection;
      const sourceText = sourceEditor?.document.getText();
      const visibleRanges = sourceEditor?.visibleRanges ?? [];
      const focus = selection && (
        selection.isEmpty && !visibleRanges.some((range) => range.contains(selection.active))
          ? visibleRanges[0]?.start ?? selection.active
          : selection.start
      );
      const result = source && await buildResultFor(vscodeApi, source);
      if (!result) {
        scheduleRefresh();
        await window.showInformationMessage("No build result exists for this file.");
        return;
      }
      const matches = (tab: vscode.Tab | undefined): boolean =>
        resourceFor(tab)?.toString() === result.toString();
      const group = tabGroups.all.find(({ activeTab }) => matches(activeTab)) ??
        tabGroups.all.find(({ tabs }) => tabs.some(matches));
      const existingTab = group?.tabs.find(matches);
      const options: vscode.TextDocumentShowOptions = {
        viewColumn: group?.viewColumn,
        preview: existingTab?.isPreview ?? false
      };
      if (existingTab?.input instanceof vscodeApi.TabInputCustom) {
        await commands.executeCommand("vscode.openWith", result, existingTab.input.viewType, options);
      } else {
        if (sourceText !== undefined && selection && focus) {
          const document = await workspace.openTextDocument(result).then(undefined, () => undefined);
          const resultText = document?.getText();
          const sourceMap = document && await readBuildSourceMap(vscodeApi, result);
          const match = resultText === undefined ? undefined :
            (sourceMap && findMappedBuildSelection(sourceText, resultText, selection, focus, sourceMap)) ||
            findBuildSelection(sourceText, resultText, selection, focus);
          if (match) {
            options.selection = new vscodeApi.Range(
              match.start.line, match.start.character, match.end.line, match.end.character
            );
          }
        }
        await commands.executeCommand("vscode.open", result, options);
      }
    }),
    tabGroups.onDidChangeTabs(scheduleRefresh),
    tabGroups.onDidChangeTabGroups(scheduleRefresh),
    workspace.onDidChangeWorkspaceFolders(scheduleRefresh),
    watcher,
    watcher.onDidCreate(scheduleRefresh),
    watcher.onDidDelete(scheduleRefresh),
    { dispose() { ++refreshId; clearTimeout(refreshTimer); } }
  );
  scheduleRefresh();
}
