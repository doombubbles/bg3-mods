export interface ValueSourceFile {
  relativePath: string;
  text: string;
}

export interface KeyRange {
  line: number;
  start: number;
  end: number;
}

export interface ValueLocation extends KeyRange {
  relativePath: string;
}

export interface ValueNode {
  children: Map<string, ValueNode>;
  locations: ValueLocation[];
  source?: string;
  value?: unknown;
}

export interface ValueCompletionContext {
  variable: string;
  parentPath: string[];
  partial: string;
  replaceStart: number;
}

/** Matches any child key when used as a path segment. */
export const WILDCARD = "*";

export function createValueNode(): ValueNode {
  return { children: new Map(), locations: [] };
}

type ParsedMapping = Record<string, unknown>;

export interface ParsedYaml {
  root: ParsedMapping;
  keys: Map<string, KeyRange>;
}

export function yamlPathKey(path: readonly string[]): string {
  return path.join("\u0000");
}

function isMapping(value: unknown): value is ParsedMapping {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function mappingColon(line: string): number {
  let quote = "";
  let flowDepth = 0;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quote) {
      if (character === quote && line[index - 1] !== "\\") {
        quote = "";
      }
      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;
    } else if (character === "[" || character === "{") {
      flowDepth += 1;
    } else if (character === "]" || character === "}") {
      flowDepth = Math.max(0, flowDepth - 1);
    } else if (character === ":" && flowDepth === 0) {
      return index;
    }
  }

  return -1;
}

function withoutComment(value: string): string {
  let quote = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (quote) {
      if (character === quote && value[index - 1] !== "\\") {
        quote = "";
      }
    } else if (character === "'" || character === '"') {
      quote = character;
    } else if (
      character === "#" &&
      (index === 0 || /\s/.test(value[index - 1] ?? ""))
    ) {
      return value.slice(0, index).trimEnd();
    }
  }
  return value;
}

function unquote(value: string): string {
  if (value.startsWith('"') && value.endsWith('"')) {
    try {
      return JSON.parse(value) as string;
    } catch {
      return value.slice(1, -1);
    }
  }
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replaceAll("''", "'");
  }
  return value;
}

function scalarValue(source: string): unknown {
  const value = withoutComment(source).trim();
  if (value === "" || /^[>|][+-]?$/.test(value)) {
    return {};
  }
  if (value === "true") {
    return true;
  }
  if (value === "false") {
    return false;
  }
  if (value === "null" || value === "~") {
    return null;
  }
  if (/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(value)) {
    return Number(value);
  }
  return unquote(value);
}

