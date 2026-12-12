// The home "circle map": when someone is in two or more circles, we draw them as overlapping rings,
// grouped by the people they share. Pure functions only, so they can be tested without a database.
// Spec: docs/circle-map.md

export type MapCircle = {
  id: string;
  name: string;
  /** Everyone in the circle, the viewer included. */
  memberIds: string[];
  recipeIds: string[];
};

export type CircleGroup = {
  /** Biggest circle first. */
  circleIds: string[];
  /** Distinct people across the group, the viewer left out. */
  people: number;
  /** Recipes that sit in two or more of the group's circles. */
  sharedRecipes: number;
};

export type Grouping = {
  groups: CircleGroup[];
  /** Circles that share nobody (at the threshold used) with any other circle. */
  alone: string[];
  /** How many people two circles had to share to be grouped. */
  threshold: number;
};

/** Past this many circles we skip the drawing and only show the grouped list. */
export const MAX_DRAWN = 12;
/** If one group swallows more than this share of circles, we ask for more shared people and try again. */
const SWALLOW_SHARE = 0.6;
const MAX_THRESHOLD = 5;

function others(c: MapCircle, viewerId: string) {
  return new Set(c.memberIds.filter((m) => m !== viewerId));
}

/** People (other than the viewer) who are in both circles. */
export function sharedPeople(a: MapCircle, b: MapCircle, viewerId: string): string[] {
  const inB = others(b, viewerId);
  return [...others(a, viewerId)].filter((m) => inB.has(m));
}

export function sharedRecipeIds(a: MapCircle, b: MapCircle): string[] {
  const inB = new Set(b.recipeIds);
  return [...new Set(a.recipeIds)].filter((r) => inB.has(r));
}

function size(c: MapCircle) {
  return c.memberIds.length;
}

function bySize(a: MapCircle, b: MapCircle) {
  return size(b) - size(a) || b.recipeIds.length - a.recipeIds.length || a.name.localeCompare(b.name);
}

function groupAt(circles: MapCircle[], viewerId: string, threshold: number): Grouping {
  const parent = new Map(circles.map((c) => [c.id, c.id]));
  const find = (id: string): string => {
    let p = parent.get(id)!;
    while (p !== parent.get(p)) p = parent.get(p)!;
    parent.set(id, p);
    return p;
  };
  for (let i = 0; i < circles.length; i++)
    for (let j = i + 1; j < circles.length; j++)
      if (sharedPeople(circles[i], circles[j], viewerId).length >= threshold) parent.set(find(circles[i].id), find(circles[j].id));

  const buckets = new Map<string, MapCircle[]>();
  for (const c of circles) buckets.set(find(c.id), [...(buckets.get(find(c.id)) ?? []), c]);

  const groups: CircleGroup[] = [];
  const alone: MapCircle[] = [];
  for (const members of buckets.values()) {
    if (members.length < 2) {
      alone.push(members[0]);
      continue;
    }
    members.sort(bySize);
    const people = new Set(members.flatMap((c) => [...others(c, viewerId)]));
    const seen = new Map<string, number>();
    for (const c of members) for (const r of new Set(c.recipeIds)) seen.set(r, (seen.get(r) ?? 0) + 1);
    groups.push({
      circleIds: members.map((c) => c.id),
      people: people.size,
      sharedRecipes: [...seen.values()].filter((n) => n > 1).length,
    });
  }
  const byId = new Map(circles.map((c) => [c.id, c]));
  groups.sort((a, b) => b.circleIds.length - a.circleIds.length || bySize(byId.get(a.circleIds[0])!, byId.get(b.circleIds[0])!));
  alone.sort(bySize);
  return { groups, alone: alone.map((c) => c.id), threshold };
}

/**
 * Group circles that share people. Two circles join a group when they share at least `threshold` people
 * besides the viewer. We start at 1; if one group ends up holding most circles (say a spouse is in all
 * of them), we raise the bar so the map still tells you something.
 */
