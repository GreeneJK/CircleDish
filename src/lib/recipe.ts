// Recipe structure helpers shared by the server and the browser.

export type Ingredient = { qty: string; unit: string; item: string; note: string };
export type IngredientSection = { title: string | null; items: Ingredient[] };
export type StepSection = { title: string | null; steps: string[] };

const UNITS = [
  "cups", "cup", "c",
  "tablespoons", "tablespoon", "tbsp", "tbs", "tbl", "T",
  "teaspoons", "teaspoon", "tsp", "t",
  "ounces", "ounce", "oz",
  "fluid ounces", "fl oz",
  "pounds", "pound", "lbs", "lb",
  "grams", "gram", "g", "kilograms", "kg",
  "milliliters", "ml", "liters", "liter", "l",
  "pints", "pint", "pt", "quarts", "quart", "qt", "gallons", "gallon", "gal",
  "cans", "can", "packages", "package", "pkg", "sticks", "stick",
  "cloves", "clove", "pinch", "pinches", "dash", "dashes",
  "slices", "slice", "sprigs", "sprig", "bunch", "bunches", "heads", "head",
  "jars", "jar", "boxes", "box", "bags", "bag", "envelopes", "envelope",
  "large", "medium", "small",
];

const UNICODE_FRACTIONS = "¼½¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚";
const QTY = new RegExp(
  `^((?:\\d+\\s+)?\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s*[${UNICODE_FRACTIONS}]?|[${UNICODE_FRACTIONS}])(?:\\s*(?:-|–|to)\\s*((?:\\d+\\s+)?\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s*[${UNICODE_FRACTIONS}]?|[${UNICODE_FRACTIONS}]))?\\s*`,
);

/** "1 1/2 cups flour, sifted" -> { qty: "1 1/2", unit: "cups", item: "flour", note: "sifted" } */
export function parseIngredientLine(line: string): Ingredient {
  let rest = line.trim().replace(/^[-*•·]\s*/, "");
  let qty = "";
  const q = rest.match(QTY);
  if (q && q[0].trim()) {
    qty = q[2] ? `${q[1].trim()}–${q[2].trim()}` : q[1].trim();
    rest = rest.slice(q[0].length);
  }
  let unit = "";
  if (qty) {
    const lower = rest.toLowerCase();
    for (const u of UNITS) {
      const candidate = u === "T" || u === "t" ? rest : lower;
      const word = u === "T" || u === "t" ? u : u.toLowerCase();
      if (candidate.startsWith(word) && /^[\s.]|^$/.test(candidate.slice(word.length, word.length + 1))) {
        unit = rest.slice(0, word.length);
        rest = rest.slice(word.length).replace(/^\.?\s*/, "");
        break;
      }
    }
    rest = rest.replace(/^of\s+/i, "");
  }
  let item = rest.trim();
  let note = "";
  const comma = item.indexOf(",");
  if (comma > 0) {
    note = item.slice(comma + 1).trim();
    item = item.slice(0, comma).trim();
  }
  return { qty, unit, item, note };
}

const SECTION_HEADER = /^(?:#+\s*|for the\s+)?(.+?):\s*$/i;

function isSectionHeader(line: string) {
  return /^#+\s*\S/.test(line) || (SECTION_HEADER.test(line) && line.length < 60 && !/\d/.test(line.slice(0, 3)));
}

function headerTitle(line: string) {
  return line.replace(/^#+\s*/, "").replace(/:\s*$/, "").trim();
}

/**
 * The lines of an ingredients or steps box: one item per line, and items typed on one line with
 * semicolons ("1 crust; 1 filling") are separate items. Semicolons inside brackets stay put.
 */
export function splitItems(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    let depth = 0;
    let cur = "";
    for (const ch of raw) {
      if (ch === "(" || ch === "[") depth++;
      else if ((ch === ")" || ch === "]") && depth > 0) depth--;
      if (ch === ";" && depth === 0) {
        out.push(cur);
        cur = "";
      } else cur += ch;
    }
    out.push(cur);
    // Keep blank lines as blank entries so paragraphs still separate sections.
    if (!raw.trim()) out.push("");
  }
  return out;
}

/** One ingredient per line; a line like "For the frosting:" or "## Frosting" starts a section. */
export function parseIngredients(text: string): IngredientSection[] {
  const sections: IngredientSection[] = [];
  let current: IngredientSection = { title: null, items: [] };
  for (const raw of splitItems(text)) {
    const line = raw.trim();
    if (!line) continue;
    if (isSectionHeader(line)) {
      if (current.items.length || current.title) sections.push(current);
      current = { title: headerTitle(line), items: [] };
      continue;
    }
    current.items.push(parseIngredientLine(line));
  }
  if (current.items.length || current.title) sections.push(current);
  return sections;
}

/** One step per line (or paragraph); "## Sauce" starts a section. Leading "1." numbers are dropped. */
export function parseSteps(text: string): StepSection[] {
  const sections: StepSection[] = [];
  let current: StepSection = { title: null, steps: [] };
  for (const raw of splitItems(text)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^#+\s*\S/.test(line) || (/:\s*$/.test(line) && line.length < 50)) {
      if (current.steps.length || current.title) sections.push(current);
      current = { title: headerTitle(line), steps: [] };
      continue;
    }
    current.steps.push(line.replace(/^(?:step\s*)?\d+[.)]\s*/i, ""));
  }
  if (current.steps.length || current.title) sections.push(current);
  return sections;
}

export function formatIngredient(i: Ingredient) {
  const main = [i.qty, i.unit, i.item].filter(Boolean).join(" ");
  return i.note ? `${main}, ${i.note}` : main;
}

export function ingredientsToText(sections: IngredientSection[]) {
  return sections
    .map((s) => [s.title ? `## ${s.title}` : null, ...s.items.map(formatIngredient)].filter(Boolean).join("\n"))
    .join("\n\n");
}

export function stepsToText(sections: StepSection[]) {
  return sections
    .map((s) => [s.title ? `## ${s.title}` : null, ...s.steps].filter(Boolean).join("\n"))
    .join("\n\n");
}

export function asIngredientSections(v: unknown): IngredientSection[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((s) => s && typeof s === "object")
    .map((s) => ({
      title: typeof s.title === "string" && s.title ? s.title : null,
      items: Array.isArray(s.items)
        ? s.items.map((i: Partial<Ingredient>) => ({
            qty: String(i?.qty ?? ""),
            unit: String(i?.unit ?? ""),
            item: String(i?.item ?? ""),
            note: String(i?.note ?? ""),
          }))
        : [],
    }));
}

export function asStepSections(v: unknown): StepSection[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((s) => s && typeof s === "object")
    .map((s) => ({
      title: typeof s.title === "string" && s.title ? s.title : null,
      steps: Array.isArray(s.steps) ? s.steps.map((x: unknown) => String(x)) : [],
    }));
}

export function parseTags(text: string) {
  return Array.from(
    new Set(
      text
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 20),
    ),
  );
}

export function formatMinutes(min: number | null | undefined) {
  if (!min) return null;
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}
