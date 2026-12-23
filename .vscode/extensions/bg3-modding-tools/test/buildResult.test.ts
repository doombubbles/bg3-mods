import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import type * as vscode from "vscode";
import { buildResultFor, registerBuildResultFeature } from "../src/features/buildResult";
import { findBuildSelection } from "../src/features/buildResultSelection";
import { findMappedBuildSelection } from "../src/features/buildSourceMap";

test("source maps follow expressions to the first occurrence and reject stale output", () => {
  const source = "é\n{{ . }}!";
  const result = "💡\nalpha!\nbeta!\n";
  const hash = (value: string) => createHash("sha256").update(value).digest("hex");
  const map = JSON.stringify({
    version: 1,
    sourceHash: hash(source),
    outputHash: hash(result),
    spans: [
      { sourceStart: 3, sourceEnd: 10, outputStart: 5, outputEnd: 10 },
      { sourceStart: 10, sourceEnd: 11, outputStart: 10, outputEnd: 11, literal: true },
      { sourceStart: 3, sourceEnd: 10, outputStart: 12, outputEnd: 16 },
      { sourceStart: 10, sourceEnd: 11, outputStart: 16, outputEnd: 17, literal: true }
    ]
  });
  const focus = { line: 1, character: 2 };
  const selection = { start: focus, end: { line: 1, character: 8 } };
  assert.deepEqual(findMappedBuildSelection(source.replaceAll("\n", "\r\n"), result, selection, focus, map), {
    start: { line: 1, character: 0 }, end: { line: 1, character: 6 }
  });
  assert.equal(findMappedBuildSelection(source, result + "changed", selection, focus, map), undefined);
});

function uri(path: string, scheme = "file"): vscode.Uri {
  return { path, fsPath: path, scheme, toString: () => `${scheme}://${path}` } as vscode.Uri;
}

const root = uri("/workspace");
const source = uri("/workspace/Mod/Public/Stats.txt");
const result = uri("/workspace/build/Mod/Public/Stats.txt");

test("selection follows unchanged text with different line endings and nearby context", () => {
  const start = { line: 1, character: 0 };
  const end = { line: 2, character: 5 };
  const source = "new entry SpecificSpell\r\ndata Name\r\nValue remains\r\n";
  const generated = "new entry OtherSpell\ndata Name\nValue remains\n\n" + source.replaceAll("\r\n", "\n");
  assert.deepEqual(findBuildSelection(source, generated, { start, end }, start), {
    start: { line: 5, character: 0 },
    end: { line: 6, character: 5 }
  });
});

test("a nearby unchanged line is used when processing changes the selected text", () => {
  const start = { line: 1, character: 0 };
  const end = { line: 1, character: 10 };
  const source = 'new entry "FixedName"\n{{ value }}';
  const generated = '\n\nnew entry "FixedName"\nRendered value';
  const expected = { line: 2, character: 0 };
  assert.deepEqual(findBuildSelection(source, generated, { start, end }, start), {
    start: expected, end: expected
  });
  const ambiguous = { start: { line: 0, character: 0 }, end: { line: 0, character: 6 } };
  assert.equal(findBuildSelection("Repeat", "Repeat\nRepeat", ambiguous, ambiguous.start), undefined);
});

function workspaceFixture() {
  const files = new Set([
    result.path,
    "/workspace/Mod/Mods/Mod/meta.lsx",
    "/workspace/build/Mod/Values.json",
    "/workspace/build/Wiki/Page.md",
    "/workspace/build/Wiki/Snippets/Detail.md",
    "/workspace/build/Wiki/images/Icon.png"
  ]);
  return {
    files,
    api: {
      FileType: { File: 1 },
      Uri: { joinPath: (base: vscode.Uri, ...parts: string[]) => uri([base.path, ...parts].join("/")) },
      workspace: {
        getWorkspaceFolder: (file: vscode.Uri) => file.path.startsWith("/workspace/") ? { uri: root } : undefined,
        asRelativePath: (file: vscode.Uri) => file.path.slice(root.path.length + 1),
        fs: {
          async stat(file: vscode.Uri) {
            if (!files.has(file.path)) {
              throw new Error("File not found");
            }
            return { type: 1 };
          }
        }
      }
    }
  };
}

test("build result mapping uses the mod's build folder and translates YAML to JSON", async () => {
  const { api } = workspaceFixture();
  const vscodeApi = api as unknown as typeof vscode;
  assert.equal((await buildResultFor(vscodeApi, source))?.path, result.path);
  assert.equal(
    (await buildResultFor(vscodeApi, uri("/workspace/Mod/Values.yaml")))?.path,
    "/workspace/build/Mod/Values.json"
  );
  for (const file of [
    result, uri("/workspace/Mod/Shared.tpl"), uri("/workspace/Mod/Missing.txt"),
    uri("/outside/Mod/File.txt"), uri(source.path, "git")
  ]) {
    assert.equal(await buildResultFor(vscodeApi, file), undefined);
  }
});

