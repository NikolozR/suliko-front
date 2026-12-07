import test from "node:test";
import assert from "node:assert/strict";
import { findAll, findText, squeeze } from "./findText.ts";

/** A run as pdf.js gives it: upright, starting at (x, y), 10 points high. */
const run = (str, x, y, width) => ({ str, transform: [10, 0, 0, 10, x, y], width, height: 10 });

test("text is matched without its spaces, case or composed forms", () => {
  assert.equal(squeeze("  Check-up  პაკეტები \n"), "check-upპაკეტები");
  assert.ok(findText([run("CHECK-UP", 0, 700, 80), run(" ", 80, 700, 5), run("პაკეტები", 85, 700, 80)], "check-up პაკეტები"));
});

test("a run covered in part gives a box over that part only", () => {
  const [box] = findText([run("Annual fire safety report", 100, 700, 250)], "fire safety");
  // "fire safety" is letters 7 to 17 of 25: 10 points a letter.
  assert.equal(Math.round(box.x), 170);
  assert.equal(Math.round(box.width), 110);
});

test("text wrapped over lines gives one box per line", () => {
  const boxes = findText(
    [run("შეასწორეთ ტექსტი და", 50, 600, 190), run("შექმენით PDF", 50, 586, 120), run("Other", 50, 560, 50)],
    "ტექსტი და შექმენით PDF",
  );
  assert.equal(boxes.length, 2);
  assert.ok(boxes[0].y > boxes[1].y);
});

test("pieces split into several runs on one line give one box", () => {
  const boxes = findText([run("Impor", 0, 500, 50), run("tant:", 50, 500, 50), run(" keep", 100, 500, 50)], "Important: keep");
  assert.equal(boxes.length, 1);
  assert.equal(Math.round(boxes[0].width), 150);
});

test("the occurrence picks among repeats, and missing text is null", () => {
  const runs = [run("Total", 0, 700, 50), run("Total", 0, 300, 50)];
  assert.ok(findText(runs, "Total", 0)[0].y > findText(runs, "Total", 1)[0].y);
  assert.equal(findText(runs, "Total", 2), null);
  assert.equal(findText(runs, "Nowhere"), null);
  assert.equal(findText(runs, "   "), null);
});

test("letters outside the basic plane are counted once", () => {
  const [box] = findText([run("a𝐁c", 0, 0, 30)], "c");
  assert.equal(Math.round(box.x), 20);
});

test("every copy of the text is found, in page order", () => {
  const runs = [run("Total", 0, 700, 50), run("Other", 0, 500, 50), run("Total", 0, 300, 50)];
  assert.deepEqual(findAll(runs, "Total").map((boxes) => boxes[0].y), [700 - 2.2, 300 - 2.2]);
  assert.deepEqual(findAll(runs, "Missing"), []);
});
