import { createHash } from "node:crypto";
import { createLineStarts, positionForOffset } from "./gameData/declarationIndex";
import type { TextPosition, TextRange } from "./buildResultSelection";

interface Span {
  sourceStart: number;
  sourceEnd: number;
  outputStart: number;
  outputEnd: number;
  literal?: true;
}

function isSpan(value: unknown, sourceLength: number, outputLength: number): value is Span {
  if (!value || typeof value !== "object") return false;
  const span = value as Span;
  return [span.sourceStart, span.sourceEnd, span.outputStart, span.outputEnd].every(Number.isSafeInteger) &&
    0 <= span.sourceStart && span.sourceStart < span.sourceEnd && span.sourceEnd <= sourceLength &&
    0 <= span.outputStart && span.outputStart < span.outputEnd && span.outputEnd <= outputLength &&
    (span.literal === undefined || span.literal === true &&
      span.sourceEnd - span.sourceStart === span.outputEnd - span.outputStart);
}

function hash(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export function findMappedBuildSelection(
  sourceText: string,
  resultText: string,
  selection: TextRange,
  focus: TextPosition,
  rawMap: string
): TextRange | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawMap);
  } catch {
    return undefined;
  }
  if (!parsed || typeof parsed !== "object") return undefined;
  const map = parsed as { version?: unknown; sourceHash?: unknown; outputHash?: unknown; spans?: unknown };
  const source = sourceText.replaceAll("\r\n", "\n");
  const result = resultText.replaceAll("\r\n", "\n");
  if (map.version !== 1 || !Array.isArray(map.spans) ||
      map.sourceHash !== hash(source) || map.outputHash !== hash(result)) return undefined;
  const sourceLength = Buffer.byteLength(source);
  const output = Buffer.from(result);
  const spans = map.spans.filter((span): span is Span => isSpan(span, sourceLength, output.length));
  const lines = createLineStarts(source);
  const byteOffset = (position: TextPosition) =>
    Buffer.byteLength(source.slice(0, lines[position.line]! + position.character));
  const empty = selection.start.line === selection.end.line && selection.start.character === selection.end.character;
  const start = byteOffset(empty ? focus : selection.start);
  const end = empty ? start : byteOffset(selection.end);
  const first = spans.findIndex((span) =>
    start < span.sourceEnd && (empty ? start >= span.sourceStart : end > span.sourceStart));
  if (first < 0) return undefined;

  const startOf = (span: Span) => span.literal
    ? span.outputStart + Math.max(0, start - span.sourceStart) : span.outputStart;
  const endOf = (span: Span) => span.literal
    ? span.outputStart + Math.min(end, span.sourceEnd) - span.sourceStart : span.outputEnd;
  const initial = spans[first]!;
  let last = initial;
  // A source selection can span multiple emissions in its first rendered occurrence.
  for (const next of spans.slice(first + 1)) {
    if (end <= last.sourceEnd || end <= next.sourceStart ||
        next.sourceStart < last.sourceEnd || next.outputStart !== last.outputEnd) break;
    last = next;
  }
  const resultLines = createLineStarts(result);
  const position = (byte: number) => positionForOffset(resultLines, output.subarray(0, byte).toString().length);
  return { start: position(startOf(initial)), end: position(endOf(last)) };
}
