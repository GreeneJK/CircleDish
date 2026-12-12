import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { myCircles } from "@/lib/queries";
import { groupCircles, MAX_DRAWN, monogram, sharedPeople, sharedRecipeIds, type MapCircle } from "@/lib/circle-map";
import { GroupedCircleMap, TwoCircleMap, toneOf } from "@/components/CircleMap";

export const metadata: Metadata = { title: "Your circles" };

type HomeCircle = Awaited<ReturnType<typeof myCircles>>[number] & { description: string | null; recipeIds: string[] };

function plural(n: number, one: string, many = one + "s") {
  return `${n} ${n === 1 ? one : many}`;
}

function CircleCard({ circle, tone, compact }: { circle: HomeCircle; tone?: number; compact?: boolean }) {
  const recipes = circle.recipeIds.length;
  const members = circle.members.length;
  const t = tone === undefined ? null : toneOf(tone);
  return (
    <Link id={`circle-${circle.id}`} href={`/circles/${circle.id}`} className="panel flex scroll-mt-24 items-start gap-4 transition hover:border-tomato">
      {t && (
        <span aria-hidden="true" className="mt-1 inline-flex size-11 flex-none items-center justify-center rounded-full border-2 bg-card font-serif text-sm font-bold" style={{ borderColor: t.stroke }}>
          {monogram(circle.name)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block font-serif font-semibold ${compact ? "text-xl" : "text-2xl"}`}>{circle.name}</span>
        {!compact && circle.description && <span className="mt-1 line-clamp-2 block text-ink-soft">{circle.description}</span>}
        {circle.detail && <span className="mt-1 block text-sm text-ink">{circle.detail}</span>}
        <span className="mt-1 block text-sm text-ink-soft">
          {plural(recipes, "recipe")} · {plural(members, "person", "people")}
          {circle.role !== "member" && <span className="ml-2 rounded-full bg-butter-soft px-2 py-0.5 text-ink">{circle.role}</span>}
        </span>
      </span>
    </Link>
  );
}

const NewCircle = () => (
  <Link href="/circles/new" className="flex min-h-24 items-center justify-center rounded-2xl border-2 border-dashed border-line p-5 text-lg font-semibold text-tomato hover:border-tomato">
    + Start a new circle
  </Link>
);

export default async function HomePage() {
  const { supabase, profile, userId } = await requireMember("/home");
  const [labelled, { data: extra }] = await Promise.all([
    myCircles(supabase, userId),
    supabase.from("circles").select("id, description, recipe_circles(recipe_id)"),
  ]);
  const more = new Map((extra ?? []).map((c) => [c.id, c]));
  const circles: HomeCircle[] = labelled.map((c) => ({
    ...c,
    description: more.get(c.id)?.description ?? null,
    recipeIds: (more.get(c.id)?.recipe_circles ?? []).map((rc) => rc.recipe_id),
  }));
  const mapCircles: MapCircle[] = circles.map((c) => ({ id: c.id, name: c.name, memberIds: c.members.map((m) => m.user_id), recipeIds: c.recipeIds }));
  const byId = new Map(circles.map((c) => [c.id, c]));

  // None or one circle: the simple list.
  if (circles.length < 2) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-semibold">Hi, {profile.display_name}</h1>
          <p className="mt-1 text-ink-soft">{circles.length ? "Pick a circle to see what's cooking." : "Start a circle for your family, or ask someone to send you an invite link."}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {circles.map((c) => (
            <CircleCard key={c.id} circle={c} />
          ))}
          <NewCircle />
        </div>
      </div>
    );
  }

  // Two circles: a Venn with what they share.
  if (circles.length === 2) {
    const [a, b] = mapCircles;
    const shared = sharedPeople(a, b, userId);
    const names = new Map(circles.flatMap((c) => c.members.map((m) => [m.user_id, m.name || "A new member"] as const)));
    const sharedNames = shared.map((id) => names.get(id) ?? "A new member");
    const recipeIds = sharedRecipeIds(a, b);
    const { data: sharedTitles } = recipeIds.length
      ? await supabase.from("recipes").select("id, title").in("id", recipeIds.slice(0, 4)).order("title")
      : { data: [] as { id: string; title: string }[] };
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold">Hi, {profile.display_name}</h1>
          <p className="mt-1 text-ink-soft">{shared.length || recipeIds.length ? "Here is where your two circles meet." : "Your two circles don't share anyone yet."}</p>
        </div>
        <TwoCircleMap a={a} b={b} sharedNames={sharedNames} sharedRecipes={recipeIds.length} />
        {(shared.length > 0 || recipeIds.length > 0) && (
          <section className="panel space-y-3" aria-labelledby="in-both">
            <h2 id="in-both" className="font-sans text-sm font-semibold uppercase tracking-wider text-ink-soft">In both circles</h2>
            {shared.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {sharedNames.map((n, i) => (
                  <li key={n + i} className="chip">{n}</li>
                ))}
              </ul>
            )}
            {recipeIds.length > 0 && (
              <>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {(sharedTitles ?? []).map((r) => (
                    <li key={r.id}>
                      <Link href={`/recipes/${r.id}`} className="block rounded-xl bg-butter-soft px-3 py-2 font-semibold text-ink hover:underline">{r.title}</Link>
                    </li>
                  ))}
                </ul>
                {recipeIds.length > 4 && <p className="text-sm text-ink-soft">and {plural(recipeIds.length - 4, "more recipe")} in both</p>}
              </>
            )}
          </section>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {circles.map((c, i) => (
            <CircleCard key={c.id} circle={c} tone={i} />
          ))}
          <NewCircle />
        </div>
      </div>
    );
  }

  // Three or more: grouped by the people they share.
  const grouping = groupCircles(mapCircles, userId);
  const g = grouping.groups.length;
  const sub = g
    ? `${circles.length} circles in ${plural(g, "group")}. Overlaps are people you share.`
    : `${circles.length} circles. None of them share people yet.`;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Hi, {profile.display_name}</h1>
        <p className="mt-1 text-ink-soft">{sub}</p>
      </div>
      {circles.length <= MAX_DRAWN && <GroupedCircleMap grouping={grouping} circles={mapCircles} />}
      {grouping.groups.map((group, gi) => {
        const lead = byId.get(group.circleIds[0])!;
        return (
          <section key={lead.id} className="space-y-3" aria-labelledby={`group-${gi}`}>
            <div>
              <h2 id={`group-${gi}`} className="text-xl font-semibold">Around {lead.name}</h2>
              <p className="text-sm text-ink-soft">
                {plural(group.circleIds.length, "circle")} · {plural(group.people, "person", "people")}
                {group.sharedRecipes > 0 && ` · ${plural(group.sharedRecipes, "recipe")} in more than one`}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {group.circleIds.map((id) => (
                <CircleCard key={id} circle={byId.get(id)!} tone={gi} compact />
              ))}
            </div>
          </section>
        );
      })}
      {grouping.alone.length > 0 && (
        <section className="space-y-3" aria-labelledby="group-alone">
          <h2 id="group-alone" className="text-xl font-semibold">{g ? "On their own" : "Your circles"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {grouping.alone.map((id) => (
              <CircleCard key={id} circle={byId.get(id)!} tone={-1} compact />
            ))}
          </div>
        </section>
      )}
      <NewCircle />
    </div>
  );
}
