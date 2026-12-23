import type * as vscode from "vscode";
import { createLineStarts, positionForOffset } from "../gameData/declarationIndex";
import { supportsDefinitionLinks } from "../gameData/navigation";
import { scanSourceLocations } from "../gameData/references";
import { namedTemplateReferences, NamedTemplateReference } from "./templateRefs";
import { isWithin, TemplateValueIndex } from "./valueIndex";

export function namedTemplateAt(
  document: vscode.TextDocument,
  position: vscode.Position
): NamedTemplateReference | undefined {
  const offset = document.offsetAt(position);
  return namedTemplateReferences(document.getText()).find(
    ({ start, end }) => start <= offset && offset < end
  );
}

export function findNamedTemplateLocations(
  vscodeApi: typeof vscode,
  index: TemplateValueIndex,
  document: vscode.TextDocument,
  name: string,
  matches: (reference: NamedTemplateReference) => boolean,
  token: vscode.CancellationToken
): Promise<vscode.Location[]> {
  const relativePath = (uri: vscode.Uri): string =>
    vscodeApi.workspace.asRelativePath(uri).replaceAll("\\", "/");
  const path = relativePath(document.uri);
  const topLevel = path.split("/")[0]!;
  const projectRoot = index.projectRootFor(document.uri) ?? (
    path === topLevel || /^(Public|Mods|Localization|Projects|Scripts)$/i.test(topLevel)
      ? "" : topLevel
  );

  return scanSourceLocations(
    vscodeApi,
    document,
    (uri) => supportsDefinitionLinks(uri) && isWithin(relativePath(uri), projectRoot),
    (uri, text) => {
      const references = namedTemplateReferences(text).filter(
        (reference) => reference.name === name && matches(reference)
      );
      const lineStarts = createLineStarts(text);
      return references.map(({ start, end }) => {
        const first = positionForOffset(lineStarts, start);
        const last = positionForOffset(lineStarts, end);
        return new vscodeApi.Location(uri, new vscodeApi.Range(
          new vscodeApi.Position(first.line, first.character),
          new vscodeApi.Position(last.line, last.character)
        ));
      });
    },
    token
  );
}
