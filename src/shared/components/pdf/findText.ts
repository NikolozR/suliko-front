/**
 * Where a piece of text sits on a PDF page, from what pdf.js reads off the page (getTextContent).
 *
 * pdf.js hands the text back in runs ("items"), each with where it starts and how wide it is. A
 * sentence may be split over several runs and lines, and the spaces between words may or may not be
 * runs of their own, so the text is matched with every space left out, and each letter of the match
 * is traced back to its run.
 */

/** The parts of a pdf.js text item this needs. */
export interface TextRun {
  str: string;
  /** [a, b, c, d, x, y]: x and y are where the run's baseline starts, in PDF points from the bottom left. */
  transform: number[];
  width: number;
  height: number;
}

/** A box in PDF points: x and y are its bottom left corner, as a PDF measures. */
export interface PdfBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const SPACE = /\s/u;

function normalise(text: string): string {
  return text.normalize("NFC").toLocaleLowerCase();
}

/** The letters of `text` with no space at all, as they are matched. */
export function squeeze(text: string): string {
  return Array.from(normalise(text)).filter((c) => !SPACE.test(c)).join("");
}

/**
 * The boxes, one per line, that `text` covers on the page, or null when it is not there. When the
 * same text is on the page more than once, `occurrence` picks which (0 is the first).
 */
export function findText(runs: TextRun[], text: string, occurrence = 0): PdfBox[] | null {
  const wanted = squeeze(text);
  if (!wanted) return null;

  // Every letter on the page with the run it came from and its place in that run.
  const letters: { run: number; at: number }[] = [];
  let page = "";
  runs.forEach((run, index) => {
    // Upright text only: rotated runs would need boxes at an angle.
    if (Math.abs(run.transform[1]) > 0.01 || Math.abs(run.transform[2]) > 0.01) return;
    Array.from(normalise(run.str)).forEach((c, at) => {
      if (SPACE.test(c)) return;
      letters.push({ run: index, at });
      page += c;
    });
  });

  // Strings are searched by UTF-16 unit; letters are counted by code point. Map one to the other.
  const units: number[] = [];
  Array.from(page).forEach((c, index) => {
    for (let k = 0; k < c.length; k += 1) units.push(index);
  });

  let found = -1;
  let from = 0;
  for (let n = 0; n <= occurrence; n += 1) {
    found = page.indexOf(wanted, from);
    if (found < 0) break;
    from = found + 1;
  }
  if (found < 0) return null;

  const first = units[found];
  const last = units[found + wanted.length - 1];

  // Per run, the first and last letter of the match in it.
  const spans = new Map<number, { start: number; end: number }>();
  for (let i = first; i <= last; i += 1) {
    const { run, at } = letters[i];
    const span = spans.get(run);
    if (span) span.end = at;
    else spans.set(run, { start: at, end: at });
  }

  const boxes: PdfBox[] = [];
  for (const [index, span] of spans) {
    const run = runs[index];
    const length = Array.from(run.str).length || 1;
    const [a, , , d, x, y] = run.transform;
    const size = run.height || Math.abs(d) || Math.abs(a) || 10;
    const left = x + (run.width * span.start) / length;
    const right = x + (run.width * (span.end + 1)) / length;
    // A little below the baseline for the letters that hang under it.
    boxes.push({ x: left, y: y - size * 0.22, width: Math.max(right - left, 1), height: size * 1.18 });
  }
  return mergeLines(boxes);
}

/** Every place `text` is on the page, in the order the page has them (at most `limit`). */
export function findAll(runs: TextRun[], text: string, limit = 50): PdfBox[][] {
  const all: PdfBox[][] = [];
  for (let n = 0; n < limit; n += 1) {
    const boxes = findText(runs, text, n);
    if (!boxes) break;
    all.push(boxes);
  }
  return all;
}

/** Boxes on the same line become one. */
function mergeLines(boxes: PdfBox[]): PdfBox[] {
  const lines: PdfBox[] = [];
  for (const box of boxes.sort((p, q) => q.y - p.y || p.x - q.x)) {
    const line = lines.find((l) => Math.abs(l.y - box.y) < Math.min(l.height, box.height) * 0.5);
    if (!line) {
      lines.push({ ...box });
      continue;
    }
    const right = Math.max(line.x + line.width, box.x + box.width);
    const top = Math.max(line.y + line.height, box.y + box.height);
    line.x = Math.min(line.x, box.x);
    line.y = Math.min(line.y, box.y);
    line.width = right - line.x;
    line.height = top - line.y;
  }
  return lines;
}
