import { Buffer } from "node:buffer";
import type * as vscode from "vscode";
import {
  createLineStarts,
  positionForOffset
} from "../gameData/declarationIndex";
import {
  ValueLocation,
  valueNodesAtPath,
  valuePathsOverlap,
  valuePreview
} from "./model";
import {
  analyzeTemplate,
  referenceAtOffset,
  ValueReference
} from "./templateRefs";
import {
  isWithin,
  TemplateValueIndex,
  YAML_EXCLUDE_PATTERN
} from "./valueIndex";

export const TEMPLATE_FILES_PATTERN =
  "{**/*.txt,**/*.tpl,**/*.lsx,**/*.loca.xml,**/*.khn,**/*.md}";
export const YAML_SELECTOR = [
  { scheme: "file", pattern: "**/*.yaml" }
] satisfies vscode.DocumentSelector;

const TEMPLATE_FILE = /\.(?:txt|tpl|lsx|khn|md|loca\.xml)$/i;

function rangeFor(
  vscodeApi: typeof vscode,
  location: { line: number; start: number; end: number }
): vscode.Range {
  return new vscodeApi.Range(
    new vscodeApi.Position(location.line, location.start),
    new vscodeApi.Position(location.line, location.end)
  );
}

function referenceRange(
  document: vscode.TextDocument,
  vscodeApi: typeof vscode,
  reference: ValueReference
): vscode.Range {
  return new vscodeApi.Range(
    document.positionAt(reference.start),
    document.positionAt(reference.end)
  );
}

function displayPath(path: readonly string[]): string {
  return `$.${path.join(".")}`;
}

