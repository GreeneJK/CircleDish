/** What the recipe reader returns, and how it maps onto the recipe form. Shared by server and browser. */
import { z } from "zod";

const level = z.enum(["sure", "unsure", "missing"]);

export const cardSchema = z.object({
  is_recipe: z.boolean().describe("False if the photos or pages do not show a recipe."),
  title: z.string().describe("Recipe title as written, or a short sensible title if none is written."),
  credit: z.string().describe('Whose recipe it is, if the page says so (e.g. "From the kitchen of Ruth"). Empty string if not shown.'),
  credit_note: z.string().describe('When or where it is from, if written (e.g. "Duluth, 1962" or "Christmas 1985"). Empty string if not shown.'),
  summary: z.string().describe("A short description line if the page has one (a subtitle or headnote first sentence). Empty string if none. Do not write your own."),
  origin_story: z.string().describe("Any personal note or story written on the page about the recipe's history, in the writer's words. Empty string if none."),
  servings: z.string().describe("Servings or yield as written. Empty string if not shown."),
  prep_minutes: z.number().int().nullable(),
  cook_minutes: z.number().int().nullable(),
  ingredient_sections: z.array(
    z.object({
      title: z.string().describe('Section heading such as "Frosting", or empty string.'),
      items: z.array(z.string()).describe('One ingredient per entry, exactly as written but with abbreviations kept, e.g. "1 1/2 c. flour, sifted".'),
    }),
  ),
  step_sections: z.array(
    z.object({
      title: z.string().describe("Section heading, or empty string."),
      steps: z.array(z.string()).describe("One instruction per entry, in order, in the page's own words."),
    }),
  ),
  notes: z.string().describe("Any extra notes, tips or oven temperatures not covered above. Empty string if none."),
  tags: z.array(z.string()).describe('2 to 5 short lowercase tags that describe the dish, e.g. "dessert", "christmas", "casserole".'),
  confidence: z.object({
    title: level,
    credit: level,
    servings: level,
    times: level.describe("Prep and cook times."),
    ingredients: level,
    steps: level,
  }),
  unsure: z.array(z.string()).describe("Exact words or quantities that were hard to read, so the person can double-check them."),
});

export type CardDraft = z.infer<typeof cardSchema>;

/** Form fields the reader can fill. Mirrors EditorValues in RecipeEditor. */
export type DraftFields = {
  title: string;
  summary: string;
  credit_name: string;
  credit_note: string;
  origin_story: string;
  servings: string;
  prep_minutes: string;
  cook_minutes: string;
  ingredients_text: string;
  steps_text: string;
  tags: string;
  notes: string;
};

export type FieldFlag = "unsure" | "missing";
export type FieldFlags = Partial<Record<keyof DraftFields, FieldFlag>>;

/** Fields a recipe can't be saved without (circles are checked separately). */
export const REQUIRED_FIELDS = ["title", "ingredients_text", "steps_text"] as const satisfies readonly (keyof DraftFields)[];

function sections(list: { title: string; lines: string[] }[]) {
  return list
    .map((s) => [s.title ? `## ${s.title}` : null, ...s.lines].filter(Boolean).join("\n"))
    .filter(Boolean)
    .join("\n\n");
}

const cleanCredit = (c: string) => c.replace(/^(from\s+)?(the\s+)?(kitchen\s+of\s+)?/i, "").trim();

/** Merge a reading into the form. Fields the person already typed in are kept. */
export function draftToFields<T extends DraftFields>(d: CardDraft, prev: T): T {
  const keep = (cur: string, next: string) => cur.trim() || next.trim();
  const ingredients = sections(d.ingredient_sections.map((s) => ({ title: s.title, lines: s.items })));
  const steps = sections(d.step_sections.map((s) => ({ title: s.title, lines: s.steps })));
  return {
    ...prev,
    title: d.title.trim() || prev.title,
    summary: keep(prev.summary, d.summary),
    credit_name: keep(prev.credit_name, cleanCredit(d.credit)),
    credit_note: keep(prev.credit_note, d.credit_note),
    origin_story: keep(prev.origin_story, d.origin_story),
    servings: d.servings.trim() || prev.servings,
    prep_minutes: d.prep_minutes ? String(d.prep_minutes) : prev.prep_minutes,
    cook_minutes: d.cook_minutes ? String(d.cook_minutes) : prev.cook_minutes,
    ingredients_text: ingredients || prev.ingredients_text,
    steps_text: steps || prev.steps_text,
    notes: d.notes.trim() || prev.notes,
    tags: keep(prev.tags, d.tags.map((t) => t.trim().toLowerCase()).filter(Boolean).join(", ")),
  };
}