export function groupCircles(circles: MapCircle[], viewerId: string): Grouping {
  let result = groupAt(circles, viewerId, 1);
  while (
    circles.length >= 4 &&
    result.threshold < MAX_THRESHOLD &&
    result.groups.some((g) => g.circleIds.length > circles.length * SWALLOW_SHARE)
  ) {
    const next = groupAt(circles, viewerId, result.threshold + 1);
    // Stop if raising the bar would just scatter everything into singles.
    if (next.groups.length === 0) break;
    result = next;
  }
  return result;
}

const SKIP = new Set(["the", "a", "an", "of", "and", "&"]);

/** Two letters to print inside a ring: "Rossi Family Kitchen" -> "RF", "Bakers" -> "BA". */
export function monogram(name: string): string {
  const words = name
    .replace(/['’]s\b/gi, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !SKIP.has(w.toLowerCase()));
  if (!words.length) return "?";
  const letters = words.length === 1 ? [...words[0]].slice(0, 2) : [[...words[0]][0], [...words[1]][0]];
  return letters.join("").toUpperCase();
}

/** A short word for the pill in the middle of a group: the first word of its biggest circle. */
export function groupTag(name: string): string {
  const first = name.split(/\s+/).find((w) => w && !SKIP.has(w.toLowerCase())) ?? name;
  const clean = first.replace(/['’]s$/i, "");
  return clean.length > 10 ? clean.slice(0, 9) + "…" : clean;
}

// ---------- Layout ----------

export type Ring = { id: string; cx: number; cy: number; r: number; tone: number; label: string; lx: number; ly: number };
export type Pill = { x: number; y: number; text: string; tone: number };
export type MapLayout = { width: number; height: number; rings: Ring[]; pills: Pill[]; aloneCaption: { x: number; y: number } | null };

/** Tones cycle through the palette; -1 is the quiet outline used for circles on their own. */
export const TONES = 4;

type Block = { w: number; h: number; place: (x: number, y: number) => { rings: Ring[]; pills: Pill[] } };

function flowerBlock(ids: string[], names: Map<string, string>, tone: number, tag: string): Block {
  const n = ids.length;
  if (n === 2) {
    const R = 58;
    const off = R * 0.62;
    return {
      w: 2 * (off + R),
      h: 2 * R,
      place: (x, y) => {
        const cx = x + off + R;
        const cy = y + R;
        return {
          rings: ids.map((id, i) => {
            const s = i === 0 ? -1 : 1;
            return { id, cx: cx + s * off, cy, r: R, tone, label: monogram(names.get(id) ?? ""), lx: cx + s * (off + R * 0.5), ly: cy };
          }),
          pills: [{ x: cx, y: cy, text: tag, tone }],
        };
      },
    };
  }
  const R = n <= 3 ? 52 : n <= 5 ? 48 : n <= 7 ? 42 : 36;
  const d = R / (1.45 * Math.sin(Math.PI / n));
  const ext = d + R;
  return {
    w: 2 * ext,
    h: 2 * ext,
    place: (x, y) => {
      const cx = x + ext;
      const cy = y + ext;
      return {
        rings: ids.map((id, i) => {
          const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
          const rx = cx + d * Math.cos(a);
          const ry = cy + d * Math.sin(a);
          return { id, cx: rx, cy: ry, r: R, tone, label: monogram(names.get(id) ?? ""), lx: cx + (d + R * 0.5) * Math.cos(a), ly: cy + (d + R * 0.5) * Math.sin(a) };
        }),
        pills: [{ x: cx, y: cy, text: tag, tone }],
      };
    },
  };
}

function aloneBlock(ids: string[], names: Map<string, string>, maxW: number): Block {
  const r = 26;
  const gap = 10;
  const perRow = Math.max(1, Math.floor((maxW + gap) / (2 * r + gap)));
  const rows = Math.ceil(ids.length / perRow);
  const cols = Math.min(perRow, ids.length);
  const w = cols * 2 * r + (cols - 1) * gap;
  const h = rows * 2 * r + (rows - 1) * gap + 24; // room for the caption
  return {
    w,
    h,
    place: (x, y) => ({
      rings: ids.map((id, i) => {
        const cx = x + r + (i % perRow) * (2 * r + gap);
        const cy = y + r + Math.floor(i / perRow) * (2 * r + gap);
        return { id, cx, cy, r, tone: -1, label: monogram(names.get(id) ?? ""), lx: cx, ly: cy };
      }),
      pills: [],
    }),
  };
}

/** Lay the groups out in rows, biggest first, with circles on their own in a final block. */
export function layoutMap(grouping: Grouping, circles: MapCircle[], width = 340): MapLayout {
  const names = new Map(circles.map((c) => [c.id, c.name]));
  const blocks: (Block & { alone?: boolean })[] = grouping.groups.map((g, i) => flowerBlock(g.circleIds, names, i % TONES, groupTag(names.get(g.circleIds[0]) ?? "")));
  if (grouping.alone.length) blocks.push({ ...aloneBlock(grouping.alone, names, width), alone: true });

  const gap = 16;
  const rows: (typeof blocks)[] = [];
  let row: typeof blocks = [];
  let used = 0;
  for (const b of blocks) {
    const need = row.length ? used + gap + b.w : b.w;
    if (row.length && need > width) {
      rows.push(row);
      row = [b];
      used = b.w;
    } else {
      row.push(b);
      used = need;
    }
  }
  if (row.length) rows.push(row);

  const rings: Ring[] = [];
  const pills: Pill[] = [];
  let aloneCaption: MapLayout["aloneCaption"] = null;
  let y = 6;
  for (const r of rows) {
    const rowW = r.reduce((s, b) => s + b.w, 0) + gap * (r.length - 1);
    const rowH = Math.max(...r.map((b) => b.h));
    let x = Math.max(0, (width - rowW) / 2);
    for (const b of r) {
      const top = y + (rowH - b.h) / 2;
      const placed = b.place(x, top);
      rings.push(...placed.rings);
      pills.push(...placed.pills);
      if (b.alone) aloneCaption = { x: x + b.w / 2, y: top + b.h - 6 };
      x += b.w + gap;
    }
    y += rowH + gap + 8;
  }
  return { width, height: Math.ceil(y - gap), rings, pills, aloneCaption };
}

// ---------- Fitting a name into a ring ----------

/** Rough width of a bold serif glyph, as a share of the font size. Errs wide so text never spills. */
const GLYPH = 0.62;

/** Break text into lines no wider than maxW at this size. A word that alone is too wide fails. */
export function wrapWords(text: string, size: number, maxW: number, breakLong = false): string[] | null {
  const perLine = Math.max(1, Math.floor(maxW / (size * GLYPH)));
  const words = text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    // Last resort for one very long word: split it across lines rather than lose any of it.
    .flatMap((w) => (breakLong && [...w].length > perLine ? [...w].join("").match(new RegExp(`.{1,${perLine}}`, "gu")) ?? [w] : [w]));
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if ([...w].length * size * GLYPH > maxW) return null;
    const next = line ? `${line} ${w}` : w;
    if ([...next].length * size * GLYPH <= maxW) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export type FittedLabel = { lines: string[]; size: number };

/**
 * The whole name, wrapped and shrunk until it fits a box maxW wide and maxLines tall.
 * Tries the largest size first; returns null when even the smallest won't fit, so the caller can
 * put the name outside the ring instead. Never cuts the name short.
 */
export function fitLabel(name: string, maxW: number, maxLines: number, sizes = [17, 15, 13, 12], breakLong = false): FittedLabel | null {
  for (const size of sizes) {
    const lines = wrapWords(name, size, maxW, breakLong);
    if (lines && lines.length && lines.length <= maxLines) return { lines, size };
  }
  return null;
}
