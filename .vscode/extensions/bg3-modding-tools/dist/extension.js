"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/extension.ts
var extension_exports = {};
__export(extension_exports, {
  activate: () => activate,
  deactivate: () => deactivate
});
module.exports = __toCommonJS(extension_exports);
var vscode = __toESM(require("vscode"));

// src/features/gameData/declarationIndex.ts
var import_node_buffer = require("node:buffer");

// src/features/templateValues/model.ts
var WILDCARD = "*";
function createValueNode() {
  return { children: /* @__PURE__ */ new Map(), locations: [] };
}
function yamlPathKey(path) {
  return path.join("\0");
}
function isMapping(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function mappingColon(line) {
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
function withoutComment(value) {
  let quote = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (quote) {
      if (character === quote && value[index - 1] !== "\\") {
        quote = "";
      }
    } else if (character === "'" || character === '"') {
      quote = character;
    } else if (character === "#" && (index === 0 || /\s/.test(value[index - 1] ?? ""))) {
      return value.slice(0, index).trimEnd();
    }
  }
  return value;
}
function unquote(value) {
  if (value.startsWith('"') && value.endsWith('"')) {
    try {
      return JSON.parse(value);
    } catch {
      return value.slice(1, -1);
    }
  }
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replaceAll("''", "'");
  }
  return value;
}
function scalarValue(source) {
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
function parseValueYaml(text) {
  const root = {};
  const keys = /* @__PURE__ */ new Map();
  const anchors = /* @__PURE__ */ new Map();
  const stack = [{ indent: -1, mapping: root, path: [] }];
  let ignoredSequenceIndent;
  let ignoredBlockIndent;
  let lastKey;
  const lines = text.split(/\r?\n/);
  for (let lineNumber = 0; lineNumber < lines.length; lineNumber += 1) {
    const rawLine = lines[lineNumber];
    if (/^\s*$/.test(rawLine) || /^\s*#/.test(rawLine)) {
      continue;
    }
    const indentText = rawLine.match(/^[ \t]*/)?.[0] ?? "";
    if (indentText.includes("	")) {
      continue;
    }
    const indent = indentText.length;
    const line = rawLine.slice(indent);
    if (line === "---" || line === "..." || line.startsWith("%")) {
      continue;
    }
    if (ignoredBlockIndent !== void 0 && indent > ignoredBlockIndent) {
      continue;
    }
    if (ignoredBlockIndent !== void 0 && indent <= ignoredBlockIndent) {
      ignoredBlockIndent = void 0;
    }
    if (ignoredSequenceIndent !== void 0 && indent > ignoredSequenceIndent) {
      continue;
    }
    if (ignoredSequenceIndent !== void 0 && indent <= ignoredSequenceIndent) {
      ignoredSequenceIndent = void 0;
    }
    if (line.startsWith("-")) {
      ignoredSequenceIndent = indent;
      const owner = lastKey && lastKey.mapping[lastKey.key];
      if (lastKey && indent >= lastKey.indent && (Array.isArray(owner) || isMapping(owner) && Object.keys(owner).length === 0)) {
        const item = line.slice(1).trim();
        const items = Array.isArray(owner) ? owner : [];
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
      return void 0;
    }
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }
    const { mapping: parent, path: parentPath } = stack[stack.length - 1];
    const anchor = rawValue.match(/^&(\S+)\s*/);
    if (anchor) {
      rawValue = rawValue.slice(anchor[0].length);
    }
    const alias = rawValue.match(/^\*(\S+)$/);
    const value = alias ? anchors.get(alias[1]) ?? null : scalarValue(rawValue);
    if (anchor) {
      anchors.set(anchor[1], value);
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
function valuePathPrefix(relativePath) {
  const filename = relativePath.replaceAll("\\", "/").split("/").at(-1);
  if (!filename?.toLowerCase().endsWith(".yaml")) {
    return void 0;
  }
  const parts = filename.slice(0, -".yaml".length).split(".").filter(Boolean);
  return parts.length > 0 ? parts : void 0;
}
function resetNode(node) {
  node.children.clear();
  node.locations = [];
}
function mergeIntoNode(node, value, source, keys, path) {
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
function valueTreeFromYamlFiles(files) {
  const root = createValueNode();
  root.value = {};
  for (const file of [...files].sort(
    (a, b) => a.relativePath.localeCompare(b.relativePath)
  )) {
    const parts = valuePathPrefix(file.relativePath);
    if (!parts) {
      continue;
    }
    const parsed = parseValueYaml(file.text);
    if (!parsed) {
      continue;
    }
    const fileLocation = {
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
    const last = parts.at(-1);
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
function valueNodesAtPath(root, path) {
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
function valuePathsOverlap(left, right) {
  return left.length === right.length && left.every(
    (segment, index) => segment === right[index] || segment === WILDCARD || right[index] === WILDCARD
  );
}
function templateValueCompletionContext(textBeforeCursor) {
  const opening = textBeforeCursor.lastIndexOf("{{");
  const closing = textBeforeCursor.lastIndexOf("}}");
  if (opening <= closing) {
    return void 0;
  }
  const actionText = textBeforeCursor.slice(opening + 2);
  const match = actionText.match(
    /(?<![A-Za-z0-9_$])(\$[A-Za-z0-9_]*)\.([A-Za-z0-9_.-]*)$/
  );
  if (!match) {
    return void 0;
  }
  const segments = match[2].split(".");
  const partial = segments.pop() ?? "";
  return {
    variable: match[1],
    parentPath: segments.filter(Boolean),
    partial,
    replaceStart: textBeforeCursor.length - partial.length
  };
}
function valuePreview(node) {
  if (node.children.size > 0) {
    return `${node.children.size} value${node.children.size === 1 ? "" : "s"}`;
  }
  if (typeof node.value === "string") {
    return node.value;
  }
  if (node.value === void 0) {
    return "";
  }
  if (Array.isArray(node.value)) {
    return node.value.some((item) => item && typeof item === "object") ? `${node.value.length} item${node.value.length === 1 ? "" : "s"}` : `[${node.value.join(", ")}]`;
  }
  return JSON.stringify(node.value);
}

// src/features/templateValues/templateRefs.ts
var SCOPED_KEYWORDS = /* @__PURE__ */ new Set(["if", "with", "range"]);
function skipQuoted(text, index, quote) {
  for (let cursor = index + 1; cursor < text.length; cursor += 1) {
    if (quote !== "`" && text[cursor] === "\\") {
      cursor += 1;
    } else if (text[cursor] === quote) {
      return cursor + 1;
    }
  }
  return text.length;
}
function templateActions(text) {
  const actions = [];
  let offset = 0;
  while ((offset = text.indexOf("{{", offset)) !== -1) {
    let start = offset + 2;
    if (text[start] === "-" && /\s/.test(text[start + 1] ?? "")) {
      start += 1;
    }
    let cursor = start;
    let end = -1;
    while (cursor < text.length) {
      const character = text[cursor];
      if (character === '"' || character === "`" || character === "'") {
        cursor = skipQuoted(text, cursor, character);
      } else if (text.startsWith("/*", cursor)) {
        const commentEnd = text.indexOf("*/", cursor + 2);
        cursor = commentEnd < 0 ? text.length : commentEnd + 2;
      } else if (text.startsWith("}}", cursor)) {
        end = cursor;
        break;
      } else {
        cursor += 1;
      }
    }
    if (end < 0) {
      break;
    }
    let contentEnd = end;
    if (text[contentEnd - 1] === "-" && /\s/.test(text[contentEnd - 2] ?? "")) {
      contentEnd -= 1;
    }
    actions.push({ open: offset, start, end: contentEnd, close: end + 2 });
    offset = end + 2;
  }
  return actions;
}
function lexAction(text, start, end) {
  const tokens = [];
  let cursor = start;
  const push = (kind, tokenEnd, value) => {
    tokens.push({
      kind,
      text: text.slice(cursor, tokenEnd),
      start: cursor,
      end: tokenEnd,
      value
    });
    cursor = tokenEnd;
  };
  while (cursor < end) {
    const character = text[cursor];
    const rest = text.slice(cursor, end);
    if (/\s/.test(character)) {
      cursor += 1;
    } else if (character === '"' || character === "`") {
      const tokenEnd = Math.min(skipQuoted(text, cursor, character), end);
      const inner = text.slice(cursor + 1, tokenEnd - 1);
      let value = inner;
      if (character === '"') {
        try {
          value = JSON.parse(text.slice(cursor, tokenEnd));
        } catch {
          value = inner;
        }
      }
      push("string", tokenEnd, value);
    } else if (character === "'") {
      push("other", Math.min(skipQuoted(text, cursor, "'"), end));
    } else if (character === "$") {
      push("variable", cursor + rest.match(/^\$[A-Za-z0-9_]*/)[0].length);
    } else if (character === ".") {
      const field = rest.match(/^\.[A-Za-z_][A-Za-z0-9_]*/);
      if (field) {
        push("field", cursor + field[0].length, field[0].slice(1));
      } else {
        push("dot", cursor + 1);
      }
    } else if (rest.startsWith(":=")) {
      push("declare", cursor + 2);
    } else if (character === "=") {
      push("assign", cursor + 1);
    } else if (character === "(") {
      push("lparen", cursor + 1);
    } else if (character === ")") {
      push("rparen", cursor + 1);
    } else if (character === "|") {
      push("pipe", cursor + 1);
    } else if (character === ",") {
      push("comma", cursor + 1);
    } else if (/[A-Za-z_]/.test(character)) {
      push("identifier", cursor + rest.match(/^[A-Za-z_][A-Za-z0-9_]*/)[0].length);
    } else if (/[-+0-9]/.test(character) && /^[-+]?\d/.test(rest)) {
      push("other", cursor + rest.match(/^[-+]?\d[\w.]*/)[0].length);
    } else {
      push("other", cursor + 1);
    }
  }
  return tokens;
}
function literalHandleKey(text, action) {
  const [fn, key, extra] = lexAction(text, action.start, action.end);
  if (fn?.text !== "handle" || key?.kind !== "string" || fn.end === key.start || extra) {
    return void 0;
  }
  return {
    name: key.value,
    nameStartOffset: key.start + 1,
    nameEndOffset: key.end - 1
  };
}
function namedTemplateReferences(source) {
  const text = source.replace(/^\/\/[^\r\n]*/gm, (line) => " ".repeat(line.length));
  const references = [];
  for (const action of templateActions(text)) {
    if (text.slice(action.start, action.end).trimStart().startsWith("/*")) {
      continue;
    }
    const tokens = lexAction(text, action.start, action.end);
    for (const [index, token] of tokens.entries()) {
      const name = tokens[index + 1];
      if (token.kind !== "identifier" || name?.kind !== "string" || token.end === name.start) {
        continue;
      }
      const previous = tokens[index - 1];
      const declaration = index === 0 && (token.text === "define" || token.text === "block");
      const include = token.text === "include" && (!previous || previous.kind === "lparen" || previous.kind === "pipe" || previous.kind === "declare" || previous.kind === "assign" || previous.kind === "identifier" && SCOPED_KEYWORDS.has(previous.text));
      if (declaration || include || index === 0 && token.text === "template") {
        references.push({
          name: name.value,
          start: name.start + 1,
          end: name.end - 1,
          declaration
        });
      }
    }
  }
  return references;
}
var ActionParser = class {
  constructor(tokens, lookup, references) {
    this.tokens = tokens;
    this.lookup = lookup;
    this.references = references;
  }
  index = 0;
  get position() {
    return this.index;
  }
  set position(value) {
    this.index = value;
  }
  peek(offset = 0) {
    return this.tokens[this.index + offset];
  }
  parsePipeline() {
    const commands = [];
    while (this.index < this.tokens.length) {
      commands.push(this.parseCommand());
      if (this.peek()?.kind !== "pipe") {
        break;
      }
      this.index += 1;
    }
    return commands.length === 1 ? commands[0] : void 0;
  }
  parseCommand() {
    const operands = [];
    while (this.index < this.tokens.length) {
      const kind = this.peek().kind;
      if (kind === "pipe" || kind === "rparen") {
        break;
      }
      operands.push(this.parseOperand());
    }
    const [first, ...args] = operands;
    if (first?.identifier === "index") {
      let path = args[0]?.path;
      for (const arg of args.slice(1)) {
        const token = arg.stringToken;
        if (!path || token?.value === void 0) {
          return void 0;
        }
        path = [...path, token.value];
        this.references.push({
          path,
          start: token.start + 1,
          end: token.end - 1
        });
      }
      return path;
    }
    return operands.length === 1 ? first.path : void 0;
  }
  parseOperand() {
    const token = this.peek();
    this.index += 1;
    let path;
    switch (token.kind) {
      case "variable":
        path = token.text === "$" ? [] : this.lookup(token.text);
        if (path && token.text !== "$") {
          this.references.push({
            path,
            start: token.start,
            end: token.end,
            variable: true
          });
        }
        break;
      case "lparen":
        path = this.parsePipeline();
        if (this.peek()?.kind === "rparen") {
          this.index += 1;
        }
        break;
      case "field":
        this.index -= 1;
        break;
      case "identifier":
        if (token.text === "rootValues") {
          path = [];
          break;
        }
        return { path: void 0, identifier: token.text };
      case "string":
        return { path: void 0, stringToken: token };
      default:
        return { path: void 0 };
    }
    let previousEnd = this.index > 0 ? this.tokens[this.index - 1].end : -1;
    if (token.kind === "field") {
      previousEnd = token.start;
    }
    while (this.peek()?.kind === "field" && this.peek().start === previousEnd) {
      const field = this.peek();
      this.index += 1;
      previousEnd = field.end;
      if (path) {
        path = [...path, field.value];
        this.references.push({
          path,
          start: field.start + 1,
          end: field.end
        });
      }
    }
    return { path };
  }
};
function analyzeTemplate(text) {
  const references = [];
  const scopes = [{ variables: /* @__PURE__ */ new Map(), barrier: false }];
  const lookup = (name) => {
    for (let index = scopes.length - 1; index >= 0; index -= 1) {
      const scope = scopes[index];
      if (scope.variables.has(name)) {
        return scope.variables.get(name);
      }
      if (scope.barrier) {
        break;
      }
    }
    return void 0;
  };
  const assign = (name, path) => {
    for (let index = scopes.length - 1; index >= 0; index -= 1) {
      const scope = scopes[index];
      if (scope.variables.has(name) || scope.barrier || index === 0) {
        scope.variables.set(name, path);
        return;
      }
    }
  };
  for (const action of templateActions(text)) {
    if (text.slice(action.start, action.end).trimStart().startsWith("/*")) {
      continue;
    }
    const tokens = lexAction(text, action.start, action.end);
    const parser = new ActionParser(tokens, lookup, references);
    const keyword = tokens[0]?.kind === "identifier" ? tokens[0].text : "";
    if (keyword === "end") {
      if (scopes.length > 1) {
        scopes.pop();
      }
      continue;
    }
    if (keyword === "define") {
      scopes.push({ variables: /* @__PURE__ */ new Map(), barrier: true });
      continue;
    }
    if (keyword === "break" || keyword === "continue") {
      continue;
    }
    let isRange = keyword === "range";
    if (keyword === "template" || keyword === "block") {
      parser.position = 2;
      parser.parsePipeline();
      if (keyword === "block") {
        scopes.push({ variables: /* @__PURE__ */ new Map(), barrier: true });
      }
      continue;
    }
    if (SCOPED_KEYWORDS.has(keyword)) {
      scopes.push({ variables: /* @__PURE__ */ new Map(), barrier: false });
      parser.position = 1;
    } else if (keyword === "else") {
      const next = tokens[1];
      parser.position = next?.kind === "identifier" && SCOPED_KEYWORDS.has(next.text) ? 2 : 1;
      isRange = next?.text === "range";
    }
    const declared = [];
    const start = parser.position;
    let operator;
    if (parser.peek()?.kind === "variable") {
      declared.push(parser.peek());
      let offset = 1;
      if (parser.peek(1)?.kind === "comma" && parser.peek(2)?.kind === "variable") {
        declared.push(parser.peek(2));
        offset = 3;
      }
      const candidate = parser.peek(offset);
      if (candidate?.kind === "declare" || candidate?.kind === "assign") {
        operator = candidate;
        parser.position = start + offset + 1;
      } else {
        declared.length = 0;
      }
    }
    const value = parser.parsePipeline();
    if (!operator) {
      continue;
    }
    const element = value && isRange ? [...value, WILDCARD] : value;
    const bindings = isRange ? declared.length === 2 ? [
      [declared[0].text, void 0],
      [declared[1].text, element]
    ] : [[declared[0].text, element]] : [[declared[0].text, element]];
    for (const [name, path] of bindings) {
      if (operator.kind === "declare") {
        scopes[scopes.length - 1].variables.set(name, path);
      } else {
        assign(name, path);
      }
    }
  }
  const variables = /* @__PURE__ */ new Map();
  for (let index = scopes.length - 1; index >= 0; index -= 1) {
    const scope = scopes[index];
    for (const [name, path] of scope.variables) {
      if (!variables.has(name)) {
        variables.set(name, path);
      }
    }
    if (scope.barrier) {
      break;
    }
  }
  return { references, variables };
}
function referenceAtOffset(references, offset) {
  return references.find(
    (reference) => reference.start <= offset && offset <= reference.end
  );
}

// src/features/gameData/parsers/localization.ts
var LOCALIZATION_ENTRY_START = /<content\b[^>]*?\scontentuid\s*=\s*(["'])/g;
var LOCALIZATION_ENTRY_END = /[^<>]*>([\s\S]*?)<\/content>/y;
function decodeXmlEntities(text) {
  return text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&amp;", "&");
}
function localizationText(content) {
  return decodeXmlEntities(content).replace(/<br\s*\/?>/gi, "\n").replace(/<\/?LSTag\b[^>]*>/gi, "").replace(/<[^>]+>/g, "").split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).join("\n").trim();
}
function localizationPreview(content) {
  const preview = content.replace(/\s+/g, " ").trim();
  return preview.length > 100 ? `${preview.slice(0, 97)}...` : preview;
}
function parseLocalizationEntries(text) {
  const entries = [];
  const actions = new Map(templateActions(text).map((action) => [action.open, action]));
  const startPattern = new RegExp(LOCALIZATION_ENTRY_START);
  const endPattern = new RegExp(LOCALIZATION_ENTRY_END);
  for (let match = startPattern.exec(text); match; match = startPattern.exec(text)) {
    const valueStart = startPattern.lastIndex;
    const quote = match[1];
    const action = actions.get(valueStart);
    const valueEnd = action?.close ?? text.indexOf(quote, valueStart);
    if (valueEnd <= valueStart || text[valueEnd] !== quote) {
      continue;
    }
    const value = text.slice(valueStart, valueEnd);
    if (!action && /[\r\n<>]/.test(value)) {
      continue;
    }
    endPattern.lastIndex = valueEnd + 1;
    const content = endPattern.exec(text);
    if (!content) {
      continue;
    }
    startPattern.lastIndex = endPattern.lastIndex;
    const key = action && literalHandleKey(text, action);
    const hoverText = localizationText(content[1]);
    const displayName = localizationPreview(hoverText);
    entries.push({
      ...key ?? { name: value, nameStartOffset: valueStart, nameEndOffset: valueEnd },
      ...key && { templateHandle: true },
      type: "LocalizedString",
      detail: displayName,
      displayName,
      hoverText,
      startOffset: match.index,
      endOffset: endPattern.lastIndex
    });
  }
  return entries;
}

// src/features/gameData/parsers/lsx.ts
var ROOT_TEMPLATE_NODE_PATTERN = /<node\s+id="GameObjects"\s*>([\s\S]*?)(?=<children>|<\/node>)/g;
var CLASS_DESCRIPTION_NODE_PATTERN = /<node\s+id="ClassDescription"\s*>([\s\S]*?)(?=<children>|<\/node>)/g;
var XML_ATTRIBUTE_PATTERN = /<attribute\b([^>]*)\/?>/g;
var XML_PROPERTY_PATTERN = /([A-Za-z_][A-Za-z0-9_]*)="([^"]*)"/g;
function parseXmlProperties(attributeText) {
  return new Map(
    Array.from(
      attributeText.matchAll(XML_PROPERTY_PATTERN),
      (match) => [match[1], match[2]]
    )
  );
}
function directXmlAttributesForNode(nodeMatch) {
  const directAttributes = /* @__PURE__ */ new Map();
  const nodeBody = nodeMatch[1];
  const nodeMatchIndex = nodeMatch.index ?? 0;
  const nodeBodyOffset = nodeMatchIndex + nodeMatch[0].indexOf(nodeBody);
  for (const attributeMatch of nodeBody.matchAll(XML_ATTRIBUTE_PATTERN)) {
    const properties = parseXmlProperties(attributeMatch[1]);
    const id = properties.get("id");
    const value = properties.get("value");
    if (!id || value === void 0) {
      continue;
    }
    const valueMarker = `value="${value}"`;
    directAttributes.set(id, {
      value,
      valueStartOffset: nodeBodyOffset + attributeMatch.index + attributeMatch[0].indexOf(valueMarker) + 'value="'.length
    });
  }
  return {
    attributes: directAttributes,
    nodeEndOffset: nodeBodyOffset + nodeBody.length
  };
}
function parseRootTemplateEntries(text) {
  const entries = [];
  for (const nodeMatch of text.matchAll(ROOT_TEMPLATE_NODE_PATTERN)) {
    const nodeMatchIndex = nodeMatch.index ?? 0;
    const { attributes, nodeEndOffset } = directXmlAttributesForNode(nodeMatch);
    const mapKey = attributes.get("MapKey");
    if (!mapKey) {
      continue;
    }
    const displayName = attributes.get("Stats")?.value ?? attributes.get("Name")?.value ?? mapKey.value;
    entries.push({
      name: mapKey.value,
      type: "RootTemplate",
      detail: displayName,
      displayName,
      startOffset: nodeMatchIndex,
      endOffset: nodeEndOffset,
      nameStartOffset: mapKey.valueStartOffset,
      nameEndOffset: mapKey.valueStartOffset + mapKey.value.length
    });
  }
  return entries;
}
function parseClassDescriptionEntries(text) {
  const entries = [];
  for (const nodeMatch of text.matchAll(CLASS_DESCRIPTION_NODE_PATTERN)) {
    const nodeMatchIndex = nodeMatch.index ?? 0;
    const { attributes, nodeEndOffset } = directXmlAttributesForNode(nodeMatch);
    const uuid = attributes.get("UUID");
    const progressionTableUuid = attributes.get("ProgressionTableUUID");
    const primaryIdentifier = uuid ?? progressionTableUuid;
    if (!primaryIdentifier) {
      continue;
    }
    const displayName = attributes.get("Name")?.value ?? primaryIdentifier.value;
    const aliases = uuid && progressionTableUuid && progressionTableUuid.value !== uuid.value ? [
      {
        name: progressionTableUuid.value,
        nameStartOffset: progressionTableUuid.valueStartOffset,
        nameEndOffset: progressionTableUuid.valueStartOffset + progressionTableUuid.value.length
      }
    ] : [];
    const identifierNames = [uuid, progressionTableUuid].filter(
      (identifier) => identifier !== void 0
    ).map((identifier) => identifier.value);
    entries.push({
      name: primaryIdentifier.value,
      aliases,
      type: "ClassDescription",
      detail: displayName,
      displayName,
      symbolDetail: identifierNames.join(" / "),
      startOffset: nodeMatchIndex,
      endOffset: nodeEndOffset,
      nameStartOffset: primaryIdentifier.valueStartOffset,
      nameEndOffset: primaryIdentifier.valueStartOffset + primaryIdentifier.value.length
    });
  }
  return entries;
}

// src/features/gameData/parsers/stats.ts
var ENTRY_PATTERN = /^new entry[ \t]+"([^"\r\n]+)"[ \t]*\r?$/gm;
var TYPE_PATTERN = /^type[ \t]+"([^"\r\n]+)"[ \t]*\r?$/m;
function parseStatsEntries(text) {
  const matches = Array.from(text.matchAll(ENTRY_PATTERN));
  return matches.map((match, index) => {
    const matchIndex = match.index;
    const nextMatchIndex = matches[index + 1]?.index;
    const rawEndOffset = nextMatchIndex ?? text.length;
    let endOffset = rawEndOffset;
    while (endOffset > matchIndex && /\s/.test(text[endOffset - 1])) {
      endOffset -= 1;
    }
    const minimumEndOffset = matchIndex + match[0].length;
    endOffset = Math.max(endOffset, minimumEndOffset);
    const blockText = text.slice(minimumEndOffset, rawEndOffset);
    const typeMatch = TYPE_PATTERN.exec(blockText);
    const name = match[1];
    const nameOffset = matchIndex + match[0].indexOf(name);
    return {
      name,
      type: typeMatch?.[1] ?? "",
      startOffset: matchIndex,
      endOffset,
      nameStartOffset: nameOffset,
      nameEndOffset: nameOffset + name.length
    };
  });
}

// src/features/gameData/declarationIndex.ts
var SOURCE_FILES_PATTERN = "{**/*.txt,**/*.tpl,**/*.loca.xml,**/RootTemplates/**/*.lsf.lsx,**/ClassDescriptions/*ClassDescriptions.lsx}";
var SOURCE_FILES_EXCLUDE_PATTERN = "**/{.git,build,bin,node_modules,output,temp,Wiki}/**";
var EXCLUDED_PATH_SEGMENTS = /* @__PURE__ */ new Set([
  ".git",
  "build",
  "bin",
  "node_modules",
  "output",
  "temp",
  "wiki"
]);
var SYMBOL_KIND_NAMES = {
  Armor: "Object",
  Character: "Class",
  ClassDescription: "Class",
  CriticalHitTypeData: "Enum",
  InterruptData: "Event",
  LocalizedString: "String",
  Object: "Object",
  ObjectCategories: "Namespace",
  PassiveData: "Property",
  RootTemplate: "Object",
  SpellData: "Function",
  StatusData: "Event",
  Weapon: "Object"
};
function createLineStarts(text) {
  const starts = [0];
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) {
      starts.push(index + 1);
    }
  }
  return starts;
}
function positionForOffset(lineStarts, offset) {
  let low = 0;
  let high = lineStarts.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (lineStarts[middle] <= offset) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  const line = Math.max(0, low - 1);
  return {
    line,
    character: offset - lineStarts[line]
  };
}
function uriPath(uri) {
  return uri.path || uri.fsPath || uri.toString();
}
function localizationModDirectory(uri) {
  const path = uriPath(uri);
  const localization = path.toLowerCase().lastIndexOf("/localization/");
  return localization >= 0 ? path.slice(0, localization + 1) : void 0;
}
function entriesForUri(uri, text) {
  const lowerPath = uriPath(uri).toLowerCase();
  if (lowerPath.endsWith(".loca.xml")) {
    return parseLocalizationEntries(text);
  }
  if (lowerPath.endsWith("classdescriptions.lsx")) {
    return parseClassDescriptionEntries(text);
  }
  if (lowerPath.endsWith(".lsf.lsx")) {
    return parseRootTemplateEntries(text);
  }
  return parseStatsEntries(text);
}
function isSourceFile(vscodeApi, uri) {
  const relativePath = vscodeApi.workspace.asRelativePath(uri, false).replaceAll("\\", "/");
  const lowerPath = relativePath.toLowerCase();
  const segments = lowerPath.split("/");
  const isSupportedFile = lowerPath.endsWith(".txt") || lowerPath.endsWith(".tpl") || lowerPath.endsWith(".loca.xml") || lowerPath.endsWith(".lsf.lsx") && segments.includes("roottemplates") || lowerPath.endsWith("classdescriptions.lsx") && segments.includes("classdescriptions");
  return isSupportedFile && !segments.some((segment) => EXCLUDED_PATH_SEGMENTS.has(segment));
}
function symbolKindForType(vscodeApi, type) {
  const kindName = SYMBOL_KIND_NAMES[type] ?? "Object";
  return vscodeApi.SymbolKind[kindName];
}
var GameDataDeclarationIndex = class {
  constructor(vscodeApi) {
    this.vscodeApi = vscodeApi;
    this.ready = this.initialize();
  }
  ready;
  declarationsByUri = /* @__PURE__ */ new Map();
  declarationsByName = /* @__PURE__ */ new Map();
  templateHandlesByKey = /* @__PURE__ */ new Map();
  localizationByName = /* @__PURE__ */ new Map();
  async initialize() {
    const uris = await this.vscodeApi.workspace.findFiles(
      SOURCE_FILES_PATTERN,
      SOURCE_FILES_EXCLUDE_PATTERN
    );
    await Promise.all(
      uris.map(async (uri) => {
        if (isSourceFile(this.vscodeApi, uri)) {
          await this.loadUri(uri, false);
        }
      })
    );
    this.rebuildNameIndex();
  }
  async loadUri(uri, rebuild = true) {
    try {
      const bytes = await this.vscodeApi.workspace.fs.readFile(uri);
      this.setText(uri, import_node_buffer.Buffer.from(bytes).toString("utf8"), rebuild);
    } catch {
      this.removeUri(uri);
    }
  }
  setText(uri, text, rebuild = true) {
    if (!isSourceFile(this.vscodeApi, uri)) {
      return;
    }
    const lineStarts = createLineStarts(text);
    const declarations = entriesForUri(uri, text).map((entry) => {
      const identifiers = [
        {
          name: entry.name,
          nameStartOffset: entry.nameStartOffset,
          nameEndOffset: entry.nameEndOffset
        },
        ...entry.aliases ?? []
      ].map((identifier) => {
        const start = positionForOffset(
          lineStarts,
          identifier.nameStartOffset
        );
        const end = positionForOffset(
          lineStarts,
          identifier.nameEndOffset
        );
        return {
          name: identifier.name,
          location: new this.vscodeApi.Location(
            uri,
            new this.vscodeApi.Range(
              new this.vscodeApi.Position(start.line, start.character),
              new this.vscodeApi.Position(end.line, end.character)
            )
          )
        };
      });
      const location = identifiers[0].location;
      return {
        name: entry.name,
        type: entry.type,
        templateHandle: entry.templateHandle,
        detail: entry.detail ?? "",
        displayName: entry.displayName ?? "",
        symbolDetail: entry.symbolDetail ?? "",
        hoverText: entry.hoverText ?? "",
        location,
        identifiers
      };
    });
    this.declarationsByUri.set(uri.toString(), declarations);
    if (rebuild) {
      this.rebuildNameIndex();
    }
  }
  removeUri(uri) {
    if (this.declarationsByUri.delete(uri.toString())) {
      this.rebuildNameIndex();
    }
  }
  rebuildNameIndex() {
    const declarationsByName = /* @__PURE__ */ new Map();
    const templateHandlesByKey = /* @__PURE__ */ new Map();
    const localizationByName = /* @__PURE__ */ new Map();
    for (const declarations of this.declarationsByUri.values()) {
      for (const declaration of declarations) {
        if (declaration.templateHandle) {
          const matches = templateHandlesByKey.get(declaration.name) ?? [];
          matches.push(declaration.location);
          templateHandlesByKey.set(declaration.name, matches);
          continue;
        }
        for (const identifier of declaration.identifiers) {
          const matches = declarationsByName.get(identifier.name) ?? [];
          matches.push(identifier.location);
          declarationsByName.set(identifier.name, matches);
        }
        if (declaration.hoverText) {
          const localizations = localizationByName.get(declaration.name) ?? [];
          localizations.push({
            text: declaration.hoverText,
            location: declaration.location
          });
          localizationByName.set(declaration.name, localizations);
        }
      }
    }
    for (const locations of [...declarationsByName.values(), ...templateHandlesByKey.values()]) {
      locations.sort((left, right) => {
        const pathComparison = left.uri.toString().localeCompare(right.uri.toString());
        if (pathComparison !== 0) {
          return pathComparison;
        }
        return left.range.start.compareTo(right.range.start);
      });
    }
    for (const localizations of localizationByName.values()) {
      localizations.sort(
        (left, right) => left.location.uri.toString().localeCompare(right.location.uri.toString())
      );
    }
    this.declarationsByName = declarationsByName;
    this.templateHandlesByKey = templateHandlesByKey;
    this.localizationByName = localizationByName;
  }
  definitionsFor(name) {
    return this.declarationsByName.get(name) ?? [];
  }
  templateHandleDefinitionsFor(key, source) {
    const sourcePath = uriPath(source);
    const candidates = this.templateHandlesByKey.get(key) ?? [];
    return candidates.filter(({ uri }) => {
      const directory = localizationModDirectory(uri);
      return directory !== void 0 && sourcePath.startsWith(directory);
    });
  }
  hasDefinition(name) {
    return this.declarationsByName.has(name);
  }
  localizationHoverFor(name) {
    const localizations = this.localizationByName.get(name) ?? [];
    return Array.from(
      new Set(
        localizations.map((localization) => localization.text)
      )
    );
  }
  workspaceSymbolsFor(query, token) {
    const normalizedQuery = query.toLowerCase();
    const symbols = [];
    for (const declarations of this.declarationsByUri.values()) {
      for (const declaration of declarations) {
        if (token.isCancellationRequested) {
          return symbols;
        }
        const hasDisplayName = Boolean(declaration.displayName);
        const identifierText = declaration.identifiers.map((identifier) => identifier.name).join("\n");
        const searchableText = hasDisplayName ? `${identifierText}
${declaration.displayName}
${declaration.hoverText}` : identifierText;
        if (!searchableText.toLowerCase().includes(normalizedQuery)) {
          continue;
        }
        symbols.push(
          new this.vscodeApi.SymbolInformation(
            hasDisplayName ? declaration.displayName : declaration.name,
            symbolKindForType(this.vscodeApi, declaration.type),
            hasDisplayName ? declaration.symbolDetail || declaration.name : declaration.type,
            declaration.location
          )
        );
      }
    }
    symbols.sort((left, right) => {
      const nameComparison = left.name.localeCompare(right.name);
      if (nameComparison !== 0) {
        return nameComparison;
      }
      const pathComparison = left.location.uri.toString().localeCompare(right.location.uri.toString());
      if (pathComparison !== 0) {
        return pathComparison;
      }
      return left.location.range.start.compareTo(
        right.location.range.start
      );
    });
    return symbols;
  }
};

// src/features/buildResultSelection.ts
function matchingOffset(source, result, start, end) {
  const text = source.slice(start, end);
  const first = result.indexOf(text);
  const second = first < 0 ? -1 : result.indexOf(text, first + 1);
  if (second < 0) {
    return first;
  }
  let best = -1;
  let bestScore = 0;
  for (let offset = first; offset >= 0; offset = result.indexOf(text, offset + 1)) {
    let score = 0;
    for (let distance = 1; distance <= 160 && distance <= start && distance <= offset; distance++) {
      const character = source[start - distance];
      if (character !== result[offset - distance]) break;
      if (/\S/.test(character)) score++;
    }
    const resultEnd = offset + text.length;
    for (let distance = 0; distance < 160 && end + distance < source.length; distance++) {
      const character = source[end + distance];
      if (character !== result[resultEnd + distance]) break;
      if (/\S/.test(character)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      best = offset;
    } else if (score === bestScore) {
      best = -1;
    }
  }
  return bestScore >= 8 ? best : -1;
}
function findBuildSelection(sourceText, resultText, selection, focus) {
  const source = sourceText.replaceAll("\r\n", "\n");
  const result = resultText.replaceAll("\r\n", "\n");
  const sourceLines = createLineStarts(source);
  const resultLines = createLineStarts(result);
  const start = sourceLines[selection.start.line] + selection.start.character;
  const end = sourceLines[selection.end.line] + selection.end.character;
  if (start < end && /\S/.test(source.slice(start, end))) {
    const offset = matchingOffset(source, result, start, end);
    if (offset >= 0) {
      return {
        start: positionForOffset(resultLines, offset),
        end: positionForOffset(resultLines, offset + end - start)
      };
    }
  }
  for (const delta of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) {
    const line = focus.line + delta;
    const lineStart = sourceLines[line];
    if (lineStart === void 0) continue;
    const lineEnd = sourceLines[line + 1] === void 0 ? source.length : sourceLines[line + 1] - 1;
    const lineText = source.slice(lineStart, lineEnd);
    const anchor = lineText.trim();
    if (!anchor) continue;
    const indent = lineText.indexOf(anchor);
    const offset = matchingOffset(source, result, lineStart + indent, lineStart + indent + anchor.length);
    if (offset >= 0) {
      const column = delta === 0 ? Math.max(0, Math.min(anchor.length, focus.character - indent)) : 0;
      const position = positionForOffset(resultLines, offset + column);
      return { start: position, end: position };
    }
  }
  return void 0;
}

// src/features/buildSourceMap.ts
var import_node_crypto = require("node:crypto");
function isSpan(value, sourceLength, outputLength) {
  if (!value || typeof value !== "object") return false;
  const span = value;
  return [span.sourceStart, span.sourceEnd, span.outputStart, span.outputEnd].every(Number.isSafeInteger) && 0 <= span.sourceStart && span.sourceStart < span.sourceEnd && span.sourceEnd <= sourceLength && 0 <= span.outputStart && span.outputStart < span.outputEnd && span.outputEnd <= outputLength && (span.literal === void 0 || span.literal === true && span.sourceEnd - span.sourceStart === span.outputEnd - span.outputStart);
}
function hash(text) {
  return (0, import_node_crypto.createHash)("sha256").update(text).digest("hex");
}
function findMappedBuildSelection(sourceText, resultText, selection, focus, rawMap) {
  let parsed;
  try {
    parsed = JSON.parse(rawMap);
  } catch {
    return void 0;
  }
  if (!parsed || typeof parsed !== "object") return void 0;
  const map = parsed;
  const source = sourceText.replaceAll("\r\n", "\n");
  const result = resultText.replaceAll("\r\n", "\n");
  if (map.version !== 1 || !Array.isArray(map.spans) || map.sourceHash !== hash(source) || map.outputHash !== hash(result)) return void 0;
  const sourceLength = Buffer.byteLength(source);
  const output = Buffer.from(result);
  const spans = map.spans.filter((span) => isSpan(span, sourceLength, output.length));
  const lines = createLineStarts(source);
  const byteOffset = (position2) => Buffer.byteLength(source.slice(0, lines[position2.line] + position2.character));
  const empty = selection.start.line === selection.end.line && selection.start.character === selection.end.character;
  const start = byteOffset(empty ? focus : selection.start);
  const end = empty ? start : byteOffset(selection.end);
  const first = spans.findIndex((span) => start < span.sourceEnd && (empty ? start >= span.sourceStart : end > span.sourceStart));
  if (first < 0) return void 0;
  const startOf = (span) => span.literal ? span.outputStart + Math.max(0, start - span.sourceStart) : span.outputStart;
  const endOf = (span) => span.literal ? span.outputStart + Math.min(end, span.sourceEnd) - span.sourceStart : span.outputEnd;
  const initial = spans[first];
  let last = initial;
  for (const next of spans.slice(first + 1)) {
    if (end <= last.sourceEnd || end <= next.sourceStart || next.sourceStart < last.sourceEnd || next.outputStart !== last.outputEnd) break;
    last = next;
  }
  const resultLines = createLineStarts(result);
  const position = (byte) => positionForOffset(resultLines, output.subarray(0, byte).toString().length);
  return { start: position(startOf(initial)), end: position(endOf(last)) };
}

// src/features/buildResult.ts
var COMMAND = "bg3ModdingTools.openBuildResult";
var CONTEXT = "bg3ModdingTools.buildResultSources";
async function fileExists(vscodeApi, uri) {
  try {
    const { type } = await vscodeApi.workspace.fs.stat(uri);
    return (type & vscodeApi.FileType.File) !== 0;
  } catch {
    return false;
  }
}
async function readBuildSourceMap(vscodeApi, result) {
  const workspace = vscodeApi.workspace;
  const folder = workspace.getWorkspaceFolder(result);
  const relative = workspace.asRelativePath(result, false).replaceAll("\\", "/");
  if (!folder || !relative.startsWith("build/")) return void 0;
  const map = vscodeApi.Uri.joinPath(folder.uri, "build", ".sourcemaps", relative.slice(6) + ".map.json");
  try {
    return Buffer.from(await workspace.fs.readFile(map)).toString("utf8");
  } catch {
    return void 0;
  }
}
async function buildResultFor(vscodeApi, source) {
  const workspace = vscodeApi.workspace;
  const folder = source.scheme === "file" && workspace.getWorkspaceFolder(source);
  if (!folder) {
    return void 0;
  }
  const segments = workspace.asRelativePath(source, false).replaceAll("\\", "/").split("/");
  const [mod, ...sourcePath] = segments;
  const filename = sourcePath.at(-1);
  if (!mod || !filename || filename.startsWith(".") || filename.endsWith(".tpl") || filename.toLowerCase() === "!wikilinks.yaml") {
    return void 0;
  }
  segments[segments.length - 1] = filename.replace(/\.ya?ml$/, ".json");
  const result = vscodeApi.Uri.joinPath(folder.uri, "build", ...segments);
  if (mod === "Wiki") {
    return /\.md$/i.test(filename) && await fileExists(vscodeApi, result) ? result : void 0;
  }
  const meta = vscodeApi.Uri.joinPath(folder.uri, mod, "Mods", mod, "meta.lsx");
  return await fileExists(vscodeApi, result) && await fileExists(vscodeApi, meta) ? result : void 0;
}
function registerBuildResultFeature(vscodeApi, context) {
  const { commands, window, workspace } = vscodeApi;
  const { tabGroups } = window;
  const resourceFor = (tab) => {
    const input = tab?.input;
    return input instanceof vscodeApi.TabInputText || input instanceof vscodeApi.TabInputCustom ? input.uri : void 0;
  };
  const watcher = workspace.createFileSystemWatcher("**/build/**", false, true, false);
  let refreshTimer;
  let refreshId = 0;
  const scheduleRefresh = () => {
    const id = ++refreshId;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
      const sources = tabGroups.all.map(({ activeTab }) => resourceFor(activeTab));
      const available = await Promise.all(sources.map(
        async (source) => source && await buildResultFor(vscodeApi, source) ? [source.fsPath, source.path] : []
      ));
      if (id === refreshId) {
        await commands.executeCommand("setContext", CONTEXT, [...new Set(available.flat())]);
      }
    }, 75);
  };
  context.subscriptions.push(
    commands.registerCommand(COMMAND, async (source = resourceFor(tabGroups.activeTabGroup.activeTab)) => {
      const sourceEditor = source && [window.activeTextEditor, ...window.visibleTextEditors].find((editor) => editor?.document.uri.toString() === source.toString());
      const selection = sourceEditor?.selection;
      const sourceText = sourceEditor?.document.getText();
      const visibleRanges = sourceEditor?.visibleRanges ?? [];
      const focus = selection && (selection.isEmpty && !visibleRanges.some((range) => range.contains(selection.active)) ? visibleRanges[0]?.start ?? selection.active : selection.start);
      const result = source && await buildResultFor(vscodeApi, source);
      if (!result) {
        scheduleRefresh();
        await window.showInformationMessage("No build result exists for this file.");
        return;
      }
      const matches = (tab) => resourceFor(tab)?.toString() === result.toString();
      const group = tabGroups.all.find(({ activeTab }) => matches(activeTab)) ?? tabGroups.all.find(({ tabs }) => tabs.some(matches));
      const existingTab = group?.tabs.find(matches);
      const options = {
        viewColumn: group?.viewColumn,
        preview: existingTab?.isPreview ?? false
      };
      if (existingTab?.input instanceof vscodeApi.TabInputCustom) {
        await commands.executeCommand("vscode.openWith", result, existingTab.input.viewType, options);
      } else {
        if (sourceText !== void 0 && selection && focus) {
          const document = await workspace.openTextDocument(result).then(void 0, () => void 0);
          const resultText = document?.getText();
          const sourceMap = document && await readBuildSourceMap(vscodeApi, result);
          const match = resultText === void 0 ? void 0 : sourceMap && findMappedBuildSelection(sourceText, resultText, selection, focus, sourceMap) || findBuildSelection(sourceText, resultText, selection, focus);
          if (match) {
            options.selection = new vscodeApi.Range(
              match.start.line,
              match.start.character,
              match.end.line,
              match.end.character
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
    { dispose() {
      ++refreshId;
      clearTimeout(refreshTimer);
    } }
  );
  scheduleRefresh();
}

// src/features/gameData/navigation.ts
var DOCUMENT_SYMBOL_SELECTOR = [
  { scheme: "file", language: "bg3" },
  { scheme: "file", pattern: "**/*.txt" },
  { scheme: "file", pattern: "**/*.tpl" },
  { scheme: "file", pattern: "**/*.loca.xml" },
  {
    scheme: "file",
    pattern: "**/RootTemplates/**/*.lsf.lsx"
  },
  {
    scheme: "file",
    pattern: "**/ClassDescriptions/*ClassDescriptions.lsx"
  }
];
var DEFINITION_SELECTOR = [
  { scheme: "file", pattern: "**/*.txt" },
  { scheme: "file", pattern: "**/*.tpl" },
  { scheme: "file", pattern: "**/*.lsx" },
  { scheme: "file", pattern: "**/*.loca.xml" },
  { scheme: "file", pattern: "**/*.khn" },
  { scheme: "file", pattern: "**/*.md" }
];
var UUID_PATTERN_SOURCE = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
var IDENTIFIER_PATTERN = new RegExp(
  `(?:${UUID_PATTERN_SOURCE}|[A-Za-z_][A-Za-z0-9_]*)`
);
var CLICKABLE_REFERENCE_PATTERN = new RegExp(
  `(?:${UUID_PATTERN_SOURCE}|h[0-9a-zA-Z]{20,})`,
  "g"
);
function definitionLinksFor(originSelectionRange, locations) {
  return locations.map((location) => ({
    originSelectionRange,
    targetUri: location.uri,
    targetRange: location.range,
    targetSelectionRange: location.range
  }));
}
function supportsDefinitionLinks(uri) {
  const path = (uri.path || uri.fsPath || uri.toString()).toLowerCase();
  return path.endsWith(".txt") || path.endsWith(".tpl") || path.endsWith(".lsx") || path.endsWith(".loca.xml") || path.endsWith(".khn") || path.endsWith(".md");
}
function clickableDecorationRanges(vscodeApi, document, declarationIndex) {
  if (!supportsDefinitionLinks(document.uri)) {
    return [];
  }
  const ranges = [];
  const matches = document.getText().matchAll(new RegExp(CLICKABLE_REFERENCE_PATTERN.source, "g"));
  for (const match of matches) {
    const matchIndex = match.index;
    if (!declarationIndex.hasDefinition(match[0])) {
      continue;
    }
    ranges.push(
      new vscodeApi.Range(
        document.positionAt(matchIndex),
        document.positionAt(matchIndex + match[0].length)
      )
    );
  }
  return ranges;
}
function provideDocumentSymbols(vscodeApi, document, token) {
  const entries = entriesForUri(document.uri, document.getText());
  const symbols = [];
  for (const entry of entries) {
    if (token.isCancellationRequested) {
      return symbols;
    }
    const hasDisplayName = Boolean(entry.displayName);
    const range = new vscodeApi.Range(
      document.positionAt(entry.startOffset),
      document.positionAt(entry.endOffset)
    );
    const selectionRange = new vscodeApi.Range(
      document.positionAt(entry.nameStartOffset),
      document.positionAt(entry.nameEndOffset)
    );
    symbols.push(
      new vscodeApi.DocumentSymbol(
        hasDisplayName ? entry.displayName : entry.name,
        hasDisplayName ? entry.symbolDetail || entry.name : entry.detail || entry.type,
        symbolKindForType(vscodeApi, entry.type),
        range,
        selectionRange
      )
    );
  }
  return symbols;
}

// src/features/gameData/references.ts
var import_node_buffer2 = require("node:buffer");
var REFERENCE_FILES_PATTERN = "{**/*.txt,**/*.tpl,**/*.lsx,**/*.loca.xml,**/*.khn,**/*.md}";
var REFERENCE_FILES_EXCLUDE_PATTERN = "**/{.git,build,bin,node_modules,output,temp}/**";
var IDENTIFIER_EDGE_CHARACTER = /[A-Za-z0-9_-]/;
function locationKey(location) {
  const { start, end } = location.range;
  return [
    location.uri.toString(),
    start.line,
    start.character,
    end.line,
    end.character
  ].join(":");
}
function referenceLocationsInText(vscodeApi, uri, text, name) {
  if (!name) {
    return [];
  }
  const locations = [];
  const lineStarts = createLineStarts(text);
  let offset = 0;
  while ((offset = text.indexOf(name, offset)) !== -1) {
    const endOffset = offset + name.length;
    const precedingCharacter = text[offset - 1];
    const followingCharacter = text[endOffset];
    const hasIdentifierBefore = precedingCharacter !== void 0 && IDENTIFIER_EDGE_CHARACTER.test(precedingCharacter);
    const hasIdentifierAfter = followingCharacter !== void 0 && IDENTIFIER_EDGE_CHARACTER.test(followingCharacter);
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
async function scanSourceLocations(vscodeApi, originDocument, includes, locationsInText, token) {
  const uris = await vscodeApi.workspace.findFiles(
    REFERENCE_FILES_PATTERN,
    REFERENCE_FILES_EXCLUDE_PATTERN
  );
  if (token.isCancellationRequested) {
    return [];
  }
  const openDocuments = new Map(
    vscodeApi.workspace.textDocuments.filter((document) => includes(document.uri)).map((document) => [document.uri.toString(), document])
  );
  openDocuments.set(originDocument.uri.toString(), originDocument);
  const urisByKey = new Map(
    uris.filter(includes).map((uri) => [uri.toString(), uri])
  );
  for (const document of openDocuments.values()) {
    urisByKey.set(document.uri.toString(), document.uri);
  }
  const locations = (await Promise.all(
    Array.from(urisByKey.values(), async (uri) => {
      if (token.isCancellationRequested) {
        return [];
      }
      const openDocument = openDocuments.get(uri.toString());
      try {
        const text = openDocument?.getText() ?? import_node_buffer2.Buffer.from(
          await vscodeApi.workspace.fs.readFile(uri)
        ).toString("utf8");
        return locationsInText(uri, text);
      } catch {
        return [];
      }
    })
  )).flat();
  locations.sort((left, right) => {
    const pathComparison = left.uri.toString().localeCompare(right.uri.toString());
    return pathComparison || left.range.start.compareTo(right.range.start);
  });
  return locations;
}
async function findReferences(vscodeApi, declarationIndex, originDocument, name, includeDeclaration, token) {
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
function findTemplateHandleReferences(vscodeApi, originDocument, name, includeDeclaration, token) {
  const directory = localizationModDirectory(originDocument.uri);
  if (!directory) {
    return Promise.resolve([]);
  }
  return scanSourceLocations(
    vscodeApi,
    originDocument,
    (uri) => uri.path.startsWith(directory) && supportsDefinitionLinks(uri),
    (uri, text) => {
      const declarations = /* @__PURE__ */ new Set();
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

// src/features/gameData/index.ts
function registerGameDataFeatures(vscodeApi, context) {
  const declarationIndex = new GameDataDeclarationIndex(vscodeApi);
  const watcher = vscodeApi.workspace.createFileSystemWatcher(
    SOURCE_FILES_PATTERN
  );
  const clickableDecorationType = vscodeApi.window.createTextEditorDecorationType({
    textDecoration: "underline"
  });
  const pendingDocumentUpdates = /* @__PURE__ */ new Map();
  let pendingDecorationUpdate;
  const updateVisibleDecorations = () => {
    for (const editor of vscodeApi.window.visibleTextEditors) {
      editor.setDecorations(
        clickableDecorationType,
        clickableDecorationRanges(
          vscodeApi,
          editor.document,
          declarationIndex
        )
      );
    }
  };
  function scheduleVisibleDecorationUpdate(delay = 0) {
    clearTimeout(pendingDecorationUpdate);
    pendingDecorationUpdate = setTimeout(async () => {
      await declarationIndex.ready;
      updateVisibleDecorations();
      pendingDecorationUpdate = void 0;
    }, delay);
  }
  const updateFromDisk = async (uri) => {
    await declarationIndex.ready;
    if (isSourceFile(vscodeApi, uri)) {
      await declarationIndex.loadUri(uri);
      scheduleVisibleDecorationUpdate();
    }
  };
  const updateFromDocument = (document) => {
    if (!isSourceFile(vscodeApi, document.uri)) {
      return;
    }
    const key = document.uri.toString();
    clearTimeout(pendingDocumentUpdates.get(key));
    pendingDocumentUpdates.set(
      key,
      setTimeout(async () => {
        await declarationIndex.ready;
        declarationIndex.setText(document.uri, document.getText());
        pendingDocumentUpdates.delete(key);
      }, 150)
    );
  };
  context.subscriptions.push(
    vscodeApi.languages.registerDocumentSymbolProvider(
      DOCUMENT_SYMBOL_SELECTOR,
      {
        provideDocumentSymbols(document, token) {
          return provideDocumentSymbols(vscodeApi, document, token);
        }
      },
      {
        label: "BG3 Game Data"
      }
    ),
    vscodeApi.languages.registerDefinitionProvider(
      DEFINITION_SELECTOR,
      {
        async provideDefinition(document, position, token) {
          if (token.isCancellationRequested) {
            return void 0;
          }
          const text = document.getText();
          const offset = document.offsetAt(position);
          const action = templateActions(text).find(
            ({ start, end }) => start <= offset && offset < end
          );
          const key = action && literalHandleKey(text, action);
          const handle = key && key.nameStartOffset <= offset && offset < key.nameEndOffset ? key : void 0;
          const originRange = handle ? new vscodeApi.Range(
            document.positionAt(handle.nameStartOffset),
            document.positionAt(handle.nameEndOffset)
          ) : document.getWordRangeAtPosition(position, IDENTIFIER_PATTERN);
          if (!originRange) {
            return void 0;
          }
          await declarationIndex.ready;
          declarationIndex.setText(document.uri, text);
          if (token.isCancellationRequested) {
            return void 0;
          }
          const definitions = handle ? declarationIndex.templateHandleDefinitionsFor(handle.name, document.uri) : declarationIndex.definitionsFor(document.getText(originRange));
          if (handle) {
            const declaration = definitions.find(
              (location) => location.uri.toString() === document.uri.toString() && location.range.start.compareTo(originRange.start) === 0
            );
            if (declaration) {
              return definitionLinksFor(originRange, [declaration]);
            }
          }
          return definitions.length > 0 ? definitionLinksFor(originRange, definitions) : void 0;
        }
      }
    ),
    vscodeApi.languages.registerReferenceProvider(
      DEFINITION_SELECTOR,
      {
        async provideReferences(document, position, referenceContext, token) {
          if (token.isCancellationRequested) {
            return void 0;
          }
          if (document.uri.path.toLowerCase().endsWith(".loca.xml") && localizationModDirectory(document.uri)) {
            const offset = document.offsetAt(position);
            const declaration = entriesForUri(document.uri, document.getText()).find(
              (entry) => entry.templateHandle && entry.nameStartOffset <= offset && offset < entry.nameEndOffset
            );
            if (declaration) {
              return findTemplateHandleReferences(
                vscodeApi,
                document,
                declaration.name,
                referenceContext.includeDeclaration,
                token
              );
            }
          }
          const wordRange = document.getWordRangeAtPosition(
            position,
            IDENTIFIER_PATTERN
          );
          if (!wordRange || token.isCancellationRequested) {
            return void 0;
          }
          await declarationIndex.ready;
          declarationIndex.setText(document.uri, document.getText());
          const name = document.getText(wordRange);
          if (token.isCancellationRequested || !declarationIndex.hasDefinition(name)) {
            return void 0;
          }
          return findReferences(
            vscodeApi,
            declarationIndex,
            document,
            name,
            referenceContext.includeDeclaration,
            token
          );
        }
      }
    ),
    vscodeApi.languages.registerHoverProvider(DEFINITION_SELECTOR, {
      async provideHover(document, position, token) {
        const wordRange = document.getWordRangeAtPosition(
          position,
          IDENTIFIER_PATTERN
        );
        if (!wordRange || token.isCancellationRequested) {
          return void 0;
        }
        await declarationIndex.ready;
        declarationIndex.setText(document.uri, document.getText());
        if (token.isCancellationRequested) {
          return void 0;
        }
        const name = document.getText(wordRange);
        const contents = declarationIndex.localizationHoverFor(name);
        return contents.length > 0 ? new vscodeApi.Hover(contents, wordRange) : void 0;
      }
    }),
    vscodeApi.languages.registerWorkspaceSymbolProvider({
      async provideWorkspaceSymbols(query, token) {
        await declarationIndex.ready;
        return declarationIndex.workspaceSymbolsFor(query, token);
      }
    }),
    vscodeApi.workspace.onDidChangeTextDocument((event) => {
      updateFromDocument(event.document);
      scheduleVisibleDecorationUpdate(175);
    }),
    vscodeApi.window.onDidChangeVisibleTextEditors(() => {
      scheduleVisibleDecorationUpdate();
    }),
    watcher,
    watcher.onDidCreate(updateFromDisk),
    watcher.onDidChange(updateFromDisk),
    watcher.onDidDelete(async (uri) => {
      await declarationIndex.ready;
      declarationIndex.removeUri(uri);
      scheduleVisibleDecorationUpdate();
    }),
    clickableDecorationType,
    {
      dispose() {
        for (const timeout of pendingDocumentUpdates.values()) {
          clearTimeout(timeout);
        }
        pendingDocumentUpdates.clear();
        clearTimeout(pendingDecorationUpdate);
      }
    }
  );
  scheduleVisibleDecorationUpdate();
}

// src/features/templateValues/completions.ts
var TEMPLATE_VALUE_SELECTOR = [
  { scheme: "file", pattern: "**/*.txt" },
  { scheme: "file", pattern: "**/*.tpl" },
  { scheme: "file", pattern: "**/*.lsx" },
  { scheme: "file", pattern: "**/*.loca.xml" },
  { scheme: "file", pattern: "**/*.khn" },
  { scheme: "file", pattern: "**/*.md" }
];
function provideTemplateValueCompletions(vscodeApi, index, document, position) {
  const cursorOffset = document.offsetAt(position);
  const textBeforeCursor = document.getText().slice(0, cursorOffset);
  const context = templateValueCompletionContext(textBeforeCursor);
  if (!context) {
    return void 0;
  }
  const base = context.variable === "$" ? [] : analyzeTemplate(textBeforeCursor).variables.get(context.variable);
  const root = base && index.treeFor(document.uri);
  if (!root) {
    return void 0;
  }
  const parents = valueNodesAtPath(root, [...base, ...context.parentPath]);
  if (parents.length === 0) {
    return void 0;
  }
  const children = /* @__PURE__ */ new Map();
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
  return [...children.entries()].filter(
    ([name]) => name.toLowerCase().startsWith(context.partial.toLowerCase())
  ).sort(([left], [right]) => left.localeCompare(right)).map(([name, node]) => {
    const item = new vscodeApi.CompletionItem(
      name,
      node.children.size > 0 ? vscodeApi.CompletionItemKind.Module : vscodeApi.CompletionItemKind.Value
    );
    item.range = replaceRange;
    item.detail = valuePreview(node);
    if (node.source) {
      item.documentation = `Defined by ${node.source}`;
    }
    return item;
  });
}

// src/features/templateValues/navigation.ts
var import_node_buffer3 = require("node:buffer");

// src/features/templateValues/valueIndex.ts
var YAML_FILES_PATTERN = "**/*.yaml";
var YAML_EXCLUDE_PATTERN = "**/{.git,.vscode,bin,build,node_modules,output,temp,Wiki}/**";
function normalizedRelativePath(vscodeApi, uri) {
  return vscodeApi.workspace.asRelativePath(uri).replaceAll("\\", "/");
}
function directoryName(path) {
  const separator = path.lastIndexOf("/");
  return separator < 0 ? "" : path.slice(0, separator);
}
function isWithin(path, directory) {
  return directory === "" || path === directory || path.startsWith(`${directory}/`);
}
function projectRootFor(documentPath, files) {
  const markerRoots = files.filter((file) => {
    const filename = file.relativePath.split("/").at(-1)?.toLowerCase();
    return filename === "values.yaml" || filename === "version.yaml";
  }).map((file) => directoryName(file.relativePath)).filter((root) => isWithin(documentPath, root)).sort((a, b) => b.length - a.length);
  return markerRoots[0];
}
var TemplateValueIndex = class {
  constructor(vscodeApi) {
    this.vscodeApi = vscodeApi;
    this.ready = this.loadWorkspace();
  }
  files = /* @__PURE__ */ new Map();
  trees = /* @__PURE__ */ new Map();
  ready;
  async loadWorkspace() {
    const uris = await this.vscodeApi.workspace.findFiles(
      YAML_FILES_PATTERN,
      YAML_EXCLUDE_PATTERN
    );
    await Promise.all(uris.map((uri) => this.loadUri(uri)));
  }
  async loadUri(uri) {
    const bytes = await this.vscodeApi.workspace.fs.readFile(uri);
    this.setText(uri, Buffer.from(bytes).toString("utf8"));
  }
  setText(uri, text) {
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
  removeUri(uri) {
    this.files.delete(uri.toString());
    this.trees.clear();
  }
  projectRootFor(uri) {
    return projectRootFor(
      normalizedRelativePath(this.vscodeApi, uri),
      [...this.files.values()]
    );
  }
  uriFor(relativePath) {
    for (const file of this.files.values()) {
      if (file.relativePath === relativePath) {
        return file.uri;
      }
    }
    return void 0;
  }
  keyAt(uri, line, character) {
    const file = this.files.get(uri.toString());
    const prefix = file && valuePathPrefix(file.relativePath);
    const parsed = prefix && parseValueYaml(file.text);
    if (!parsed) {
      return void 0;
    }
    for (const [pathKey, range] of parsed.keys) {
      if (range.line === line && range.start <= character && character <= range.end) {
        return { ...range, path: [...prefix, ...pathKey.split("\0")] };
      }
    }
    return void 0;
  }
  treeFor(documentUri) {
    const projectRoot = this.projectRootFor(documentUri);
    if (projectRoot === void 0) {
      return void 0;
    }
    let tree = this.trees.get(projectRoot);
    if (!tree) {
      tree = valueTreeFromYamlFiles(
        [...this.files.values()].filter(
          (file) => isWithin(file.relativePath, projectRoot)
        )
      );
      this.trees.set(projectRoot, tree);
    }
    return tree;
  }
};

// src/features/templateValues/navigation.ts
var TEMPLATE_FILES_PATTERN = "{**/*.txt,**/*.tpl,**/*.lsx,**/*.loca.xml,**/*.khn,**/*.md}";
var YAML_SELECTOR = [
  { scheme: "file", pattern: "**/*.yaml" }
];
var TEMPLATE_FILE = /\.(?:txt|tpl|lsx|khn|md|loca\.xml)$/i;
function rangeFor(vscodeApi, location) {
  return new vscodeApi.Range(
    new vscodeApi.Position(location.line, location.start),
    new vscodeApi.Position(location.line, location.end)
  );
}
function referenceRange(document, vscodeApi, reference) {
  return new vscodeApi.Range(
    document.positionAt(reference.start),
    document.positionAt(reference.end)
  );
}
function displayPath(path) {
  return `$.${path.join(".")}`;
}
function sortLocations(locations) {
  const seen = /* @__PURE__ */ new Set();
  return locations.filter((location) => {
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
  }).sort(
    (left, right) => left.uri.toString().localeCompare(right.uri.toString()) || left.range.start.compareTo(right.range.start)
  );
}
var TemplateValueNavigator = class {
  constructor(vscodeApi, index) {
    this.vscodeApi = vscodeApi;
    this.index = index;
  }
  analyses = /* @__PURE__ */ new Map();
  referencesIn(uri, text) {
    const key = uri.toString();
    const cached = this.analyses.get(key);
    if (cached?.text === text) {
      return cached.references;
    }
    const { references } = analyzeTemplate(text);
    this.analyses.set(key, { text, references });
    return references;
  }
  declarationLocations(projectUri, path) {
    const tree = this.index.treeFor(projectUri);
    return tree ? valueNodesAtPath(tree, path).flatMap((node) => node.locations) : [];
  }
  toLocations(locations) {
    return locations.flatMap((location) => {
      const uri = this.index.uriFor(location.relativePath);
      return uri ? [new this.vscodeApi.Location(uri, rangeFor(this.vscodeApi, location))] : [];
    });
  }
  templateReferenceAt(document, position) {
    return referenceAtOffset(
      this.referencesIn(document.uri, document.getText()),
      document.offsetAt(position)
    );
  }
  provideTemplateDefinition(document, position) {
    const reference = this.templateReferenceAt(document, position);
    if (!reference) {
      return void 0;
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
    return links.length > 0 ? links : void 0;
  }
  provideTemplateHover(document, position) {
    const reference = this.templateReferenceAt(document, position);
    const tree = reference && this.index.treeFor(document.uri);
    const nodes = tree ? valueNodesAtPath(tree, reference.path) : [];
    if (nodes.length === 0) {
      return void 0;
    }
    const lines = [`\`${displayPath(reference.path)}\``];
    if (nodes.length === 1) {
      const preview = valuePreview(nodes[0]);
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
      referenceRange(document, this.vscodeApi, reference)
    );
  }
  async provideTemplateReferences(document, position, includeDeclaration, token) {
    const reference = this.templateReferenceAt(document, position);
    const projectRoot = reference && this.index.projectRootFor(document.uri);
    if (!reference || projectRoot === void 0) {
      return void 0;
    }
    return this.usagesOf(
      document.uri,
      projectRoot,
      reference.path,
      includeDeclaration,
      token
    );
  }
  provideYamlDefinition(document, position) {
    this.index.setText(document.uri, document.getText());
    const key = this.index.keyAt(
      document.uri,
      position.line,
      position.character
    );
    if (!key || this.index.projectRootFor(document.uri) === void 0) {
      return void 0;
    }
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
  async provideYamlReferences(document, position, includeDeclaration, token) {
    this.index.setText(document.uri, document.getText());
    const key = this.index.keyAt(
      document.uri,
      position.line,
      position.character
    );
    const projectRoot = key && this.index.projectRootFor(document.uri);
    if (!key || projectRoot === void 0) {
      return void 0;
    }
    return this.usagesOf(
      document.uri,
      projectRoot,
      key.path,
      includeDeclaration,
      token
    );
  }
  async usagesOf(projectUri, projectRoot, path, includeDeclaration, token) {
    const workspace = this.vscodeApi.workspace;
    const inProject = (uri) => TEMPLATE_FILE.test(uri.path) && isWithin(
      workspace.asRelativePath(uri).replaceAll("\\", "/"),
      projectRoot
    );
    const uris = new Map(
      (await workspace.findFiles(TEMPLATE_FILES_PATTERN, YAML_EXCLUDE_PATTERN)).filter(inProject).map((uri) => [uri.toString(), uri])
    );
    const openDocuments = new Map(
      workspace.textDocuments.filter((document) => inProject(document.uri)).map((document) => [document.uri.toString(), document])
    );
    for (const document of openDocuments.values()) {
      uris.set(document.uri.toString(), document.uri);
    }
    if (token.isCancellationRequested) {
      return [];
    }
    const usages = (await Promise.all(
      [...uris.values()].map(async (uri) => {
        let text;
        try {
          text = openDocuments.get(uri.toString())?.getText() ?? import_node_buffer3.Buffer.from(await workspace.fs.readFile(uri)).toString("utf8");
        } catch {
          return [];
        }
        const matches = this.referencesIn(uri, text).filter(
          (reference) => !reference.variable && valuePathsOverlap(reference.path, path)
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
    )).flat();
    const declarations = includeDeclaration ? this.toLocations(this.declarationLocations(projectUri, path)) : [];
    return sortLocations([...declarations, ...usages]);
  }
};

// src/features/templateValues/namedTemplates.ts
function namedTemplateAt(document, position) {
  const offset = document.offsetAt(position);
  return namedTemplateReferences(document.getText()).find(
    ({ start, end }) => start <= offset && offset < end
  );
}
function findNamedTemplateLocations(vscodeApi, index, document, name, matches, token) {
  const relativePath = (uri) => vscodeApi.workspace.asRelativePath(uri).replaceAll("\\", "/");
  const path = relativePath(document.uri);
  const topLevel = path.split("/")[0];
  const projectRoot = index.projectRootFor(document.uri) ?? (path === topLevel || /^(Public|Mods|Localization|Projects|Scripts)$/i.test(topLevel) ? "" : topLevel);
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

// src/features/templateValues/index.ts
function registerTemplateValueFeatures(vscodeApi, context) {
  const index = new TemplateValueIndex(vscodeApi);
  const navigator = new TemplateValueNavigator(vscodeApi, index);
  const watcher = vscodeApi.workspace.createFileSystemWatcher(
    YAML_FILES_PATTERN
  );
  const updateFromDisk = async (uri) => {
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
            return void 0;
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
          return void 0;
        }
        const reference = namedTemplateAt(document, position);
        if (!reference) {
          return navigator.provideTemplateDefinition(document, position);
        }
        const range = new vscodeApi.Range(
          document.positionAt(reference.start),
          document.positionAt(reference.end)
        );
        const locations = reference.declaration ? [new vscodeApi.Location(document.uri, range)] : await findNamedTemplateLocations(
          vscodeApi,
          index,
          document,
          reference.name,
          (match) => match.declaration,
          token
        );
        return locations.length ? definitionLinksFor(range, locations) : void 0;
      }
    }),
    vscodeApi.languages.registerHoverProvider(TEMPLATE_VALUE_SELECTOR, {
      async provideHover(document, position, token) {
        await index.ready;
        return token.isCancellationRequested ? void 0 : navigator.provideTemplateHover(document, position);
      }
    }),
    vscodeApi.languages.registerReferenceProvider(TEMPLATE_VALUE_SELECTOR, {
      async provideReferences(document, position, referenceContext, token) {
        await index.ready;
        const reference = namedTemplateAt(document, position);
        if (reference) {
          return findNamedTemplateLocations(
            vscodeApi,
            index,
            document,
            reference.name,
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
        return token.isCancellationRequested ? void 0 : navigator.provideYamlDefinition(document, position);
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

// src/extension.ts
function activate(context) {
  registerBuildResultFeature(vscode, context);
  registerGameDataFeatures(vscode, context);
  registerTemplateValueFeatures(vscode, context);
}
function deactivate() {
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activate,
  deactivate
});
