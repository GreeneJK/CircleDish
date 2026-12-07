import { test } from "node:test";
import assert from "node:assert/strict";
import { parseIngredientLine, parseIngredients, parseSteps, parseTags, ingredientsToText } from "../src/lib/recipe.ts";

test("parses quantities, units and notes", () => {
  assert.deepEqual(parseIngredientLine("1 1/2 cups flour, sifted"), { qty: "1 1/2", unit: "cups", item: "flour", note: "sifted" });
  assert.deepEqual(parseIngredientLine("2 T butter"), { qty: "2", unit: "T", item: "butter", note: "" });
  assert.deepEqual(parseIngredientLine("½ tsp. salt"), { qty: "½", unit: "tsp", item: "salt", note: "" });
  assert.deepEqual(parseIngredientLine("2-3 cloves garlic, minced"), { qty: "2–3", unit: "cloves", item: "garlic", note: "minced" });
  assert.deepEqual(parseIngredientLine("salt and pepper to taste"), { qty: "", unit: "", item: "salt and pepper to taste", note: "" });
  assert.deepEqual(parseIngredientLine("3 eggs"), { qty: "3", unit: "", item: "eggs", note: "" });
  assert.deepEqual(parseIngredientLine("1 cup of sugar"), { qty: "1", unit: "cup", item: "sugar", note: "" });
});

test("splits ingredient sections", () => {
  const s = parseIngredients("1 lb ricotta\n\n## Sauce\n1 can tomatoes\nFor the topping:\n1 cup cheese");
  assert.equal(s.length, 3);
  assert.equal(s[0].title, null);
  assert.equal(s[1].title, "Sauce");
  assert.equal(s[2].title, "For the topping");
  assert.equal(s[2].items[0].item, "cheese");
});

test("round-trips ingredients to text", () => {
  const text = "1 lb ricotta\n\n## Sauce\n1 can tomatoes, crushed";
  assert.equal(ingredientsToText(parseIngredients(text)), text);
});

test("parses steps and strips numbering", () => {
  const s = parseSteps("1. Heat oven.\n2) Mix.\n\n## Frosting\nWhip cream.");
  assert.deepEqual(s, [
    { title: null, steps: ["Heat oven.", "Mix."] },
    { title: "Frosting", steps: ["Whip cream."] },
  ]);
});

test("normalises tags", () => {
  assert.deepEqual(parseTags("Pasta, sunday , pasta,,"), ["pasta", "sunday"]);
});
