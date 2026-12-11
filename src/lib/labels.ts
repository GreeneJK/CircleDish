// Labels (#tags) as a circle sees them. Tags belong to the recipe, but a circle owner
// can remove labels from their circle; those are left out wherever the circle shows tags.

/** Normalise a label the same way recipes store tags (lowercase, trimmed). */
export function normaliseLabel(raw: unknown) {
  const t = String(raw ?? "").trim().toLowerCase();
  return t && t.length <= 60 ? t : null;
}

/** The tags to show in a circle: drop removed labels, keep the recipe's order. */
export function visibleTags(tags: readonly string[] | null | undefined, hidden: ReadonlySet<string>) {
  return (tags ?? []).filter((t) => !hidden.has(t));
}

/** Count each label across a circle's recipes, alphabetically, leaving removed ones out. */
export function countLabels(recipeTags: Iterable<readonly string[] | null | undefined>, hidden: ReadonlySet<string> = new Set()) {
  const counts = new Map<string, number>();
  for (const tags of recipeTags) for (const t of new Set(tags ?? [])) if (!hidden.has(t)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([tag, count]) => ({ tag, count }));
}
