import type * as vscode from "vscode";
import {
  templateValueCompletionContext,
  ValueNode,
  valueNodesAtPath,
  valuePreview
} from "./model";
import { analyzeTemplate } from "./templateRefs";
import { TemplateValueIndex } from "./valueIndex";

export const TEMPLATE_VALUE_SELECTOR = [
  { scheme: "file", pattern: "**/*.txt" },
  { scheme: "file", pattern: "**/*.tpl" },
  { scheme: "file", pattern: "**/*.lsx" },
  { scheme: "file", pattern: "**/*.loca.xml" },
  { scheme: "file", pattern: "**/*.khn" },
  { scheme: "file", pattern: "**/*.md" }
] satisfies vscode.DocumentSelector;

export function provideTemplateValueCompletions(
  vscodeApi: typeof vscode,
  index: TemplateValueIndex,
  document: vscode.TextDocument,
  position: vscode.Position
): vscode.CompletionItem[] | undefined {
  const cursorOffset = document.offsetAt(position);
  const textBeforeCursor = document.getText().slice(0, cursorOffset);
  const context = templateValueCompletionContext(textBeforeCursor);
  if (!context) {
    return undefined;
  }

  const base =
    context.variable === "$"
      ? []
      : analyzeTemplate(textBeforeCursor).variables.get(context.variable);
  const root = base && index.treeFor(document.uri);
  if (!root) {
    return undefined;
  }
  const parents = valueNodesAtPath(root, [...base!, ...context.parentPath]);
  if (parents.length === 0) {
    return undefined;
  }

  const children = new Map<string, ValueNode>();
  for (const parent of parents) {
    for (const [name, node] of parent.children) {
      if (!children.has(name)) {
        children.set(name, node);
      }
    }
  }

  const replaceRange = new vscodeApi.Range(
    document.positionAt(context.replaceStart),
    position
  );

  return [...children.entries()]
    .filter(([name]) =>
      name.toLowerCase().startsWith(context.partial.toLowerCase())
    )
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, node]) => {
      const item = new vscodeApi.CompletionItem(
        name,
        node.children.size > 0
          ? vscodeApi.CompletionItemKind.Module
          : vscodeApi.CompletionItemKind.Value
      );
      item.range = replaceRange;
      item.detail = valuePreview(node);
      if (node.source) {
        item.documentation = `Defined by ${node.source}`;
      }
      return item;
    });
}
