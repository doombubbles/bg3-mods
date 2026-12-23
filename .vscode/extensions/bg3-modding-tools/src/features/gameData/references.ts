import { Buffer } from "node:buffer";
import type * as vscode from "vscode";
import { literalHandleKey, templateActions } from "../templateValues/templateRefs";
import {
  createLineStarts,
  entriesForUri,
  GameDataDeclarationIndex,
  localizationModDirectory,
  positionForOffset
} from "./declarationIndex";
import { supportsDefinitionLinks } from "./navigation";

const REFERENCE_FILES_PATTERN =
  "{**/*.txt,**/*.tpl,**/*.lsx,**/*.loca.xml,**/*.khn,**/*.md}";
const REFERENCE_FILES_EXCLUDE_PATTERN =
  "**/{.git,build,bin,node_modules,output,temp}/**";
const IDENTIFIER_EDGE_CHARACTER = /[A-Za-z0-9_-]/;

function locationKey(location: vscode.Location): string {
  const { start, end } = location.range;
  return [
    location.uri.toString(),
    start.line,
    start.character,
    end.line,
    end.character
  ].join(":");
}

export function referenceLocationsInText(
  vscodeApi: typeof vscode,
  uri: vscode.Uri,
  text: string,
  name: string
): vscode.Location[] {
  if (!name) {
    return [];
  }

  const locations: vscode.Location[] = [];
  const lineStarts = createLineStarts(text);
  let offset = 0;

  while ((offset = text.indexOf(name, offset)) !== -1) {
    const endOffset = offset + name.length;
    const precedingCharacter = text[offset - 1];
    const followingCharacter = text[endOffset];
    const hasIdentifierBefore =
      precedingCharacter !== undefined &&
      IDENTIFIER_EDGE_CHARACTER.test(precedingCharacter);
    const hasIdentifierAfter =
      followingCharacter !== undefined &&
      IDENTIFIER_EDGE_CHARACTER.test(followingCharacter);

    if (!hasIdentifierBefore && !hasIdentifierAfter) {
      const start = positionForOffset(lineStarts, offset);
      const end = positionForOffset(lineStarts, endOffset);
      locations.push(
        new vscodeApi.Location(
          uri,
          new vscodeApi.Range(
            new vscodeApi.Position(start.line, start.character),
            new vscodeApi.Position(end.line, end.character)
          )
        )
      );
    }

    offset = endOffset;
  }

  return locations;
}

export async function scanSourceLocations(
  vscodeApi: typeof vscode,
  originDocument: vscode.TextDocument,
  includes: (uri: vscode.Uri) => boolean,
  locationsInText: (uri: vscode.Uri, text: string) => vscode.Location[],
  token: vscode.CancellationToken
): Promise<vscode.Location[]> {
  const uris = await vscodeApi.workspace.findFiles(
    REFERENCE_FILES_PATTERN,
    REFERENCE_FILES_EXCLUDE_PATTERN
  );
  if (token.isCancellationRequested) {
    return [];
  }

  const openDocuments = new Map(
    vscodeApi.workspace.textDocuments
      .filter((document) => includes(document.uri))
      .map((document) => [document.uri.toString(), document])
  );
  openDocuments.set(originDocument.uri.toString(), originDocument);

  const urisByKey = new Map(
    uris
      .filter(includes)
      .map((uri) => [uri.toString(), uri])
  );
  for (const document of openDocuments.values()) {
    urisByKey.set(document.uri.toString(), document.uri);
  }

  const locations = (
    await Promise.all(
      Array.from(urisByKey.values(), async (uri) => {
        if (token.isCancellationRequested) {
          return [];
        }

        const openDocument = openDocuments.get(uri.toString());
        try {
          const text =
            openDocument?.getText() ??
            Buffer.from(
              await vscodeApi.workspace.fs.readFile(uri)
            ).toString("utf8");
          return locationsInText(uri, text);
        } catch {
          return [];
        }
      })
    )
  ).flat();

  locations.sort((left, right) => {
    const pathComparison = left.uri
      .toString()
      .localeCompare(right.uri.toString());
    return (
      pathComparison ||
      left.range.start.compareTo(right.range.start)
    );
  });

  return locations;
}

export async function findReferences(
  vscodeApi: typeof vscode,
  declarationIndex: GameDataDeclarationIndex,
  originDocument: vscode.TextDocument,
  name: string,
  includeDeclaration: boolean,
  token: vscode.CancellationToken
): Promise<vscode.Location[]> {
  const locations = await scanSourceLocations(
    vscodeApi,
    originDocument,
    supportsDefinitionLinks,
    (uri, text) => referenceLocationsInText(vscodeApi, uri, text, name),
    token
  );
  if (includeDeclaration) {
    return locations;
  }
  const definitions = new Set(declarationIndex.definitionsFor(name).map(locationKey));
  return locations.filter((location) => !definitions.has(locationKey(location)));
}

export function findTemplateHandleReferences(
  vscodeApi: typeof vscode,
  originDocument: vscode.TextDocument,
  name: string,
  includeDeclaration: boolean,
  token: vscode.CancellationToken
): Promise<vscode.Location[]> {
  const directory = localizationModDirectory(originDocument.uri);
  if (!directory) {
    return Promise.resolve([]);
  }
  return scanSourceLocations(
    vscodeApi,
    originDocument,
    (uri) => uri.path.startsWith(directory) && supportsDefinitionLinks(uri),
    (uri, text) => {
      const declarations = new Set<number>();
      if (!includeDeclaration && uri.path.toLowerCase().endsWith(".loca.xml")) {
        for (const entry of entriesForUri(uri, text)) {
          if (entry.templateHandle) {
            declarations.add(entry.nameStartOffset);
          }
        }
      }
      const lineStarts = createLineStarts(text);
      return templateActions(text).flatMap((action) => {
        const key = literalHandleKey(text, action);
        if (key?.name !== name || declarations.has(key.nameStartOffset)) {
          return [];
        }
        const start = positionForOffset(lineStarts, key.nameStartOffset);
        const end = positionForOffset(lineStarts, key.nameEndOffset);
        return [new vscodeApi.Location(uri, new vscodeApi.Range(
          new vscodeApi.Position(start.line, start.character),
          new vscodeApi.Position(end.line, end.character)
        ))];
      });
    },
    token
  );
}
