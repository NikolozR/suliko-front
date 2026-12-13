/**
 * A translation cut into sentences for "Sentence by sentence": each heading, list item and table
 * cell on its own, paragraphs split at the end of each sentence. The cut is made here, from what
 * the editor shows, so a sentence found again in the document is word for word what the panel lists.
 */

/** Never longer than the API reads. */
export const MAX_SENTENCE = 1000;
export const MAX_SENTENCES = 800;

/**
 * A sentence ends at . ! ? … or the Armenian full stop, before a space. Not after a lone letter or
 * a short abbreviation ("N. Beridze", "No. 5", "ა.შ."), nor after a number ("1. Introduction").
 */
export function splitText(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const out: string[] = [];
  let start = 0;
  const end = /[.!?…։]+["»”’)]*\s+/g;
  let match: RegExpExecArray | null;
  while ((match = end.exec(clean))) {
    const before = clean.slice(start, match.index);
    const lastWord = before.split(" ").pop() ?? "";
    const byFullStop = match[0].startsWith(".") && !match[0].startsWith("..");
    const abbreviation =
      byFullStop &&
      (/^\p{L}$/u.test(lastWord) || /^\p{Lu}\p{L}$/u.test(lastWord) || /\.\S/.test(lastWord) || /^\d+$/.test(before.trim()));
    if (abbreviation) continue;
    const cut = match.index + match[0].trimEnd().length;
    out.push(clean.slice(start, cut).trim());
    start = match.index + match[0].length;
  }
  const rest = clean.slice(start).trim();
  if (rest) out.push(rest);
  // A piece with no letter in it (a page number, a date, a dash) is nothing to check.
  return out.filter((s) => /\p{L}/u.test(s)).map((s) => (s.length > MAX_SENTENCE ? s.slice(0, MAX_SENTENCE) : s));
}

const BLOCKS = "p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote, pre, dt, dd, caption, figcaption";

/** The translation's sentences in reading order (browser only: it reads the HTML with the DOM). */
export function sentencesOf(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks = [...doc.body.querySelectorAll<HTMLElement>(BLOCKS)]
    // The innermost only: a list item holding a paragraph is read once.
    .filter((block) => !block.querySelector(BLOCKS));
  const texts = blocks.length ? blocks.map((b) => b.textContent ?? "") : [doc.body.textContent ?? ""];
  return texts.flatMap(splitText).slice(0, MAX_SENTENCES);
}

/** Text as it is written inside HTML, to find a sentence in the simple editor's HTML. */
export const asHtmlText = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/ /g, "&nbsp;");
