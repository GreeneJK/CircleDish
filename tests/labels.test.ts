import { test } from "node:test";
import assert from "node:assert/strict";
import { countLabels, normaliseLabel, visibleTags } from "../src/lib/labels.ts";

test("normalises labels like recipe tags", () => {
  assert.equal(normaliseLabel("  Weeknight "), "weeknight");
  assert.equal(normaliseLabel(""), null);
  assert.equal(normaliseLabel(null), null);
  assert.equal(normaliseLabel("x".repeat(61)), null);
});

test("removed labels are left out of a recipe's tags", () => {
  assert.deepEqual(visibleTags(["dessert", "easy", "christmas"], new Set(["easy"])), ["dessert", "christmas"]);
  assert.deepEqual(visibleTags(null, new Set()), []);
});

test("counts labels per recipe, sorted, without removed ones", () => {
  const out = countLabels([["pasta", "easy"], ["easy", "easy"], null, ["dessert"]], new Set(["dessert"]));
  assert.deepEqual(out, [
    { tag: "easy", count: 2 },
    { tag: "pasta", count: 1 },
  ]);
});
