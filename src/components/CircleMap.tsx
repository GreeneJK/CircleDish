// Overlapping-rings map of the viewer's circles. Server-rendered SVG; every ring links to its card below.
// Spec: docs/circle-map.md
import { fitLabel, layoutMap, type Grouping, type MapCircle } from "@/lib/circle-map";

const TONE = [
  { stroke: "var(--color-tomato)", fill: "var(--color-tomato)" },
  { stroke: "var(--color-herb)", fill: "var(--color-herb)" },
  { stroke: "#b8902a", fill: "var(--color-butter)" },
  { stroke: "var(--color-ink)", fill: "var(--color-ink)" },
];

export function toneOf(tone: number) {
  return tone < 0 ? { stroke: "var(--color-line)", fill: "transparent" } : TONE[tone % TONE.length];
}

function initials(name: string) {
  return (name.trim()[0] ?? "?").toUpperCase();
}

/** Two circles: a plain Venn, with the people and recipe count they share in the middle. */
export function TwoCircleMap({ a, b, sharedNames, sharedRecipes }: { a: MapCircle; b: MapCircle; sharedNames: string[]; sharedRecipes: number }) {
  const W = 340;
  const meet = sharedNames.length > 0 || sharedRecipes > 0;
  const R = meet ? 108 : 54;
  const off = meet ? 56 : 112;
  const cy = 115;
  const ax = W / 2 - off;
  const bx = W / 2 + off;
  // Where each name sits: the middle of the part of its ring that isn't shared.
  const inset = meet ? R * 0.46 : 0;
  const box = meet ? 92 : 80;

  // The whole name, never cut. Wrapped and shrunk to fit inside its ring; if it still won't fit,
  // it goes under the diagram with a line pointing back to its ring.
  const sides = [
    { c: a, x: ax, t: TONE[0], tx: ax - inset, edge: "start" as const, ox: 8 },
    { c: b, x: bx, t: TONE[1], tx: bx + inset, edge: "end" as const, ox: W - 8 },
  ].map((s) => ({ ...s, inside: fitLabel(s.c.name, box, 3) }));
  const outsideTop = cy + R + 30;
  const outside = sides.map((s) => (s.inside ? null : fitLabel(s.c.name, W / 2 - 18, 8, [14, 13, 12], true)));
  const outsideH = Math.max(0, ...outside.map((o) => (o ? o.lines.length * o.size * 1.25 : 0)));
  const H = outsideH ? outsideTop + outsideH + 4 : cy * 2;

  const label = `${a.name} and ${b.name}` + (sharedNames.length ? `, sharing ${sharedNames.length} ${sharedNames.length === 1 ? "person" : "people"}` : ", with no one in common yet") + (sharedRecipes ? ` and ${sharedRecipes} ${sharedRecipes === 1 ? "recipe" : "recipes"}` : "");
  const shown = sharedNames.slice(0, 3);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full max-w-md" role="group" aria-label={label}>
      {sides.map(({ c, x, t, tx, inside, edge, ox }, i) => {
        const out = outside[i];
        return (
          <a key={c.id} href={`#circle-${c.id}`} aria-label={c.name}>
            <circle cx={x} cy={cy} r={R} fill={t.fill} fillOpacity="0.1" stroke={t.stroke} strokeWidth="2" />
            {inside &&
              inside.lines.map((line, li) => (
                <text key={li} x={tx} y={cy + inside.size * 0.35 + (li - (inside.lines.length - 1) / 2) * inside.size * 1.2} textAnchor="middle" className="fill-ink font-serif" fontSize={inside.size} fontWeight="700">
                  {line}
                </text>
              ))}
            {out && (
              <>
                <circle cx={tx} cy={cy} r="4" fill={t.stroke} />
                <polyline points={`${tx},${cy} ${tx},${outsideTop - out.size - 4} ${edge === "start" ? ox + 4 : ox - 4},${outsideTop - out.size - 4}`} fill="none" stroke={t.stroke} strokeWidth="1.5" />
                {out.lines.map((line, li) => (
                  <text key={li} x={ox} y={outsideTop + li * out.size * 1.25} textAnchor={edge} className="fill-ink font-serif" fontSize={out.size} fontWeight="700">
                    {line}
                  </text>
                ))}
              </>
            )}
          </a>
        );
      })}
      {shown.map((n, i) => (
        <g key={n + i} aria-hidden="true">
          <circle cx={W / 2 - (shown.length - 1) * 11 + i * 22} cy={cy - 14} r="15" className="fill-herb" stroke="var(--color-butter)" strokeWidth="3" />
          <text x={W / 2 - (shown.length - 1) * 11 + i * 22} y={cy - 9} textAnchor="middle" fontSize="13" fontWeight="600" fill="#fff">
            {initials(n)}
          </text>
        </g>
      ))}
      {sharedRecipes > 0 && (
        <text x={W / 2} y={cy + 26} textAnchor="middle" className="fill-ink" fontSize="12" fontWeight="600" aria-hidden="true">
          {sharedRecipes} {sharedRecipes === 1 ? "recipe" : "recipes"}
        </text>
      )}
    </svg>
  );
}

/** Three or more circles: groups drawn as flowers of overlapping rings, loners in a row of small rings. */
export function GroupedCircleMap({ grouping, circles }: { grouping: Grouping; circles: MapCircle[] }) {
  const layout = layoutMap(grouping, circles);
  const names = new Map(circles.map((c) => [c.id, c.name]));
  const summary =
    `Your ${circles.length} circles` +
    (grouping.groups.length ? ` in ${grouping.groups.length} ${grouping.groups.length === 1 ? "group" : "groups"} of circles that share people` : "") +
    (grouping.alone.length ? `, ${grouping.alone.length} on their own` : "");
  return (
    <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="mx-auto block w-full max-w-md" role="group" aria-label={summary}>
      {layout.rings.map((r) => {
        const t = toneOf(r.tone);
        return (
          <a key={r.id} href={`#circle-${r.id}`} aria-label={names.get(r.id)}>
            <circle cx={r.cx} cy={r.cy} r={r.r} fill={r.tone < 0 ? "var(--color-card)" : t.fill} fillOpacity={r.tone < 0 ? 1 : 0.09} stroke={t.stroke} strokeWidth={r.tone < 0 ? 1.5 : 1.75} />
          </a>
        );
      })}
      {layout.rings.map((r) => (
        <text key={r.id} x={r.lx} y={r.ly + 5} textAnchor="middle" className="pointer-events-none fill-ink font-serif" fontSize="14" fontWeight="700" aria-hidden="true">
          {r.label}
        </text>
      ))}
      {layout.pills.map((p, i) => {
        const w = p.text.length * 7.2 + 22;
        return (
          <g key={i} className="pointer-events-none" aria-hidden="true">
            <rect x={p.x - w / 2} y={p.y - 11} width={w} height="22" rx="11" fill="var(--color-card)" stroke={toneOf(p.tone).stroke} />
            <text x={p.x} y={p.y + 4} textAnchor="middle" className="fill-ink" fontSize="12" fontWeight="600">
              {p.text}
            </text>
          </g>
        );
      })}
      {layout.aloneCaption && (
        <text x={layout.aloneCaption.x} y={layout.aloneCaption.y} textAnchor="middle" className="fill-ink-soft" fontSize="12" aria-hidden="true">
          On their own
        </text>
      )}
    </svg>
  );
}
