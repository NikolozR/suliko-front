import test from "node:test";
import assert from "node:assert/strict";
import { asHtmlText, splitText } from "./sentences.ts";

test("a paragraph is cut at the end of each sentence", () => {
  assert.deepEqual(splitText("The certificate was issued in 1990. It is valid! Is it signed? Yes."), [
    "The certificate was issued in 1990.",
    "It is valid!",
    "Is it signed?",
    "Yes.",
  ]);
});

test("Georgian and Armenian sentences are cut too", () => {
  assert.deepEqual(splitText("მოწმობა გაიცა 1990 წელს. ის ძალაშია."), ["მოწმობა გაიცა 1990 წელს.", "ის ძალაშია."]);
  assert.deepEqual(splitText("Վկայականը տրվել է։ Այն վավեր է։"), ["Վկայականը տրվել է։", "Այն վավեր է։"]);
});

test("initials, short abbreviations and numbered items do not end a sentence", () => {
  assert.deepEqual(splitText("Signed by N. Beridze on 5 May. Issued under No. 5 of the law."), [
    "Signed by N. Beridze on 5 May.",
    "Issued under No. 5 of the law.",
  ]);
  assert.deepEqual(splitText("1. Introduction to the report"), ["1. Introduction to the report"]);
  assert.deepEqual(splitText("Paid in U.S.A. dollars only."), ["Paid in U.S.A. dollars only."]);
});

test("pieces without letters are left out and spaces are tidied", () => {
  assert.deepEqual(splitText("  12.05.2024  "), []);
  assert.deepEqual(splitText("A  heading\n with   spaces"), ["A heading with spaces"]);
  assert.deepEqual(splitText(""), []);
});

test("text is escaped as the HTML writes it", () => {
  assert.equal(asHtmlText("Smith & Sons <LLC>"), "Smith &amp; Sons &lt;LLC&gt;");
});
