/** What the recipe reader returns, and how it maps onto the recipe form. Shared by server and browser. */
import { z } from "zod";

const level = z.enum(["sure", "unsure", "missing"]);

/** Parts of the reading a check note can point at. */
export const CHECK_FIELDS = ["title", "credit", "servings", "times", "ingredients", "steps", "notes", "story"] as const;
/** Fields the reader may have inferred rather than copied. */
export const GUESSABLE_FIELDS = ["title", "credit", "credit_note", "summary", "servings"] as const;
type CheckField = (typeof CHECK_FIELDS)[number];
type GuessableField = (typeof GUESSABLE_FIELDS)[number];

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
      items: z
        .array(z.string())
        .describe(
          'One ingredient per entry, exactly as written but with abbreviations kept, e.g. "1 1/2 c. flour, sifted". ' +
            'If the cook crossed something out or wrote a replacement (e.g. "use 1/4 cup honey instead"), list only the ' +
            'ingredient as it should be used now, as a normal line ("1/4 cup honey"), and explain the change in check_notes.',
        ),
    }),
  ),
  step_sections: z.array(
    z.object({
      title: z.string().describe("Section heading, or empty string."),
      steps: z.array(z.string()).describe("One instruction per entry, in order, in the page's own words."),
    }),
  ),
  notes: z
    .string()
    .describe(
      "Only notes or tips that are actually written on the page and not covered above, copied in the writer's words. " +
        "Never describe your own reading here (cross-outs, corrections, what was hard to read): that goes in check_notes. Empty string if none.",
    ),
  tags: z.array(z.string()).describe('2 to 5 short lowercase tags that describe the dish, e.g. "dessert", "christmas", "casserole". These are your suggestions.'),
  check_notes: z
    .array(
      z.object({
        field: z.enum(CHECK_FIELDS),
        note: z.string().describe('One short sentence for the person checking, e.g. "Butter is crossed out; we used margarine."'),
      }),
    )
    .describe(
      "Everything the person should know about how you read the page: cross-outs you honoured, substitutions you applied, " +
        "words you guessed. Shown beside the form while they check it, never saved with the recipe. Empty if none.",
    ),
  guessed: z
    .array(z.enum(GUESSABLE_FIELDS))
    .describe(
      "Fields you filled by inference instead of copying text written on the page (for example a title you made up because none " +
        "is written). A credit that is part of the written title, like \"Grandma Ruth's Lemon Bars\", is written, not guessed.",
    ),
  confidence: z.object({
    title: level,
    // A name inside the written title ("Grandma Ruth's ...") is clearly written: "sure".
    credit: level,
    servings: level,
    times: level.describe("Prep and cook times."),
    ingredients: level,
    steps: level,
  }),
  unsure: z.array(z.string()).describe("Exact words or quantities that were hard to read, so the person can double-check them."),
  food_photo: z
    .object({
      found: z.boolean().describe("True only if a file shows a real photograph of the finished dish."),
      file: z.number().int().describe("Which file holds it, counting from 1 in the order given. 0 if none."),
      page: z.number().int().describe("Page of that file, counting from 1 (always 1 for a photo). 0 if none."),
      left: z.number().describe("Left edge of the photograph, as a percent (0-100) of the page or photo width."),
      top: z.number().describe("Top edge, as a percent (0-100) of the page or photo height."),
      width: z.number().describe("Width, as a percent (0-100) of the page or photo width."),
      height: z.number().describe("Height, as a percent (0-100) of the page or photo height."),
    })
    .describe(
      "Where the largest photograph of the finished dish is, so it can be cut out and used as the recipe's picture. " +
        "Only a photograph of food: not drawings, clip art, logos, ads, photos of people, or the handwritten card itself. " +
        "Draw the box tightly around the photograph's own edges, leaving out captions and surrounding text. found=false and zeros if there is none.",
    ),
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
    notes: splitCommentary(d.notes).notes || prev.notes,
    tags: keep(prev.tags, d.tags.map((t) => t.trim().toLowerCase()).filter(Boolean).join(", ")),
  };
}

