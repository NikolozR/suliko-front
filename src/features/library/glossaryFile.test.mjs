import test from "node:test";
import assert from "node:assert/strict";
import { parseGlossary, parseRows, toCsv } from "./glossaryFile.ts";

test("comma, semicolon and tab files are read, with or without a BOM and header", () => {
  assert.deepEqual(parseGlossary("﻿Original,Translation\nNotary,ნოტარიუსი\nSeal,ბეჭედი\n").pairs, [
    { original: "Notary", translation: "ნოტარიუსი" },
    { original: "Seal", translation: "ბეჭედი" },
  ]);
  assert.equal(parseGlossary("Notary;ნოტარიუსი\nSeal;ბეჭედი").pairs.length, 2);
  assert.equal(parseGlossary("Notary\tნოტარიუსი\r\nSeal\tბეჭედი\r\n").pairs.length, 2);
});

test("quoted cells hold commas, quotes and line breaks", () => {
  assert.deepEqual(parseRows('"Hello, world","Say ""hi""\nthere"\nb,c'), [["Hello, world", 'Say "hi"\nthere'], ["b", "c"]]);
});

test("empty and half-empty lines are counted as skipped, and extra columns are ignored", () => {
  const { pairs, skipped } = parseGlossary("a,b,notes\n,only translation\nonly original,\n\nc,d");
  assert.deepEqual(pairs, [{ original: "a", translation: "b" }, { original: "c", translation: "d" }]);
  assert.equal(skipped, 2);
});

test("writing and reading come back the same", () => {
  const pairs = [{ original: 'Say "hi", please', translation: "x; y" }, { original: "Notary", translation: "ნოტარიუსი" }];
  assert.deepEqual(parseGlossary(toCsv(pairs)).pairs, pairs);
  assert.ok(toCsv(pairs).startsWith("﻿Original,Translation"));
});