/**
 * Which fields to highlight. Unsure readings are flagged everywhere; "missing" is only flagged on
 * required fields, since an empty optional field is fine.
 */
export function draftFlags(d: CardDraft, filled: DraftFields): FieldFlags {
  const c = d.confidence;
  const flags: FieldFlags = {};
  const mark = (field: keyof DraftFields, lvl: "sure" | "unsure" | "missing", required = false) => {
    if (lvl === "unsure") flags[field] = "unsure";
    else if (required && (lvl === "missing" || !filled[field].trim())) flags[field] = "missing";
  };
  mark("title", c.title, true);
  mark("credit_name", c.credit);
  mark("servings", c.servings);
  mark("prep_minutes", c.times);
  mark("cook_minutes", c.times);
  mark("ingredients_text", c.ingredients, true);
  mark("steps_text", c.steps, true);
  for (const f of REQUIRED_FIELDS) if (!filled[f].trim()) flags[f] = "missing";
  return flags;
}

/** Group uploaded files into recipes: each PDF is one recipe; photos are one recipe together unless split. */
export function groupUploads<P extends { path: string }>(files: P[], splitPhotos: boolean): P[][] {
  const pdfs = files.filter((f) => f.path.toLowerCase().endsWith(".pdf")).map((f) => [f]);
  const photos = files.filter((f) => !f.path.toLowerCase().endsWith(".pdf"));
  const photoGroups = splitPhotos ? photos.map((p) => [p]) : photos.length ? [photos] : [];
  // Keep upload order: whichever came first leads.
  return [...pdfs, ...photoGroups].sort((a, b) => files.indexOf(a[0]) - files.indexOf(b[0]));
}

/** Character ranges of hard-to-read words in a block of text, for highlighting. */
export function unsureRanges(text: string, unsure: string[]): [number, number][] {
  const ranges: [number, number][] = [];
  const lower = text.toLowerCase();
  for (const raw of unsure) {
    const w = raw.trim().toLowerCase();
    if (w.length < 2) continue;
    let i = lower.indexOf(w);
    while (i !== -1) {
      ranges.push([i, i + w.length]);
      i = lower.indexOf(w, i + w.length);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  return merged;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const lvl = (v: unknown): "sure" | "unsure" | "missing" => (v === "sure" || v === "missing" ? v : "unsure");

/**
 * Accept whatever the reader sent back and fill any gaps, so an older server or a partial answer
 * can never crash the review screen. Missing confidence counts as "unsure", so it gets checked.
 */
export function normalizeDraft(raw: unknown): CardDraft {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const c = (d.confidence && typeof d.confidence === "object" ? d.confidence : {}) as Record<string, unknown>;
  const list = (v: unknown, key: "items" | "steps") =>
    (Array.isArray(v) ? v : []).map((s) => {
      const o = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
      return { title: str(o.title), [key]: strs(o[key]) };
    });
  return {
    is_recipe: d.is_recipe !== false,
    title: str(d.title),
    credit: str(d.credit),
    credit_note: str(d.credit_note),
    summary: str(d.summary),
    origin_story: str(d.origin_story),
    servings: str(d.servings),
    prep_minutes: num(d.prep_minutes),
    cook_minutes: num(d.cook_minutes),
    ingredient_sections: list(d.ingredient_sections, "items") as CardDraft["ingredient_sections"],
    step_sections: list(d.step_sections, "steps") as CardDraft["step_sections"],
    notes: str(d.notes),
    tags: strs(d.tags),
    confidence: {
      title: lvl(c.title),
      credit: lvl(c.credit),
      servings: lvl(c.servings),
      times: lvl(c.times),
      ingredients: lvl(c.ingredients),
      steps: lvl(c.steps),
    },
    unsure: strs(d.unsure),
  };
}
