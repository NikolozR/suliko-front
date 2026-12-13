import test from "node:test";
import assert from "node:assert/strict";
import { A4, MAX_PHOTO_EDGE, bundleName, drawnSize, isPhotoName, moved, pageFor, placeOnPage, turned } from "./photoPages.ts";

test("tall photos get a portrait page and wide ones a landscape page", () => {
  assert.deepEqual(pageFor(3000, 4000), { width: A4.width, height: A4.height });
  assert.deepEqual(pageFor(4000, 3000), { width: A4.height, height: A4.width });
});

test("a photo fills its page as far as it can, centred", () => {
  const page = pageFor(1000, 2000);
  const placed = placeOnPage({ width: 1000, height: 2000 }, page);
  assert.ok(Math.abs(placed.height - page.height) < 0.01);
  assert.ok(placed.width <= page.width);
  assert.ok(Math.abs(placed.x - (page.width - placed.width) / 2) < 0.01);
  assert.equal(placed.y, 0);
});

test("big photos are made smaller, small ones are never enlarged", () => {
  assert.deepEqual(drawnSize(4000, 3000), { width: MAX_PHOTO_EDGE, height: 1650 });
  assert.deepEqual(drawnSize(800, 600), { width: 800, height: 600 });
});

test("a quarter turn swaps the sides", () => {
  assert.deepEqual(turned(400, 300, 90), { width: 300, height: 400 });
  assert.deepEqual(turned(400, 300, 180), { width: 400, height: 300 });
});

test("photos are told by their extension, and the bundle is named after the first", () => {
  assert.ok(isPhotoName("IMG_001.JPG") && isPhotoName("scan.png"));
  assert.ok(!isPhotoName("contract.pdf"));
  assert.equal(bundleName("passport.jpg", 4), "passport (4 photos).pdf");
  assert.equal(bundleName(".jpg", 2), "photos (2 photos).pdf");
});

test("moving a photo keeps the others in order", () => {
  assert.deepEqual(moved(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moved(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
  assert.deepEqual(moved(["a", "b"], 0, 5), ["a", "b"]);
});
