import { test } from "node:test";
import assert from "node:assert/strict";
import { wordDiff } from "./wordDiff.ts";

const show = (parts) => parts.map((p) => `${{ same: "=", removed: "-", added: "+" }[p.type]}${p.text}`);

test("marks only the words that changed", () => {
  assert.deepEqual(show(wordDiff("shall lose their force", "shall become null and void")), [
    "=shall",
    "-lose their force",
    "+become null and void",
  ]);
});

test("a removed word leaves the rest untouched", () => {
  assert.deepEqual(show(wordDiff("a one-time fee", "one-time fee")), ["-a", "=one-time fee"]);
});

test("identical and empty texts", () => {
  assert.deepEqual(show(wordDiff("same text", "same text")), ["=same text"]);
  assert.deepEqual(show(wordDiff("gone", "")), ["-gone"]);
  assert.deepEqual(wordDiff("", ""), []);
});
