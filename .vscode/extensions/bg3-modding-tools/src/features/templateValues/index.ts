import type * as vscode from "vscode";
import { definitionLinksFor } from "../gameData/navigation";
import {
  provideTemplateValueCompletions,
  TEMPLATE_VALUE_SELECTOR
} from "./completions";
import { TemplateValueNavigator, YAML_SELECTOR } from "./navigation";
import { findNamedTemplateLocations, namedTemplateAt } from "./namedTemplates";
import {
  TemplateValueIndex,
  YAML_FILES_PATTERN
} from "./valueIndex";

export function registerTemplateValueFeatures(
  vscodeApi: typeof vscode,
  context: vscode.ExtensionContext
): void {
  const index = new TemplateValueIndex(vscodeApi);
  const navigator = new TemplateValueNavigator(vscodeApi, index);
  const watcher = vscodeApi.workspace.createFileSystemWatcher(
    YAML_FILES_PATTERN
  );

  const updateFromDisk = async (uri: vscode.Uri): Promise<void> => {
    await index.ready;
    await index.loadUri(uri);
  };

  context.subscriptions.push(
    vscodeApi.languages.registerCompletionItemProvider(
      TEMPLATE_VALUE_SELECTOR,
      {
        async provideCompletionItems(document, position, token) {
          await index.ready;
          if (token.isCancellationRequested) {
            return undefined;
          }
          return provideTemplateValueCompletions(
            vscodeApi,
            index,
            document,
            position
          );
        }
      },
      "."
    ),
    vscodeApi.languages.registerDefinitionProvider(TEMPLATE_VALUE_SELECTOR, {
      async provideDefinition(document, position, token) {
        await index.ready;
        if (token.isCancellationRequested) {
          return undefined;
        }
        const reference = namedTemplateAt(document, position);
        if (!reference) {
          return navigator.provideTemplateDefinition(document, position);
        }
        const range = new vscodeApi.Range(
          document.positionAt(reference.start), document.positionAt(reference.end)
        );
        // A self-link uses the same Go to References fallback as YAML keys.
        const locations = reference.declaration
          ? [new vscodeApi.Location(document.uri, range)]
          : await findNamedTemplateLocations(
              vscodeApi, index, document, reference.name, (match) => match.declaration, token
            );
        return locations.length ? definitionLinksFor(range, locations) : undefined;
      }
    }),
    vscodeApi.languages.registerHoverProvider(TEMPLATE_VALUE_SELECTOR, {
      async provideHover(document, position, token) {
        await index.ready;
        return token.isCancellationRequested
          ? undefined
          : navigator.provideTemplateHover(document, position);
      }
    }),
    vscodeApi.languages.registerReferenceProvider(TEMPLATE_VALUE_SELECTOR, {
      async provideReferences(document, position, referenceContext, token) {
        await index.ready;
        const reference = namedTemplateAt(document, position);
        if (reference) {
          return findNamedTemplateLocations(
            vscodeApi, index, document, reference.name,
            (match) => referenceContext.includeDeclaration || !match.declaration,
            token
          );
        }
        return navigator.provideTemplateReferences(
          document,
          position,
          referenceContext.includeDeclaration,
          token
        );
      }
    }),
    vscodeApi.languages.registerDefinitionProvider(YAML_SELECTOR, {
      async provideDefinition(document, position, token) {
        await index.ready;
        return token.isCancellationRequested
          ? undefined
          : navigator.provideYamlDefinition(document, position);
      }
    }),
    vscodeApi.languages.registerReferenceProvider(YAML_SELECTOR, {
      async provideReferences(document, position, referenceContext, token) {
        await index.ready;
        return navigator.provideYamlReferences(
          document,
          position,
          referenceContext.includeDeclaration,
          token
        );
      }
    }),
    vscodeApi.workspace.onDidChangeTextDocument((event) => {
      if (event.document.uri.path.toLowerCase().endsWith(".yaml")) {
        index.setText(event.document.uri, event.document.getText());
      }
    }),
    watcher,
    watcher.onDidCreate(updateFromDisk),
    watcher.onDidChange(updateFromDisk),
    watcher.onDidDelete((uri) => index.removeUri(uri))
  );
}
