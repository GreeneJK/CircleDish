import { test } from "node:test";
import assert from "node:assert/strict";
import { coverOrder, foodIsCover, pickCover } from "../src/lib/cover.ts";

const card = { kind: "original" as const, storage_path: "u/card.jpg" };
const pdf = { kind: "original" as const, storage_path: "u/card.pdf" };
const dish = { kind: "food" as const, storage_path: "u/dish.jpg" };
const dish2 = { kind: "food" as const, storage_path: "u/dish2.jpg" };

test("the cover is the first photo that isn't a PDF", () => {
  assert.equal(pickCover([pdf, dish]), dish);
  assert.equal(pickCover([card, dish]), card);
  assert.equal(pickCover([pdf]), null);
});

test("foodIsCover says what the checkbox starts as", () => {
  assert.equal(foodIsCover([dish, card]), true);
  assert.equal(foodIsCover([card, dish]), false);
  assert.equal(foodIsCover([pdf, dish]), true);
  assert.equal(foodIsCover([]), true);
});

test("coverOrder moves food photos or the original card to the front, keeping each group's order", () => {
  assert.deepEqual(coverOrder([card, pdf, dish, dish2], true), [dish, dish2, card, pdf]);
  assert.deepEqual(coverOrder([dish, dish2, card], false), [card, dish, dish2]);
});
