/**
 * A glossary as a text file: original and translation, one pair a line. Reads what Excel and
 * Google Sheets save as "CSV" or "TSV" (UTF-8, with or without a byte-order mark; comma,
 * semicolon or tab; quoted cells that hold commas or line breaks), and writes the same.
 */

export interface GlossaryPair {
  original: string;
  translation: string;
}

/** The delimiter the first line uses most. */
function delimiterOf(text: string): string {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = [",", ";", "\t"].map((d) => [d, first.split(d).length - 1] as const);
  const best = counts.sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : ",";
}

/** Rows of cells; a quoted cell may hold the delimiter, a doubled quote and line breaks. */
export function parseRows(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const delimiter = delimiterOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const HEADER = /^(original|source|from|text|term|sentence|ორიგინალი|oryginał|բնօրինակ)$/i;

/** The first two columns as pairs; a header row and empty or half-empty lines are left out. */
export function parseGlossary(input: string): { pairs: GlossaryPair[]; skipped: number } {
  const rows = parseRows(input).filter((r) => r.some((c) => c.trim()));
  if (rows.length && HEADER.test(rows[0][0]?.trim() ?? "")) rows.shift();
  const pairs: GlossaryPair[] = [];
  let skipped = 0;
  for (const row of rows) {
    const original = (row[0] ?? "").replace(/\s+/g, " ").trim();
    const translation = (row[1] ?? "").replace(/\s+/g, " ").trim();
    if (original && translation) pairs.push({ original, translation });
    else skipped++;
  }
  return { pairs, skipped };
}

const quote = (value: string) => (/[",\r\n;\t]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** The pairs as CSV that opens in Excel (a byte-order mark for Georgian and Armenian letters). */
export function toCsv(pairs: GlossaryPair[], header: [string, string] = ["Original", "Translation"]): string {
  return "﻿" + [header, ...pairs.map((p) => [p.original, p.translation] as [string, string])].map((r) => r.map(quote).join(",")).join("\r\n") + "\r\n";
}
