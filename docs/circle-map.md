# Home: the circle map

Status: approved direction (concept B, "Overlapping circles"), Dec 2026.
Mock-ups: https://claude.ai/artifact/YJhgvSnGpH3qqfnbLfGNa3

## Why

People in Circle Dish often belong to several circles: family, in-laws, friends, a supper club. The home
screen used to be a plain list. Showing the circles as overlapping rings, grouped by the people they share,
turns the home screen into something worth looking at and shows people how their circles connect.

## What the viewer sees

| Circles | Home shows |
|---|---|
| 0 | Today's empty state: start a circle, or ask for an invite. |
| 1 | Today's single card plus "Start a new circle". |
| 2 | A Venn diagram of the two circles (below). |
| 3 to 12 | The grouped map, then the grouped list (below). |
| 13+ | The grouped list without the drawing, since the rings get too small to tap. |

### Two circles

- Two large rings, Tomato on the left and Herb on the right, labeled with up to two words of each name.
- If the circles share anyone: the rings overlap. The overlap shows the shared people's initials (up to 3)
  and "N recipes" when recipes sit in both circles.
- If they share no one and no recipes: two separate, smaller rings, with the subtitle "Your two circles
  don't share anyone yet."
- Below the drawing, an "In both circles" panel lists the shared people by name, then up to 4 shared
  recipes (each links to the recipe) and "and N more recipes in both".
- Then both circle cards, and "Start a new circle".

### Three or more circles

- Subtitle: "10 circles in 3 groups. Overlaps are people you share." (or "None of them share people yet.")
- **Groups** are drawn as rings arranged around a center point, each ring overlapping its neighbors. Each
  ring shows its two-letter monogram ("Rossi Family Kitchen" becomes RF). A pill in the middle names the
  group after the first word of its biggest circle ("Rossi").
- Each group gets its own color: Tomato, Herb, Butter, Ink, then the cycle repeats.
- **On their own**: circles that share no one with another circle sit together as small white rings,
  with the caption "On their own".
- Layout: groups go biggest first, in rows that fit a 340-wide phone canvas and scale up to `max-w-md` on
  larger screens.
- **Tapping a ring** jumps to that circle's card in the list below. The card's monogram badge has the
  same color as its group, so a ring and its card are easy to match.
- **The list** has one section per group, titled "Around Rossi Family Kitchen" with the line
  "5 circles · 31 people · 2 recipes in more than one". Then comes "On their own", then
  "Start a new circle".

## How groups are formed

Implemented in `src/lib/circle-map.ts` (pure functions, tested in `tests/circle-map.test.ts`).

1. Two circles are **linked** when they share at least *T* people. The viewer doesn't count, because
   they are in every circle.
2. A **group** is every circle you can reach through links (connected components, via union-find).
   A circle with no links is "on its own".
3. *T* starts at 1. If one group ends up holding more than 60% of the circles (and there are at least
   4 circles), *T* goes up by one and grouping runs again, up to 5. This stops one person who is in every
   circle (a spouse, say) from merging everything into one blob. If raising *T* would leave no groups at
   all, we keep the last result that had some.
4. Within a group, circles are ordered by member count, then recipe count, then name. The first one is
   the group's "lead" and gives the group its name.
5. A group's "people" counts each person once across all its circles, leaving out the viewer. Its
   "recipes in more than one" counts recipes that sit in two or more of its circles.

## Data

No schema changes. The home page already loads the viewer's circles with their members
(`myCircles`). It now also selects `recipe_circles(recipe_id)` per circle instead of a count, and in the
two-circle case it fetches the titles of up to 4 shared recipes. RLS already limits all of this to
circles the viewer belongs to.

## Accessibility

- Each ring is a real link (an SVG `<a>`) labeled with the circle's full name. Monograms and pills are
  `aria-hidden`.
- The SVG carries a summary label ("Your 10 circles in 2 groups of circles that share people, 2 on their
  own").
- The grouped list below the drawing holds the same information as text, so the drawing is never the only
  way to get it.

## Later (not in this build)

- Let people rename a group ("Family", "Friends"). This needs a stable group identity, because groups
  change as people join and leave.
- Highlight on tap: dim the other groups and show what the tapped circle shares, as in the mock-ups.
- "New this week" dots on rings.
- A people view: who sits at more than one of your tables.
