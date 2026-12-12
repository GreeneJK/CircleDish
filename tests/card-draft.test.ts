import { test } from "node:test";
import assert from "node:assert/strict";
import { draftCheckNotes, draftFlags, draftGuesses, draftToFields, groupUploads, splitCommentary, unsureRanges, type CardDraft, type DraftFields } from "../src/lib/card-draft.ts";

const empty: DraftFields = {
  title: "", summary: "", credit_name: "", credit_note: "", origin_story: "", servings: "",
  prep_minutes: "", cook_minutes: "", ingredients_text: "", steps_text: "", tags: "", notes: "",
};

const draft = (over: Partial<CardDraft> = {}): CardDraft => ({
  is_recipe: true,
  title: "Sunday Lasagna",
  credit: "From the kitchen of Ruth",
  credit_note: "Duluth, 1962",
  summary: "",
  origin_story: "Made every Christmas Eve.",
  servings: "8",
  prep_minutes: 20,
  cook_minutes: 45,
  ingredient_sections: [{ title: "", items: ["1 lb ricotta"] }, { title: "Sauce", items: ["1 can tomatoes"] }],
  step_sections: [{ title: "", steps: ["Heat oven.", "Bake."] }],
  notes: "",
  tags: ["Pasta", "christmas"],
  confidence: { title: "sure", credit: "sure", servings: "unsure", times: "missing", ingredients: "sure", steps: "unsure" },
  unsure: ["ricotta"],
  check_notes: [],
  guessed: [],
  food_photo: { found: false, file: 0, page: 0, left: 0, top: 0, width: 0, height: 0 },
  ...over,
});

test("fills every field the reader found", () => {
  const f = draftToFields(draft(), empty);
  assert.equal(f.title, "Sunday Lasagna");
  assert.equal(f.credit_name, "Ruth");
  assert.equal(f.credit_note, "Duluth, 1962");
  assert.equal(f.origin_story, "Made every Christmas Eve.");
  assert.equal(f.prep_minutes, "20");
  assert.equal(f.ingredients_text, "1 lb ricotta\n\n## Sauce\n1 can tomatoes");
  assert.equal(f.steps_text, "Heat oven.\nBake.");
  assert.equal(f.tags, "pasta, christmas");
});

test("keeps what the person already typed in optional fields", () => {
  const f = draftToFields(draft(), { ...empty, credit_name: "Nana", origin_story: "Our story" });
  assert.equal(f.credit_name, "Nana");
  assert.equal(f.origin_story, "Our story");
});

test("flags unsure fields and missing required ones", () => {
  const d = draft({ step_sections: [] , confidence: { title: "sure", credit: "missing", servings: "unsure", times: "missing", ingredients: "sure", steps: "missing" } });
  const flags = draftFlags(d, draftToFields(d, empty));
  assert.equal(flags.servings, "unsure");
  assert.equal(flags.steps_text, "missing");
  assert.equal(flags.credit_name, undefined, "an optional field that's not on the page isn't flagged");
  assert.equal(flags.prep_minutes, undefined);
  assert.equal(flags.title, undefined);
});

test("each PDF is its own recipe; photos group unless split", () => {
  const files = [{ path: "u/a.pdf" }, { path: "u/front.jpg" }, { path: "u/b.pdf" }, { path: "u/back.jpg" }];
  assert.deepEqual(groupUploads(files, false).map((g) => g.map((f) => f.path)), [["u/a.pdf"], ["u/front.jpg", "u/back.jpg"], ["u/b.pdf"]]);
  assert.equal(groupUploads(files, true).length, 4);
  assert.deepEqual(groupUploads([], false), []);
});

test("finds hard-to-read words to highlight", () => {
  assert.deepEqual(unsureRanges("1 lb Ricotta\n2 c ricotta", ["ricotta"]), [[5, 12], [17, 24]]);
  assert.deepEqual(unsureRanges("abc", ["x", ""]), []);
});

test("an old or partial reading can't break the form", async () => {
  const { normalizeDraft } = await import("../src/lib/card-draft.ts");
  // What the reader returned before confidence and the extra fields existed.
  const old = normalizeDraft({ is_recipe: true, title: "Pork", credit: "", servings: "4", prep_minutes: null, cook_minutes: 20,
    ingredient_sections: [{ title: "", items: ["2 chops"] }], step_sections: [{ title: "", steps: ["Sear."] }], notes: "", unsure: [] });
  const f = draftToFields(old, empty);
  assert.equal(f.title, "Pork");
  assert.equal(f.tags, "");
  const flags = draftFlags(old, f);
  assert.equal(flags.title, "unsure");
  assert.equal(normalizeDraft(null).is_recipe, true);
  assert.deepEqual(normalizeDraft({ ingredient_sections: "x" }).ingredient_sections, []);
});

test("the reader's commentary never lands in Notes", () => {
  const notes =
    "The word 'butter' is crossed out above the ingredients and replaced with 'margarine' written above it. Cool completely, then dust with powdered sugar before serving!";
  const split = splitCommentary(notes);
  assert.equal(split.notes, "Cool completely, then dust with powdered sugar before serving!");
  assert.equal(split.commentary.length, 1);
  const d = draft({ notes, check_notes: [{ field: "ingredients", note: "Sugar is crossed out; we used 1/4 cup honey." }] });
  const f = draftToFields(d, empty);
  assert.equal(f.notes, "Cool completely, then dust with powdered sugar before serving!");
  const checks = draftCheckNotes(d);
  assert.equal(checks.length, 2);
  assert.equal(checks[0].field, "ingredients_text");
});

test("a clean card's notes are kept word for word", () => {
  assert.equal(splitCommentary("Cool completely, then dust with powdered sugar before serving!").notes, "Cool completely, then dust with powdered sugar before serving!");
});

test("substitutions and hard-to-read words flag their field", () => {
  const d = draft({
    confidence: { title: "sure", credit: "sure", servings: "sure", times: "sure", ingredients: "sure", steps: "sure" },
    check_notes: [{ field: "ingredients", note: "Used honey in place of the crossed-out sugar." }],
    unsure: [],
  });
  assert.equal(draftFlags(d, draftToFields(d, empty)).ingredients_text, "unsure");
  const d2 = draft({ confidence: { ...d.confidence }, unsure: ["Bake"] });
  assert.equal(draftFlags(d2, draftToFields(d2, empty)).steps_text, "unsure");
});

test("a credit taken from the written title isn't flagged as a misread", () => {
  const d = draft({ title: "Grandma Test's Lemon Bars", credit: "Grandma Test", confidence: { title: "sure", credit: "unsure", servings: "sure", times: "sure", ingredients: "sure", steps: "sure" } });
  assert.equal(draftFlags(d, draftToFields(d, empty)).credit_name, undefined);
});

test("guessed fields and tags are labelled as suggestions", () => {
  const d = draft({ guessed: ["title"] });
  const g = draftGuesses(d, draftToFields(d, empty));
  assert.ok(g.includes("title"));
  assert.ok(g.includes("tags"));
  assert.ok(!g.includes("credit_name"));
});
