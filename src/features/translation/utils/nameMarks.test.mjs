import test from "node:test";
import assert from "node:assert/strict";
import { NAME_LABEL, NAME_TOKEN, countNameMarks, labelToToken, tokenToLabel } from "./nameMarks.ts";

test("marks are counted in the API's HTML, in Markdown and as the same-design token", () => {
  const html = `<p>To <span style="color:#C00000"><strong>${NAME_LABEL}</strong></span> and ${NAME_LABEL}.</p>`;
  assert.equal(countNameMarks(html), 2);
  assert.equal(countNameMarks("Issued to [[NAME]] and [[ name ]]"), 2);
  assert.equal(countNameMarks("No names missing"), 0);
  assert.equal(countNameMarks(""), 0);
  assert.equal(countNameMarks(null), 0);
});

test("a same-design piece reads the label and goes back with the token", () => {
  const piece = "<s1>Issued to</s1> [[NAME]], born 1990";
  const shown = tokenToLabel(piece);
  assert.equal(shown, `<s1>Issued to</s1> ${NAME_LABEL}, born 1990`);
  assert.equal(labelToToken(shown), piece.replace("[[NAME]]", NAME_TOKEN));
  // A name typed over the label leaves no token behind.
  assert.equal(labelToToken(shown.replace(NAME_LABEL, "Nino Beridze")), "<s1>Issued to</s1> Nino Beridze, born 1990");
});