test("Wiki Markdown opens the matching processed file when it exists", async () => {
  const { api } = workspaceFixture();
  const vscodeApi = api as unknown as typeof vscode;
  for (const page of ["Wiki/Page.md", "Wiki/Snippets/Detail.md"]) {
    assert.equal((await buildResultFor(vscodeApi, uri(`/workspace/${page}`)))?.path,
      `/workspace/build/${page}`);
  }
  for (const file of ["Wiki/Missing.md", "Wiki/images/Icon.png", "build/Wiki/Page.md"]) {
    assert.equal(await buildResultFor(vscodeApi, uri(`/workspace/${file}`)), undefined);
  }
});

test("the editor action tracks result availability and focuses an existing tab group", async () => {
  const { api, files } = workspaceFixture();
  class TextInput {
    constructor(readonly uri: vscode.Uri) {}
  }
  class CustomInput extends TextInput {}
  const sourceTab = { input: new TextInput(source) };
  const resultTab = { input: new TextInput(result), isPreview: true };
  const sourceGroup = { activeTab: sourceTab, tabs: [sourceTab], viewColumn: 1 };
  const resultGroup = { activeTab: undefined, tabs: [resultTab], viewColumn: 2 };
  const selection = {
    start: { line: 1, character: 6 },
    end: { line: 1, character: 17 },
    isEmpty: false
  };
  class Range {
    constructor(readonly startLine: number, readonly startColumn: number,
      readonly endLine: number, readonly endColumn: number) {}
  }
  const disposable = () => ({ dispose() {} });
  let run!: () => Promise<void>;
  let onDelete!: () => void;
  let onCreate!: () => void;
  let publish!: (paths: string[]) => void;
  const nextAvailability = () => new Promise<string[]>((resolve) => { publish = resolve; });
  let update = nextAvailability();
  const opened: unknown[][] = [];
  const messages: string[] = [];
  let mapText: string | undefined;
  const sourceText = '{{ template }}\nname "TargetSpell"';
  const resultText = 'Additional build output\nname = "TargetSpell"';
  const vscodeApi = {
    ...api,
    TabInputText: TextInput,
    TabInputCustom: CustomInput,
    Range,
    workspace: {
      ...api.workspace,
      fs: {
        ...api.workspace.fs,
        async readFile(file: vscode.Uri) {
          assert.equal(file.path, "/workspace/build/.sourcemaps/Mod/Public/Stats.txt.map.json");
          if (!mapText) throw new Error("Map unavailable");
          return Buffer.from(mapText);
        }
      },
      async openTextDocument() {
        return { getText: () => resultText };
      },
      onDidChangeWorkspaceFolders: disposable,
      createFileSystemWatcher: () => ({
        ...disposable(),
        onDidCreate(callback: () => void) { onCreate = callback; return disposable(); },
        onDidDelete(callback: () => void) { onDelete = callback; return disposable(); }
      })
    },
    window: {
      activeTextEditor: {
        document: { uri: source, getText: () => sourceText },
        selection,
        visibleRanges: []
      },
      visibleTextEditors: [],
      showInformationMessage(message: string) { messages.push(message); },
      tabGroups: {
        all: [sourceGroup, resultGroup],
        activeTabGroup: sourceGroup,
        onDidChangeTabs: disposable,
        onDidChangeTabGroups: disposable
      }
    },
    commands: {
      registerCommand(_command: string, callback: () => Promise<void>) {
        run = callback;
        return disposable();
      },
      async executeCommand(command: string, ...args: unknown[]) {
        if (command === "setContext") {
          publish(args[1] as string[]);
        } else {
          opened.push([command, ...args]);
        }
      }
    }
  } as unknown as typeof vscode;
  const subscriptions: vscode.Disposable[] = [];
  registerBuildResultFeature(vscodeApi, { subscriptions } as vscode.ExtensionContext);

  try {
    assert.deepEqual(await update, [source.path]);
    await run();
    assert.equal(opened[0]?.[0], "vscode.open");
    assert.equal((opened[0]?.[1] as vscode.Uri).path, result.path);
    assert.deepEqual(opened[0]?.[2], { viewColumn: 2, preview: true, selection: new Range(1, 8, 1, 19) });

    mapText = JSON.stringify({
      version: 1,
      sourceHash: createHash("sha256").update(sourceText).digest("hex"),
      outputHash: createHash("sha256").update(resultText).digest("hex"),
      spans: [{ sourceStart: 16, sourceEnd: sourceText.length, outputStart: 0, outputEnd: 23 }]
    });
    await run();
    assert.deepEqual(opened[1]?.[2], { viewColumn: 2, preview: true, selection: new Range(0, 0, 0, 23) });

    files.delete(result.path);
    update = nextAvailability();
    onDelete();
    assert.deepEqual(await update, []);
    await run();
    assert.equal(opened.length, 2);
    assert.equal(messages.length, 1);

    files.add(result.path);
    update = nextAvailability();
    onCreate();
    assert.deepEqual(await update, [source.path]);
  } finally {
    for (const subscription of subscriptions) {
      subscription.dispose();
    }
  }
});
