import type * as vscode from "vscode";
import {
  KeyRange,
  parseValueYaml,
  ValueNode,
  ValueSourceFile,
  valuePathPrefix,
  valueTreeFromYamlFiles
} from "./model";

export const YAML_FILES_PATTERN = "**/*.yaml";
export const YAML_EXCLUDE_PATTERN =
  "**/{.git,.vscode,bin,build,node_modules,output,temp,Wiki}/**";

interface IndexedYamlFile extends ValueSourceFile {
  uri: vscode.Uri;
}

function normalizedRelativePath(
  vscodeApi: typeof vscode,
  uri: vscode.Uri
): string {
  return vscodeApi.workspace.asRelativePath(uri).replaceAll("\\", "/");
}

function directoryName(path: string): string {
  const separator = path.lastIndexOf("/");
  return separator < 0 ? "" : path.slice(0, separator);
}

export function isWithin(path: string, directory: string): boolean {
  return directory === "" || path === directory || path.startsWith(`${directory}/`);
}

function projectRootFor(
  documentPath: string,
  files: readonly IndexedYamlFile[]
): string | undefined {
  const markerRoots = files
    .filter((file) => {
      const filename = file.relativePath.split("/").at(-1)?.toLowerCase();
      return filename === "values.yaml" || filename === "version.yaml";
    })
    .map((file) => directoryName(file.relativePath))
    .filter((root) => isWithin(documentPath, root))
    .sort((a, b) => b.length - a.length);

  return markerRoots[0];
}

export interface YamlKeyAtPosition extends KeyRange {
  path: string[];
}

export class TemplateValueIndex {
  private readonly files = new Map<string, IndexedYamlFile>();
  private readonly trees = new Map<string, ValueNode>();
  readonly ready: Promise<void>;

  constructor(private readonly vscodeApi: typeof vscode) {
    this.ready = this.loadWorkspace();
  }

  private async loadWorkspace(): Promise<void> {
    const uris = await this.vscodeApi.workspace.findFiles(
      YAML_FILES_PATTERN,
      YAML_EXCLUDE_PATTERN
    );
    await Promise.all(uris.map((uri) => this.loadUri(uri)));
  }

  async loadUri(uri: vscode.Uri): Promise<void> {
    const bytes = await this.vscodeApi.workspace.fs.readFile(uri);
    this.setText(uri, Buffer.from(bytes).toString("utf8"));
  }

  setText(uri: vscode.Uri, text: string): void {
    if (this.files.get(uri.toString())?.text === text) {
      return;
    }
    this.trees.clear();
    this.files.set(uri.toString(), {
      uri,
      relativePath: normalizedRelativePath(this.vscodeApi, uri),
      text
    });
  }

  removeUri(uri: vscode.Uri): void {
    this.files.delete(uri.toString());
    this.trees.clear();
  }

  projectRootFor(uri: vscode.Uri): string | undefined {
    return projectRootFor(
      normalizedRelativePath(this.vscodeApi, uri),
      [...this.files.values()]
    );
  }

  uriFor(relativePath: string): vscode.Uri | undefined {
    for (const file of this.files.values()) {
      if (file.relativePath === relativePath) {
        return file.uri;
      }
    }
    return undefined;
  }

  keyAt(
    uri: vscode.Uri,
    line: number,
    character: number
  ): YamlKeyAtPosition | undefined {
    const file = this.files.get(uri.toString());
    const prefix = file && valuePathPrefix(file.relativePath);
    const parsed = prefix && parseValueYaml(file.text);
    if (!parsed) {
      return undefined;
    }
    for (const [pathKey, range] of parsed.keys) {
      if (
        range.line === line &&
        range.start <= character &&
        character <= range.end
      ) {
        return { ...range, path: [...prefix, ...pathKey.split("\u0000")] };
      }
    }
    return undefined;
  }

  treeFor(documentUri: vscode.Uri): ValueNode | undefined {
    const projectRoot = this.projectRootFor(documentUri);
    if (projectRoot === undefined) {
      return undefined;
    }

    let tree = this.trees.get(projectRoot);
    if (!tree) {
      tree = valueTreeFromYamlFiles(
        [...this.files.values()].filter((file) =>
          isWithin(file.relativePath, projectRoot)
        )
      );
      this.trees.set(projectRoot, tree);
    }
    return tree;
  }
}
