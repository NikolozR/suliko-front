/**
 * A person's name the translation could not read is not guessed: a red "[სახელი]" stands in its
 * place for the translator to fill in. The document translation arrives with the label already in
 * the HTML; a same-design piece carries the API's token, shown here as the label.
 */
export const NAME_LABEL = "[სახელი]";

/** What the model writes and the same-design engine paints red. */
export const NAME_TOKEN = "[[NAME]]";

const LOOSE_TOKEN = /\[\[\s*NAME\s*\]\]/gi;

/** How many marks are left in a translation, as HTML, Markdown or a same-design piece. */
export function countNameMarks(content: string | null | undefined): number {
  if (!content) return 0;
  return content.split(NAME_LABEL).length - 1 + (content.match(LOOSE_TOKEN)?.length ?? 0);
}

/** A same-design piece as the person reads it. */
export const tokenToLabel = (text: string) => text.replace(LOOSE_TOKEN, NAME_LABEL);

/** And back, for the engine: a label left untouched is painted red again. */
export const labelToToken = (text: string) => text.split(NAME_LABEL).join(NAME_TOKEN);
