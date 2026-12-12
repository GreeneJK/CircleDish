// Overlapping-rings map of the viewer's circles. Server-rendered SVG; every ring links to its card below.
// Spec: docs/circle-map.md
import { layoutMap, monogram, type Grouping, type MapCircle } from "@/lib/circle-map";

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
  const H = 230;
  const R = 108;
  const off = sharedNames.length || sharedRecipes ? 56 : 112;
  const cy = H / 2;
  const ax = W / 2 - off;
  const bx = W / 2 + off;
  const label = `${a.name} and ${b.name}` + (sharedNames.length ? `, sharing ${sharedNames.length} ${sharedNames.length === 1 ? "person" : "people"}` : ", with no one in common yet") + (sharedRecipes ? ` and ${sharedRecipes} ${sharedRecipes === 1 ? "recipe" : "recipes"}` : "");
  const shown = sharedNames.slice(0, 3);
  const side = (name: string, x: number) => {
    const words = name.split(/\s+/).filter(Boolean).slice(0, 2);
    if (!words.length) words.push(monogram(name));
    return words.map((w, i) => (
      <text key={i} x={x} y={cy - 8 + i * 20 - (words.length - 1) * 10} textAnchor="middle" className="fill-ink font-serif" fontSize="17" fontWeight="700">
        {w.length > 9 ? w.slice(0, 8) + "…" : w}
      </text>
    ));
  };
  const sideX = off === 112 ? 0 : R * 0.52;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block w-full max-w-md" role="group" aria-label={label}>
      {[
        { c: a, x: ax, t: TONE[0], tx: ax - sideX },
        { c: b, x: bx, t: TONE[1], tx: bx + sideX },
      ].map(({ c, x, t, tx }) => (
        <a key={c.id} href={`#circle-${c.id}`} aria-label={c.name}>
          <circle cx={x} cy={cy} r={off === 112 ? R * 0.5 : R} fill={t.fill} fillOpacity="0.1" stroke={t.stroke} strokeWidth="2" />
          {side(c.name, tx)}
        </a>
      ))}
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
