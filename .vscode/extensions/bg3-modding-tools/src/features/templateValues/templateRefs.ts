import { WILDCARD } from "./model";

export interface ValueReference {
  path: string[];
  start: number;
  end: number;
  /** A variable token standing for a value; navigable, but not a usage of its key. */
  variable?: boolean;
}

export interface TemplateAnalysis {
  references: ValueReference[];
  /** Variables visible at the end of the analyzed text. */
  variables: Map<string, string[] | undefined>;
}

type TokenKind =
  | "string"
  | "variable"
  | "field"
  | "dot"
  | "identifier"
  | "lparen"
  | "rparen"
  | "pipe"
  | "comma"
  | "declare"
  | "assign"
  | "other";

interface Token {
  kind: TokenKind;
  text: string;
  start: number;
  end: number;
  value?: string;
}

interface Scope {
  variables: Map<string, string[] | undefined>;
  barrier: boolean;
}

interface Action {
  open: number;
  start: number;
  end: number;
  close: number;
}

type ValuePath = string[] | undefined;

const SCOPED_KEYWORDS = new Set(["if", "with", "range"]);

function skipQuoted(text: string, index: number, quote: string): number {
  for (let cursor = index + 1; cursor < text.length; cursor += 1) {
    if (quote !== "`" && text[cursor] === "\\") {
      cursor += 1;
    } else if (text[cursor] === quote) {
      return cursor + 1;
    }
  }
  return text.length;
}

