import { test } from "node:test";
import assert from "node:assert/strict";
import { blankEdges, boxesFromCorners, iou, snapToImage } from "../src/lib/food-crop.ts";
import { foodPhotoSpot, normalizeDraft } from "../src/lib/card-draft.ts";

test("foodPhotoSpot turns percents into fractions and a 0-based file", () => {
  const s = foodPhotoSpot({ found: true, file: 2, page: 1, left: 10, top: 20, width: 50, height: 40 }, 2);
  assert.deepEqual(s, { file: 1, page: 1, left: 0.1, top: 0.2, width: 0.5, height: 0.4 });
});

test("foodPhotoSpot accepts fractions, clamps to the page and rejects nonsense", () => {
  assert.deepEqual(foodPhotoSpot({ found: true, file: 1, page: 0, left: 0.5, top: 0.5, width: 0.9, height: 0.9 }), {
    file: 0, page: 1, left: 0.5, top: 0.5, width: 0.5, height: 0.5,
  });
  assert.equal(foodPhotoSpot({ found: false, file: 1, page: 1, left: 0, top: 0, width: 50, height: 50 }), null);
  assert.equal(foodPhotoSpot({ found: true, file: 3, page: 1, left: 0, top: 0, width: 50, height: 50 }, 2), null);
  assert.equal(foodPhotoSpot({ found: true, file: 1, page: 1, left: 0, top: 0, width: 5, height: 50 }), null);
  assert.equal(foodPhotoSpot(undefined), null);
});

test("normalizeDraft keeps the food photo and survives an older reply without one", () => {
  assert.equal(normalizeDraft({}).food_photo.found, false);
  const d = normalizeDraft({ food_photo: { found: true, file: 1, page: 2, left: 5, top: 5, width: 50, height: 30 } });
  assert.equal(foodPhotoSpot(d.food_photo, 1)?.page, 2);
});

test("snapToImage prefers the embedded image near the guess", () => {
  const photo = { left: 0.1, top: 0.1, width: 0.8, height: 0.35 };
  const logo = { left: 0.02, top: 0.02, width: 0.08, height: 0.04 };
  const scan = { left: 0, top: 0, width: 1, height: 1 };
  const guess = { left: 0.12, top: 0.08, width: 0.75, height: 0.4 };
  assert.equal(snapToImage(guess, [scan, logo, photo]), photo);
  assert.equal(snapToImage(guess, [scan, logo]), guess);
  assert.equal(snapToImage({ left: 0.1, top: 0.6, width: 0.3, height: 0.3 }, [photo]).top, 0.6);
  assert.ok(iou(photo, photo) === 1);
});

test("boxesFromCorners makes upright boxes from pdf.js corners", () => {
  // Corners as pdf.js records them: bottom-left, top-left, bottom-right.
  const [b] = boxesFromCorners([0.1, 0.5, 0.1, 0.2, 0.7, 0.5]);
  assert.ok(Math.abs(b.left - 0.1) < 1e-9 && Math.abs(b.top - 0.2) < 1e-9);
  assert.ok(Math.abs(b.width - 0.6) < 1e-9 && Math.abs(b.height - 0.3) < 1e-9);
});

test("blankEdges trims paper but never more than a quarter", () => {
  const paper = { mean: 245, spread: 3 };
  const food = { mean: 120, spread: 50 };
  assert.deepEqual(blankEdges([paper, paper, food, food, food, food, food, food, paper]), [2, 1]);
  assert.deepEqual(blankEdges(Array(8).fill(paper)), [2, 2]);
});
