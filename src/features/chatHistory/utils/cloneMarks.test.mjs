import test from "node:test";
import assert from "node:assert/strict";
import { joinMarks, plainText, splitMarks } from "./cloneMarks.ts";

test("a piece without marks is one part and comes back the same", () => {
  assert.deepEqual(splitMarks("Annual report"), [{ style: null, text: "Annual report" }]);
  assert.equal(joinMarks(splitMarks("Annual report")), "Annual report");
  assert.deepEqual(splitMarks(""), [{ style: null, text: "" }]);
});

test("marked styles are separate parts and the piece comes back the same", () => {
  const piece = "<s1>Important:</s1><s2> keep exits clear</s2>";
  assert.deepEqual(splitMarks(piece), [
    { style: 1, text: "Important:" },
    { style: 2, text: " keep exits clear" },
  ]);
  assert.equal(joinMarks(splitMarks(piece)), piece);
});

test("words outside the marks are kept, and a stray mark is dropped", () => {
  assert.deepEqual(splitMarks("See <s2>page 4</s2> now"), [
    { style: null, text: "See " },
    { style: 2, text: "page 4" },
    { style: null, text: " now" },
  ]);
  assert.deepEqual(splitMarks("<s1>open</s3> end"), [{ style: null, text: "open end" }]);
});

test("editing a part keeps the other parts' styles", () => {
  const parts = splitMarks("<s1>Important:</s1><s2> keep exits clear</s2>");
  parts[1] = { ...parts[1], text: " გასასვლელები" };
  assert.equal(joinMarks(parts), "<s1>Important:</s1><s2> გასასვლელები</s2>");
  assert.equal(plainText(joinMarks(parts)), "Important: გასასვლელები");
});