export function parseValueYaml(text: string): ParsedYaml | undefined {
  const root: ParsedMapping = {};
  const keys = new Map<string, KeyRange>();
  const anchors = new Map<string, unknown>();
  const stack: Array<{
    indent: number;
    mapping: ParsedMapping;
    path: string[];
  }> = [{ indent: -1, mapping: root, path: [] }];
  let ignoredSequenceIndent: number | undefined;
  let ignoredBlockIndent: number | undefined;
  let lastKey:
    | { mapping: ParsedMapping; key: string; indent: number }
    | undefined;
  const lines = text.split(/\r?\n/);

  for (let lineNumber = 0; lineNumber < lines.length; lineNumber += 1) {
    const rawLine = lines[lineNumber]!;
    if (/^\s*$/.test(rawLine) || /^\s*#/.test(rawLine)) {
      continue;
    }
    const indentText = rawLine.match(/^[ \t]*/)?.[0] ?? "";
    if (indentText.includes("\t")) {
      continue;
    }
    const indent = indentText.length;
    const line = rawLine.slice(indent);
    if (line === "---" || line === "..." || line.startsWith("%")) {
      continue;
    }

    if (
      ignoredBlockIndent !== undefined &&
      indent > ignoredBlockIndent
    ) {
      continue;
    }
    if (
      ignoredBlockIndent !== undefined &&
      indent <= ignoredBlockIndent
    ) {
      ignoredBlockIndent = undefined;
    }
    if (
      ignoredSequenceIndent !== undefined &&
      indent > ignoredSequenceIndent
    ) {
      continue;
    }
    if (
      ignoredSequenceIndent !== undefined &&
      indent <= ignoredSequenceIndent
    ) {
      ignoredSequenceIndent = undefined;
    }
    if (line.startsWith("-")) {
      ignoredSequenceIndent = indent;
      const owner = lastKey && lastKey.mapping[lastKey.key];
      if (
        lastKey &&
        indent >= lastKey.indent &&
        (Array.isArray(owner) ||
          (isMapping(owner) && Object.keys(owner).length === 0))
      ) {
        const item = line.slice(1).trim();
        const items: unknown[] = Array.isArray(owner) ? owner : [];
        items.push(mappingColon(item) >= 0 ? {} : scalarValue(item));
        lastKey.mapping[lastKey.key] = items;
      }
      continue;
    }

    const colon = mappingColon(line);
    if (colon < 0) {
      continue;
    }
    const keyText = line.slice(0, colon).trimEnd();
    const key = unquote(keyText.trim());
    if (!key || key === "?") {
      continue;
    }
    let rawValue = withoutComment(line.slice(colon + 1)).trim();
    const openingFlows = (rawValue.match(/[\[{]/g) ?? []).length;
    const closingFlows = (rawValue.match(/[\]}]/g) ?? []).length;
    if (openingFlows !== closingFlows) {
      return undefined;
    }

    while (
      stack.length > 1 &&
      indent <= stack[stack.length - 1]!.indent
    ) {
      stack.pop();
    }
    const { mapping: parent, path: parentPath } = stack[stack.length - 1]!;

    const anchor = rawValue.match(/^&(\S+)\s*/);
    if (anchor) {
      rawValue = rawValue.slice(anchor[0].length);
    }
    const alias = rawValue.match(/^\*(\S+)$/);
    const value = alias
      ? anchors.get(alias[1]!) ?? null
      : scalarValue(rawValue);
    if (anchor) {
      anchors.set(anchor[1]!, value);
    }

    if (key === "<<") {
      if (isMapping(value)) {
        for (const [mergedKey, mergedValue] of Object.entries(value)) {
          if (!(mergedKey in parent)) {
            parent[mergedKey] = mergedValue;
          }
        }
      }
      continue;
    }

    const path = [...parentPath, key];
    parent[key] = value;
    lastKey = { mapping: parent, key, indent };
    keys.set(yamlPathKey(path), {
      line: lineNumber,
      start: indent,
      end: indent + keyText.length
    });

    if (/^[>|][+-]?$/.test(rawValue)) {
      ignoredBlockIndent = indent;
      continue;
    }
    if (!alias && isMapping(value)) {
      stack.push({ indent, mapping: value, path });
    }
  }

  return { root, keys };
}

export function parseCompletionYaml(
  text: string
): ParsedMapping | undefined {
  return parseValueYaml(text)?.root;
}

/** ProcessTemplates nests each file's values under its dot-separated filename. */
export function valuePathPrefix(relativePath: string): string[] | undefined {
  const filename = relativePath.replaceAll("\\", "/").split("/").at(-1);
  if (!filename?.toLowerCase().endsWith(".yaml")) {
    return undefined;
  }
  const parts = filename
    .slice(0, -".yaml".length)
    .split(".")
    .filter(Boolean);
  return parts.length > 0 ? parts : undefined;
}

function resetNode(node: ValueNode): void {
  node.children.clear();
  node.locations = [];
}

// Mirrors ProcessTemplates' mergeValues: mappings merge key by key, anything else replaces.
function mergeIntoNode(
  node: ValueNode,
  value: unknown,
  source: string,
  keys: ReadonlyMap<string, KeyRange>,
  path: string[]
): void {
  if (!(isMapping(node.value) && isMapping(value))) {
    resetNode(node);
  }
  node.source = source;
  node.value = value;

  const keyRange = keys.get(yamlPathKey(path));
  if (keyRange && path.length > 0) {
    node.locations.push({ relativePath: source, ...keyRange });
  }

  if (!isMapping(value)) {
    return;
  }
  for (const [key, childValue] of Object.entries(value)) {
    let child = node.children.get(key);
    if (!child) {
      child = createValueNode();
      node.children.set(key, child);
    }
    mergeIntoNode(child, childValue, source, keys, [...path, key]);
  }
}