function sortLocations(locations: vscode.Location[]): vscode.Location[] {
  const seen = new Set<string>();
  return locations
    .filter((location) => {
      const { start, end } = location.range;
      const key = [
        location.uri.toString(),
        start.line,
        start.character,
        end.line,
        end.character
      ].join(":");
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .sort(
      (left, right) =>
        left.uri.toString().localeCompare(right.uri.toString()) ||
        left.range.start.compareTo(right.range.start)
    );
}

export class TemplateValueNavigator {
  private readonly analyses = new Map<
    string,
    { text: string; references: ValueReference[] }
  >();

  constructor(
    private readonly vscodeApi: typeof vscode,
    private readonly index: TemplateValueIndex
  ) {}

  referencesIn(uri: vscode.Uri, text: string): ValueReference[] {
    const key = uri.toString();
    const cached = this.analyses.get(key);
    if (cached?.text === text) {
      return cached.references;
    }
    const { references } = analyzeTemplate(text);
    this.analyses.set(key, { text, references });
    return references;
  }

  private declarationLocations(
    projectUri: vscode.Uri,
    path: readonly string[]
  ): ValueLocation[] {
    const tree = this.index.treeFor(projectUri);
    return tree
      ? valueNodesAtPath(tree, path).flatMap((node) => node.locations)
      : [];
  }

  private toLocations(locations: readonly ValueLocation[]): vscode.Location[] {
    return locations.flatMap((location) => {
      const uri = this.index.uriFor(location.relativePath);
      return uri
        ? [new this.vscodeApi.Location(uri, rangeFor(this.vscodeApi, location))]
        : [];
    });
  }

  private templateReferenceAt(
    document: vscode.TextDocument,
    position: vscode.Position
  ): ValueReference | undefined {
    return referenceAtOffset(
      this.referencesIn(document.uri, document.getText()),
      document.offsetAt(position)
    );
  }

  provideTemplateDefinition(
    document: vscode.TextDocument,
    position: vscode.Position
  ): vscode.LocationLink[] | undefined {
    const reference = this.templateReferenceAt(document, position);
    if (!reference) {
      return undefined;
    }
    const originSelectionRange = referenceRange(
      document,
      this.vscodeApi,
      reference
    );
    const links = this.toLocations(
      this.declarationLocations(document.uri, reference.path)
    ).map((location) => ({
      originSelectionRange,
      targetUri: location.uri,
      targetRange: location.range,
      targetSelectionRange: location.range
    }));
    return links.length > 0 ? links : undefined;
  }

  provideTemplateHover(
    document: vscode.TextDocument,
    position: vscode.Position
  ): vscode.Hover | undefined {
    const reference = this.templateReferenceAt(document, position);
    const tree = reference && this.index.treeFor(document.uri);
    const nodes = tree ? valueNodesAtPath(tree, reference!.path) : [];
    if (nodes.length === 0) {
      return undefined;
    }

    const lines = [`\`${displayPath(reference!.path)}\``];
    if (nodes.length === 1) {
      const preview = valuePreview(nodes[0]!);
      if (preview) {
        lines.push("```yaml\n" + preview + "\n```");
      }
    } else {
      lines.push(`${nodes.length} matching values`);
    }
    const sources = [
      ...new Set(nodes.map((node) => node.source).filter(Boolean))
    ];
    if (sources.length > 0) {
      lines.push(`Defined by ${sources.join(", ")}`);
    }
    return new this.vscodeApi.Hover(
      lines.join("\n\n"),
      referenceRange(document, this.vscodeApi, reference!)
    );
  }

  async provideTemplateReferences(
    document: vscode.TextDocument,
    position: vscode.Position,
    includeDeclaration: boolean,
    token: vscode.CancellationToken
  ): Promise<vscode.Location[] | undefined> {
    const reference = this.templateReferenceAt(document, position);
    const projectRoot = reference && this.index.projectRootFor(document.uri);
    if (!reference || projectRoot === undefined) {
      return undefined;
    }
    return this.usagesOf(
      document.uri,
      projectRoot,
      reference.path,
      includeDeclaration,
      token
    );
  }

  provideYamlDefinition(
    document: vscode.TextDocument,
    position: vscode.Position
  ): vscode.LocationLink[] | undefined {
    this.index.setText(document.uri, document.getText());
    const key = this.index.keyAt(
      document.uri,
      position.line,
      position.character
    );
    if (!key || this.index.projectRootFor(document.uri) === undefined) {
      return undefined;
    }

    // Targeting the key itself makes VS Code run its alternative definition
    // command (Go to References by default), like Ctrl+clicking a declaration.
    const range = rangeFor(this.vscodeApi, key);
    return [
      {
        originSelectionRange: range,
        targetUri: document.uri,
        targetRange: range,
        targetSelectionRange: range
      }
    ];
  }

  async provideYamlReferences(
    document: vscode.TextDocument,
    position: vscode.Position,
    includeDeclaration: boolean,
    token: vscode.CancellationToken
  ): Promise<vscode.Location[] | undefined> {
    this.index.setText(document.uri, document.getText());
    const key = this.index.keyAt(
      document.uri,
      position.line,
      position.character
    );
    const projectRoot = key && this.index.projectRootFor(document.uri);
    if (!key || projectRoot === undefined) {
      return undefined;
    }
    return this.usagesOf(
      document.uri,
      projectRoot,
      key.path,
      includeDeclaration,
      token
    );
  }

  private async usagesOf(
    projectUri: vscode.Uri,
    projectRoot: string,
    path: readonly string[],
    includeDeclaration: boolean,
    token: vscode.CancellationToken
  ): Promise<vscode.Location[]> {
    const workspace = this.vscodeApi.workspace;
    const inProject = (uri: vscode.Uri): boolean =>
      TEMPLATE_FILE.test(uri.path) &&
      isWithin(
        workspace.asRelativePath(uri).replaceAll("\\", "/"),
        projectRoot
      );

    const uris = new Map(
      (await workspace.findFiles(TEMPLATE_FILES_PATTERN, YAML_EXCLUDE_PATTERN))
        .filter(inProject)
        .map((uri) => [uri.toString(), uri])
    );
    const openDocuments = new Map(
      workspace.textDocuments
        .filter((document) => inProject(document.uri))
        .map((document) => [document.uri.toString(), document])
    );
    for (const document of openDocuments.values()) {
      uris.set(document.uri.toString(), document.uri);
    }
    if (token.isCancellationRequested) {
      return [];
    }

    const usages = (
      await Promise.all(
        [...uris.values()].map(async (uri) => {
          let text: string;
          try {
            text =
              openDocuments.get(uri.toString())?.getText() ??
              Buffer.from(await workspace.fs.readFile(uri)).toString("utf8");
          } catch {
            return [];
          }
          const matches = this.referencesIn(uri, text).filter(
            (reference) =>
              !reference.variable && valuePathsOverlap(reference.path, path)
          );
          if (matches.length === 0) {
            return [];
          }
          const lineStarts = createLineStarts(text);
          return matches.map((reference) => {
            const start = positionForOffset(lineStarts, reference.start);
            const end = positionForOffset(lineStarts, reference.end);
            return new this.vscodeApi.Location(
              uri,
              new this.vscodeApi.Range(
                new this.vscodeApi.Position(start.line, start.character),
                new this.vscodeApi.Position(end.line, end.character)
              )
            );
          });
        })
      )
    ).flat();

    const declarations = includeDeclaration
      ? this.toLocations(this.declarationLocations(projectUri, path))
      : [];
    return sortLocations([...declarations, ...usages]);
  }
}
