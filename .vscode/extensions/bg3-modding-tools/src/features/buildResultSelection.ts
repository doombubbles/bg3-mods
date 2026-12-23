import { createLineStarts, positionForOffset } from "./gameData/declarationIndex";

export type TextPosition = ReturnType<typeof positionForOffset>;

export interface TextRange {
  start: TextPosition;
  end: TextPosition;
}

function matchingOffset(source: string, result: string, start: number, end: number): number {
  const text = source.slice(start, end);
  const first = result.indexOf(text);
  const second = first < 0 ? -1 : result.indexOf(text, first + 1);
  if (second < 0) {
    return first;
  }

  // Distinguish repeated text using the unchanged characters immediately around it.
  let best = -1;
  let bestScore = 0;
  for (let offset = first; offset >= 0; offset = result.indexOf(text, offset + 1)) {
    let score = 0;
    for (let distance = 1; distance <= 160 && distance <= start && distance <= offset; distance++) {
      const character = source[start - distance]!;
      if (character !== result[offset - distance]) break;
      if (/\S/.test(character)) score++;
    }
    const resultEnd = offset + text.length;
    for (let distance = 0; distance < 160 && end + distance < source.length; distance++) {
      const character = source[end + distance]!;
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

export function findBuildSelection(
  sourceText: string,
  resultText: string,
  selection: TextRange,
  focus: TextPosition
): TextRange | undefined {
  const source = sourceText.replaceAll("\r\n", "\n");
  const result = resultText.replaceAll("\r\n", "\n");
  const sourceLines = createLineStarts(source);
  const resultLines = createLineStarts(result);
  const start = sourceLines[selection.start.line]! + selection.start.character;
  const end = sourceLines[selection.end.line]! + selection.end.character;
  if (start < end && /\S/.test(source.slice(start, end))) {
    const offset = matchingOffset(source, result, start, end);
    if (offset >= 0) {
      return {
        start: positionForOffset(resultLines, offset),
        end: positionForOffset(resultLines, offset + end - start)
      };
    }
  }

  // A nearby unchanged line is still useful if the selection was transformed.
  for (const delta of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) {
    const line = focus.line + delta;
    const lineStart = sourceLines[line];
    if (lineStart === undefined) continue;
    const lineEnd = sourceLines[line + 1] === undefined ? source.length : sourceLines[line + 1]! - 1;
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
  return undefined;
}