export function valueTreeFromYamlFiles(
  files: readonly ValueSourceFile[]
): ValueNode {
  const root = createValueNode();
  root.value = {};

  for (const file of [...files].sort((a, b) =>
    a.relativePath.localeCompare(b.relativePath)
  )) {
    const parts = valuePathPrefix(file.relativePath);
    if (!parts) {
      continue;
    }

    const parsed = parseValueYaml(file.text);
    if (!parsed) {
      continue;
    }

    const fileLocation: ValueLocation = {
      relativePath: file.relativePath,
      line: 0,
      start: 0,
      end: 0
    };
    let current = root;
    for (const part of parts.slice(0, -1)) {
      let child = current.children.get(part);
      if (!child) {
        child = createValueNode();
        current.children.set(part, child);
      }
      if (!isMapping(child.value)) {
        resetNode(child);
        child.value = {};
      }
      child.locations.push(fileLocation);
      current = child;
    }

    const last = parts.at(-1)!;
    let target = current.children.get(last);
    if (!target) {
      target = createValueNode();
      current.children.set(last, target);
    }
    mergeIntoNode(target, parsed.root, file.relativePath, parsed.keys, []);
    target.locations.push(fileLocation);
  }

  return root;
}

export function valueNodeAtPath(
  root: ValueNode,
  path: readonly string[]
): ValueNode | undefined {
  let current = root;
  for (const segment of path) {
    const child = current.children.get(segment);
    if (!child) {
      return undefined;
    }
    current = child;
  }
  return current;
}

/** Like valueNodeAtPath, but expands WILDCARD segments to every child. */
export function valueNodesAtPath(
  root: ValueNode,
  path: readonly string[]
): ValueNode[] {
  let current = [root];
  for (const segment of path) {
    current = current.flatMap((node) => {
      if (segment === WILDCARD) {
        return [...node.children.values()];
      }
      const child = node.children.get(segment);
      return child ? [child] : [];
    });
  }
  return current;
}

export function valuePathsOverlap(
  left: readonly string[],
  right: readonly string[]
): boolean {
  return (
    left.length === right.length &&
    left.every(
      (segment, index) =>
        segment === right[index] ||
        segment === WILDCARD ||
        right[index] === WILDCARD
    )
  );
}

export function templateValueCompletionContext(
  textBeforeCursor: string
): ValueCompletionContext | undefined {
  const opening = textBeforeCursor.lastIndexOf("{{");
  const closing = textBeforeCursor.lastIndexOf("}}");
  if (opening <= closing) {
    return undefined;
  }

  const actionText = textBeforeCursor.slice(opening + 2);
  const match = actionText.match(
    /(?<![A-Za-z0-9_$])(\$[A-Za-z0-9_]*)\.([A-Za-z0-9_.-]*)$/
  );
  if (!match) {
    return undefined;
  }

  const segments = match[2]!.split(".");
  const partial = segments.pop() ?? "";
  return {
    variable: match[1]!,
    parentPath: segments.filter(Boolean),
    partial,
    replaceStart: textBeforeCursor.length - partial.length
  };
}

export function valuePreview(node: ValueNode): string {
  if (node.children.size > 0) {
    return `${node.children.size} value${node.children.size === 1 ? "" : "s"}`;
  }
  if (typeof node.value === "string") {
    return node.value;
  }
  if (node.value === undefined) {
    return "";
  }
  if (Array.isArray(node.value)) {
    return node.value.some((item) => item && typeof item === "object")
      ? `${node.value.length} item${node.value.length === 1 ? "" : "s"}`
      : `[${node.value.join(", ")}]`;
  }
  return JSON.stringify(node.value);
}
