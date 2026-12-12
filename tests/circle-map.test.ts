import { test } from "node:test";
import assert from "node:assert/strict";
import { fitLabel, groupCircles, groupTag, layoutMap, monogram, sharedPeople, sharedRecipeIds } from "../src/lib/circle-map.ts";

const c = (id: string, members: string[], recipeIds: string[] = [], name = id) => ({ id, name, memberIds: ["me", ...members], recipeIds });

test("monograms and group tags", () => {
  assert.equal(monogram("Rossi Family Kitchen"), "RF");
  assert.equal(monogram("Grandma Dolores's Box"), "GD");
  assert.equal(monogram("The Book Club"), "BC");
  assert.equal(monogram("Bakers"), "BA");
  assert.equal(monogram("!!!"), "?");
  assert.equal(groupTag("Rossi Family Kitchen"), "Rossi");
  assert.equal(groupTag("Grandma's Box"), "Grandma");
  assert.equal(groupTag("Supercalifragilistic Club"), "Supercali…");
});

test("the viewer never counts as a shared person", () => {
  assert.deepEqual(sharedPeople(c("a", ["t"]), c("b", ["l"]), "me"), []);
  assert.deepEqual(sharedPeople(c("a", ["t", "l"]), c("b", ["l"]), "me"), ["l"]);
  assert.deepEqual(sharedRecipeIds(c("a", [], ["r1", "r2"]), c("b", [], ["r2"])), ["r2"]);
});

test("circles sharing people group together; the rest are on their own", () => {
  const g = groupCircles(
    [c("fam1", ["t", "l", "x"]), c("fam2", ["t", "y"]), c("fam3", ["y", "z"]), c("fr1", ["p", "q"]), c("fr2", ["q", "s"]), c("work", ["w"])],
    "me",
  );
  assert.equal(g.threshold, 1);
  assert.deepEqual(g.groups.map((x) => x.circleIds.sort()), [["fam1", "fam2", "fam3"], ["fr1", "fr2"]]);
  assert.deepEqual(g.alone, ["work"]);
  assert.equal(g.groups[0].people, 5);
});

test("one person in every circle doesn't swallow the whole map", () => {
  // Spouse "s" is in all five; real groups share two or more people.
  const g = groupCircles(
    [c("a", ["s", "t", "l"]), c("b", ["s", "t", "l"]), c("c", ["s", "p", "q"]), c("d", ["s", "p", "q"]), c("e", ["s", "w"])],
    "me",
  );
  assert.equal(g.threshold, 2);
  assert.equal(g.groups.length, 2);
  assert.deepEqual(g.alone, ["e"]);
});

test("counts recipes that sit in more than one circle of a group", () => {
  const g = groupCircles([c("a", ["t"], ["r1", "r2"]), c("b", ["t"], ["r2", "r3"]), c("x", [], ["r1"])], "me");
  assert.equal(g.groups[0].sharedRecipes, 1);
});

test("layout fits the width and places every circle once", () => {
  const circles = Array.from({ length: 10 }, (_, i) => c(`c${i}`, i < 5 ? ["fam"] : i < 8 ? ["fr"] : [`solo${i}`], [], `Circle ${i}`));
  const g = groupCircles(circles, "me");
  const l = layoutMap(g, circles, 340);
  assert.equal(l.rings.length, 10);
  assert.equal(new Set(l.rings.map((r) => r.id)).size, 10);
  for (const r of l.rings) {
    assert.ok(r.cx - r.r >= -0.5 && r.cx + r.r <= 340.5, `ring ${r.id} fits across`);
    assert.ok(r.cy - r.r >= 0 && r.cy + r.r <= l.height, `ring ${r.id} fits down`);
  }
  assert.equal(l.pills.length, 2);
  assert.ok(l.aloneCaption);
});

test("circle names fit whole: wrapped, shrunk, or flagged for outside", () => {
  assert.deepEqual(fitLabel("Jeremy & Kimberly", 92, 3), { lines: ["Jeremy &", "Kimberly"], size: 17 });
  assert.deepEqual(fitLabel("The Greene's", 92, 3), { lines: ["The", "Greene's"], size: 17 });
  const long = "The Extraordinarily Long-Named Grandparents Recipe Collection of Saint Paul";
  assert.equal(fitLabel(long, 92, 3), null);
  const out = fitLabel(long, 152, 8, [14, 13, 12], true)!;
  assert.equal(out.lines.join(" "), long);
  const word = "Supercalifragilisticexpialidocious";
  assert.equal(fitLabel(word, 152, 8, [14, 13, 12]), null);
  assert.equal(fitLabel(word, 152, 8, [14, 13, 12], true)!.lines.join(""), word);
  // An 80-character name (the longest allowed) always fits outside.
  assert.ok(fitLabel("W".repeat(80), 152, 8, [14, 13, 12], true));
});
