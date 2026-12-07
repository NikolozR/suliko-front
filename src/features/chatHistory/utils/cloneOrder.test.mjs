import test from "node:test";
import assert from "node:assert/strict";
import { pieceAt, readingOrder } from "./cloneOrder.ts";

const piece = (id, page, order, box) => ({ id, page, text: id, translation: id, order, box });

test("pieces are listed page by page in reading order, not in the file's order", () => {
  const units = [
    piece("body", 1, 1, [0.1, 0.5, 0.5, 0.6]),
    piece("p2", 2, 0, [0.1, 0.1, 0.5, 0.2]),
    piece("title", 1, 0, [0.1, 0.1, 0.5, 0.2]),
  ];
  assert.deepEqual(readingOrder(units).map((u) => u.id), ["title", "body", "p2"]);
});

test("pieces without an order keep the order they came in", () => {
  const units = [piece("a", 1), piece("b", 1), piece("c", 1)];
  assert.deepEqual(readingOrder(units).map((u) => u.id), ["a", "b", "c"]);
});

test("a click finds the smallest piece it is in, or one just beside it, and nothing far off", () => {
  const units = [
    piece("box", 1, 0, [0.1, 0.1, 0.9, 0.9]),
    piece("word", 1, 1, [0.4, 0.4, 0.6, 0.45]),
    piece("other page", 2, 0, [0.4, 0.4, 0.6, 0.45]),
    piece("no place", 1, 2, null),
  ];
  assert.equal(pieceAt(units, 1, 0.5, 0.42)?.id, "word");
  assert.equal(pieceAt(units, 1, 0.2, 0.2)?.id, "box");
  assert.equal(pieceAt(units, 1, 0.91, 0.5)?.id, "box");
  assert.equal(pieceAt(units, 1, 0.99, 0.99), null);
  assert.equal(pieceAt(units, 3, 0.5, 0.42), null);
});