const COMMENTARY =
  /\b(crossed[- ]out|crossed through|struck through|written (?:above|below|over|beside|next to)|replaced (?:with|by)|(?:is|was|are|were) (?:illegible|unclear|hard to read|difficult to read)|could(?:n't| not) (?:read|make out)|appears to (?:say|read|be)|(?:i|we) (?:read|interpreted|transcribed|assumed))\b/i;

/**
 * Keep notes to what the cook wrote. Sentences where the reader describes its own reading
 * ("'butter' is crossed out and replaced with...") are pulled out so they can be shown while checking
 * and never saved as the recipe's notes.
 */
export function splitCommentary(notes: string): { notes: string; commentary: string[] } {
  const commentary: string[] = [];
  const kept: string[] = [];
  for (const line of notes.split(/\n+/)) {
    const sentences = line.match(/[^.!?]+[.!?]*["')\]]*\s*/g) ?? [];
    const keep = sentences.filter((sentence) => {
      if (COMMENTARY.test(sentence)) {
        commentary.push(sentence.trim());
        return false;
      }
      return true;
    });
    const joined = keep.join("").trim();
    if (joined) kept.push(joined);
  }
  return { notes: kept.join("\n").trim(), commentary };
}

const CHECK_TO_FORM: Record<CheckField, keyof DraftFields> = {
  title: "title",
  credit: "credit_name",
  servings: "servings",
  times: "prep_minutes",
  ingredients: "ingredients_text",
  steps: "steps_text",
  notes: "notes",
  story: "origin_story",
};
const GUESS_TO_FORM: Record<GuessableField, keyof DraftFields> = {
  title: "title",
  credit: "credit_name",
  credit_note: "credit_note",
  summary: "summary",
  servings: "servings",
};

export type CheckNote = { field: keyof DraftFields | null; note: string };

/** What to tell the person while they check a reading: the reader's notes plus anything pulled out of Notes. */
export function draftCheckNotes(d: CardDraft): CheckNote[] {
  return [
    ...(d.check_notes ?? []).filter((n) => n.note.trim()).map((n) => ({ field: CHECK_TO_FORM[n.field] ?? null, note: n.note.trim() })),
    ...splitCommentary(d.notes).commentary.map((note) => ({ field: null, note })),
  ];
}

/** Fields the reader filled by guessing, shown with a "we guessed this" label. Tags are always suggestions. */
export function draftGuesses(d: CardDraft, filled: DraftFields): (keyof DraftFields)[] {
  const out = new Set<keyof DraftFields>((d.guessed ?? []).map((g) => GUESS_TO_FORM[g]).filter(Boolean));
  if (d.tags.length && filled.tags.trim()) out.add("tags");
  return [...out].filter((k) => filled[k].trim());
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
  // A field the reader changed or wanted checked (a cross-out, a substitution) always gets a look.
  for (const n of d.check_notes ?? []) {
    const f = CHECK_TO_FORM[n.field];
    if (f && !flags[f] && filled[f].trim()) flags[f] = "unsure";
    if (n.field === "times" && filled.cook_minutes.trim() && !flags.cook_minutes) flags.cook_minutes = "unsure";
  }
  // Words listed as hard to read make the field that holds them uncertain too.
  for (const f of ["ingredients_text", "steps_text"] as const) {
    if (!flags[f] && unsureRanges(filled[f], d.unsure).length) flags[f] = "unsure";
  }
  // A credit taken straight from the written title isn't a misread.
  if (flags.credit_name === "unsure" && filled.credit_name.trim() && d.title.toLowerCase().includes(filled.credit_name.trim().toLowerCase())) {
    delete flags.credit_name;
  }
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
    check_notes: (Array.isArray(d.check_notes) ? d.check_notes : [])
      .map((n) => (n && typeof n === "object" ? (n as Record<string, unknown>) : {}))
      .filter((n) => (CHECK_FIELDS as readonly string[]).includes(str(n.field)) && str(n.note).trim())
      .map((n) => ({ field: str(n.field) as CheckField, note: str(n.note) })),
    guessed: strs(d.guessed).filter((g): g is GuessableField => (GUESSABLE_FIELDS as readonly string[]).includes(g)),
    food_photo: keepFoodPhoto(d.food_photo),
  };
}

export type FoodPhotoSpot = { file: number; page: number; left: number; top: number; width: number; height: number };

function keepFoodPhoto(v: unknown): CardDraft["food_photo"] {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
  return { found: o.found === true, file: n(o.file), page: n(o.page), left: n(o.left), top: n(o.top), width: n(o.width), height: n(o.height) };
}

/**
 * Where the dish photo is, as fractions (0-1) of its page, with a 0-based file index. Null when the reader found none
 * or the box makes no sense. Boxes smaller than 4% of the page are ignored: too small to be worth enlarging.
 */
export function foodPhotoSpot(raw: unknown, fileCount = Infinity): FoodPhotoSpot | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
  if (o.found !== true) return null;
  const file = Math.round(n(o.file));
  const page = Math.max(1, Math.round(n(o.page)) || 1);
  if (!(file >= 1 && file <= fileCount)) return null;
  const pct = [n(o.left), n(o.top), n(o.width), n(o.height)];
  if (pct.some((v) => Number.isNaN(v))) return null;
  // Models sometimes answer in fractions despite the percent instruction.
  const scale = pct.every((v) => v <= 1) ? 1 : 100;
  const clamp = (v: number) => Math.min(1, Math.max(0, v / scale));
  const left = clamp(pct[0]);
  const top = clamp(pct[1]);
  const width = Math.min(clamp(pct[2]), 1 - left);
  const height = Math.min(clamp(pct[3]), 1 - top);
  if (width * height < 0.04 || width < 0.1 || height < 0.1) return null;
  return { file: file - 1, page, left, top, width, height };
}
