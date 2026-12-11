// Telling circles apart. Two circles may share a name (that's allowed), so wherever circles are listed
// or picked we add who is in each one, and an order hint when even that matches.

export type CircleMember = { user_id: string; name: string; role: string };
export type CircleInfo = { id: string; name: string; created_at: string; members: CircleMember[] };
export type LabelledCircle = CircleInfo & {
  /** "with Maria, Tony and 2 others". Empty for a circle of one. */
  people: string;
  /** Extra words that set it apart from a same-named circle, or "" when the name is unique. */
  detail: string;
  duplicate: boolean;
};

const ORDINAL = ["first", "second", "third", "fourth", "fifth"];

/** "with Maria (owner), Tony and 2 others", leaving out the viewer. */
export function peopleLine(members: CircleMember[], viewerId?: string, max = 3) {
  const others = members
    .filter((m) => m.user_id !== viewerId)
    .sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner"));
  if (!others.length) return members.length ? "just you" : "";
  const names = others.slice(0, max).map((m) => (m.name || "a new member") + (m.role === "owner" ? " (owner)" : ""));
  const rest = others.length - names.length;
  if (rest > 0) return `with ${names.join(", ")} and ${rest} ${rest === 1 ? "other" : "others"}`;
  if (names.length === 1) return `with ${names[0]}`;
  return `with ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function labelCircles(circles: CircleInfo[], viewerId?: string): LabelledCircle[] {
  const byName = new Map<string, CircleInfo[]>();
  for (const c of circles) {
    const key = c.name.trim().toLowerCase();
    byName.set(key, [...(byName.get(key) ?? []), c]);
  }
  return circles.map((c) => {
    const people = peopleLine(c.members, viewerId);
    const same = byName.get(c.name.trim().toLowerCase()) ?? [];
    if (same.length < 2) return { ...c, people, detail: "", duplicate: false };
    // Same name and same people: fall back to which was started first.
    const twins = same.filter((o) => peopleLine(o.members, viewerId) === people).sort((a, b) => a.created_at.localeCompare(b.created_at));
    const order = twins.length > 1 ? `${ORDINAL[twins.indexOf(c)] ?? `#${twins.indexOf(c) + 1}`} one started` : "";
    return { ...c, people, detail: [people, order].filter(Boolean).join(" · "), duplicate: true };
  });
}

/** Shape the rows from a `circles(id, name, created_at, circle_members(user_id, role, profiles(display_name)))` select. */
export function toCircleInfo(row: {
  id: string;
  name: string;
  created_at: string;
  circle_members?: { user_id: string; role: string; profiles: { display_name: string } | null }[] | null;
}): CircleInfo {
  return {
    id: row.id,
    name: row.name,
    created_at: row.created_at,
    members: (row.circle_members ?? []).map((m) => ({ user_id: m.user_id, role: m.role, name: m.profiles?.display_name ?? "" })),
  };
}
