import {
  literalHandleKey,
  templateActions
} from "../../templateValues/templateRefs";
import type { ParsedDeclaration } from "../types";

const LOCALIZATION_ENTRY_START = /<content\b[^>]*?\scontentuid\s*=\s*(["'])/g;
const LOCALIZATION_ENTRY_END = /[^<>]*>([\s\S]*?)<\/content>/y;

export function decodeXmlEntities(text: string): string {
  return text
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

export function localizationText(content: string): string {
  return decodeXmlEntities(content)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?LSTag\b[^>]*>/gi, "")
    .replace(/<[^>]+>/g, "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n")
    .trim();
}

function localizationPreview(content: string): string {
  const preview = content.replace(/\s+/g, " ").trim();
  return preview.length > 100 ? `${preview.slice(0, 97)}...` : preview;
}

export function parseLocalizationEntries(
  text: string
): ParsedDeclaration[] {
  const entries: ParsedDeclaration[] = [];
  const actions = new Map(templateActions(text).map((action) => [action.open, action]));
  const startPattern = new RegExp(LOCALIZATION_ENTRY_START);
  const endPattern = new RegExp(LOCALIZATION_ENTRY_END);

  for (let match = startPattern.exec(text); match; match = startPattern.exec(text)) {
    const valueStart = startPattern.lastIndex;
    const quote = match[1]!;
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
    const hoverText = localizationText(content[1]!);
    const displayName = localizationPreview(hoverText);
    entries.push({
      ...(key ?? { name: value, nameStartOffset: valueStart, nameEndOffset: valueEnd }),
      ...(key && { templateHandle: true }),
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