/** Finds each `{{ ... }}` action, excluding trim markers, as absolute offsets. */
export function templateActions(text: string): Action[] {
  const actions: Action[] = [];
  let offset = 0;

  while ((offset = text.indexOf("{{", offset)) !== -1) {
    let start = offset + 2;
    if (text[start] === "-" && /\s/.test(text[start + 1] ?? "")) {
      start += 1;
    }

    let cursor = start;
    let end = -1;
    while (cursor < text.length) {
      const character = text[cursor]!;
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

function lexAction(text: string, start: number, end: number): Token[] {
  const tokens: Token[] = [];
  let cursor = start;
  const push = (kind: TokenKind, tokenEnd: number, value?: string): void => {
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
    const character = text[cursor]!;
    const rest = text.slice(cursor, end);
    if (/\s/.test(character)) {
      cursor += 1;
    } else if (character === '"' || character === "`") {
      const tokenEnd = Math.min(skipQuoted(text, cursor, character), end);
      const inner = text.slice(cursor + 1, tokenEnd - 1);
      let value = inner;
      if (character === '"') {
        try {
          value = JSON.parse(text.slice(cursor, tokenEnd)) as string;
        } catch {
          value = inner;
        }
      }
      push("string", tokenEnd, value);
    } else if (character === "'") {
      push("other", Math.min(skipQuoted(text, cursor, "'"), end));
    } else if (character === "$") {
      push("variable", cursor + rest.match(/^\$[A-Za-z0-9_]*/)![0].length);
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
      push("identifier", cursor + rest.match(/^[A-Za-z_][A-Za-z0-9_]*/)![0].length);
    } else if (/[-+0-9]/.test(character) && /^[-+]?\d/.test(rest)) {
      push("other", cursor + rest.match(/^[-+]?\d[\w.]*/)![0].length);
    } else {
      push("other", cursor + 1);
    }
  }

  return tokens;
}

export function literalHandleKey(text: string, action: Action) {
  const [fn, key, extra] = lexAction(text, action.start, action.end);
  if (fn?.text !== "handle" || key?.kind !== "string" || fn.end === key.start || extra) {
    return undefined;
  }
  return {
    name: key.value!,
    nameStartOffset: key.start + 1,
    nameEndOffset: key.end - 1
  };
}

export interface NamedTemplateReference {
  name: string;
  start: number;
  end: number;
  declaration: boolean;
}

export function namedTemplateReferences(source: string): NamedTemplateReference[] {
  // ProcessTemplates strips lines that start with // before parsing.
  const text = source.replace(/^\/\/[^\r\n]*/gm, (line) => " ".repeat(line.length));
  const references: NamedTemplateReference[] = [];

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
      const include = token.text === "include" && (
        !previous || previous.kind === "lparen" || previous.kind === "pipe" ||
        previous.kind === "declare" || previous.kind === "assign" ||
        (previous.kind === "identifier" && SCOPED_KEYWORDS.has(previous.text))
      );
      if (declaration || include || (index === 0 && token.text === "template")) {
        references.push({
          name: name.value!,
          start: name.start + 1,
          end: name.end - 1,
          declaration
        });
      }
    }
  }
  return references;
}

interface Operand {
  path: ValuePath;
  identifier?: string;
  stringToken?: Token;
}

class ActionParser {
  private index = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly lookup: (name: string) => ValuePath,
    private readonly references: ValueReference[]
  ) {}

  get position(): number {
    return this.index;
  }

  set position(value: number) {
    this.index = value;
  }

  peek(offset = 0): Token | undefined {
    return this.tokens[this.index + offset];
  }

  parsePipeline(): ValuePath {
    const commands: ValuePath[] = [];
    while (this.index < this.tokens.length) {
      commands.push(this.parseCommand());
      if (this.peek()?.kind !== "pipe") {
        break;
      }
      this.index += 1;
    }
    return commands.length === 1 ? commands[0] : undefined;
  }

  private parseCommand(): ValuePath {
    const operands: Operand[] = [];
    while (this.index < this.tokens.length) {
      const kind = this.peek()!.kind;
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
        if (!path || token?.value === undefined) {
          return undefined;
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
    return operands.length === 1 ? first!.path : undefined;
  }

  private parseOperand(): Operand {
    const token = this.peek()!;
    this.index += 1;
    let path: ValuePath;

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
        return { path: undefined, identifier: token.text };
      case "string":
        return { path: undefined, stringToken: token };
      default:
        return { path: undefined };
    }

    let previousEnd = this.index > 0 ? this.tokens[this.index - 1]!.end : -1;
    if (token.kind === "field") {
      previousEnd = token.start;
    }
    while (
      this.peek()?.kind === "field" &&
      this.peek()!.start === previousEnd
    ) {
      const field = this.peek()!;
      this.index += 1;
      previousEnd = field.end;
      if (path) {
        path = [...path, field.value!];
        this.references.push({
          path,
          start: field.start + 1,
          end: field.end
        });
      }
    }
    return { path };
  }
}

export function analyzeTemplate(text: string): TemplateAnalysis {
  const references: ValueReference[] = [];
  const scopes: Scope[] = [{ variables: new Map(), barrier: false }];

  const lookup = (name: string): ValuePath => {
    for (let index = scopes.length - 1; index >= 0; index -= 1) {
      const scope = scopes[index]!;
      if (scope.variables.has(name)) {
        return scope.variables.get(name);
      }
      if (scope.barrier) {
        break;
      }
    }
    return undefined;
  };

  const assign = (name: string, path: ValuePath): void => {
    for (let index = scopes.length - 1; index >= 0; index -= 1) {
      const scope = scopes[index]!;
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
      scopes.push({ variables: new Map(), barrier: true });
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
        scopes.push({ variables: new Map(), barrier: true });
      }
      continue;
    }
    if (SCOPED_KEYWORDS.has(keyword)) {
      scopes.push({ variables: new Map(), barrier: false });
      parser.position = 1;
    } else if (keyword === "else") {
      const next = tokens[1];
      parser.position =
        next?.kind === "identifier" && SCOPED_KEYWORDS.has(next.text) ? 2 : 1;
      isRange = next?.text === "range";
    }

    const declared: Token[] = [];
    const start = parser.position;
    let operator: Token | undefined;
    if (parser.peek()?.kind === "variable") {
      declared.push(parser.peek()!);
      let offset = 1;
      if (
        parser.peek(1)?.kind === "comma" &&
        parser.peek(2)?.kind === "variable"
      ) {
        declared.push(parser.peek(2)!);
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
    const bindings: Array<[string, ValuePath]> = isRange
      ? declared.length === 2
        ? [
            [declared[0]!.text, undefined],
            [declared[1]!.text, element]
          ]
        : [[declared[0]!.text, element]]
      : [[declared[0]!.text, element]];

    for (const [name, path] of bindings) {
      if (operator.kind === "declare") {
        scopes[scopes.length - 1]!.variables.set(name, path);
      } else {
        assign(name, path);
      }
    }
  }

  const variables = new Map<string, string[] | undefined>();
  for (let index = scopes.length - 1; index >= 0; index -= 1) {
    const scope = scopes[index]!;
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

export function referenceAtOffset(
  references: readonly ValueReference[],
  offset: number
): ValueReference | undefined {
  return references.find(
    (reference) => reference.start <= offset && offset <= reference.end
  );
}
