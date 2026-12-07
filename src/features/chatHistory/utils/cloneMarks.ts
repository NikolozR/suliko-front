/**
 * A clone's piece of text keeps the styles inside it (a bold word, a coloured name) as marks:
 * `<s1>Important:</s1><s2> keep exits clear</s2>`. A person edits the words between the marks and
 * never the marks themselves, so the layout engine still knows which style each word has.
 */

export interface MarkedPart {
  /** The style the words have: the n of `<sn>`, or null for words outside any mark. */
  style: number | null;
  text: string;
}

const MARK = /<s(\d+)>([\s\S]*?)<\/s\1>/g;
const ANY_MARK = /<\/?s\d+>/g;

/** The parts of a piece, in order. A piece without marks is one part. */
export function splitMarks(value: string): MarkedPart[] {
  const parts: MarkedPart[] = [];
  let position = 0;
  for (const match of value.matchAll(MARK)) {
    const before = value.slice(position, match.index).replace(ANY_MARK, "");
    if (before) parts.push({ style: null, text: before });
    parts.push({ style: Number(match[1]), text: match[2].replace(ANY_MARK, "") });
    position = (match.index ?? 0) + match[0].length;
  }
  const rest = value.slice(position).replace(ANY_MARK, "");
  if (rest || parts.length === 0) parts.push({ style: null, text: rest });
  return parts;
}

/** The piece again, from its parts. `joinMarks(splitMarks(x))` is x for any x the engine writes. */
export function joinMarks(parts: MarkedPart[]): string {
  return parts.map((p) => (p.style === null ? p.text : `<s${p.style}>${p.text}</s${p.style}>`)).join("");
}

/** The words alone, as a person reads them. */
export function plainText(value: string): string {
  return value.replace(ANY_MARK, "");
}
