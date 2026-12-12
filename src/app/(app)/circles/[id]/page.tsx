import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { coverPhotos } from "@/lib/photos";
import { bringableRecipes } from "@/lib/queries";
import { RecipeCard } from "@/components/RecipeCard";
import { FromFilter } from "@/components/FromFilter";
import { countLabels } from "@/lib/labels";

/** Past this many "from" names, the chips become one dropdown. */
const MAX_FROM_CHIPS = 4;

export const metadata: Metadata = { title: "Circle" };

export default async function CirclePage({ params, searchParams }: PageProps<"/circles/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const askedTag = typeof sp.tag === "string" ? sp.tag : undefined;
  const credit = typeof sp.from === "string" ? sp.from : undefined;
  const { supabase, userId } = await requireMember(`/circles/${id}`);

  const [{ data: circle }, { data: hiddenRows }] = await Promise.all([
    supabase.from("circles").select("*").eq("id", id).maybeSingle(),
    supabase.from("circle_hidden_tags").select("tag").eq("circle_id", id),
  ]);
  if (!circle) notFound();
  const hidden = new Set((hiddenRows ?? []).map((h) => h.tag));
  // A label the owner removed no longer filters (old links just show everything).
  const tag = askedTag && !hidden.has(askedTag) ? askedTag : undefined;

  const [{ data: recipes }, { data: members }, { data: all }, bringable] = await Promise.all([
    supabase.rpc("search_circle_recipes", { p_circle: id, p_query: q || undefined, p_tag: tag, p_credit: credit }),
    supabase.from("circle_members").select("role, user_id, profiles(display_name)").eq("circle_id", id).order("joined_at"),
    supabase.from("recipe_circles").select("recipes(tags, credit_name)").eq("circle_id", id),
    bringableRecipes(supabase, userId, id),
  ]);
  const nothingToBring = bringable.length === 0;
  const noBringReason = "Nothing to bring yet. Your own recipes from other circles, and Shareable ones others added there, show up here.";

  const list = recipes ?? [];
  const covers = await coverPhotos(supabase, list.map((r) => r.id));
  const myRole = members?.find((m) => m.user_id === userId)?.role;
  const canInvite = myRole === "owner" || myRole === "admin" || circle.members_can_invite;

  const labels = countLabels((all ?? []).map((row) => row.recipes?.tags), hidden);
  const credits = new Map<string, number>();
  for (const row of all ?? []) {
    if (row.recipes?.credit_name) credits.set(row.recipes.credit_name, (credits.get(row.recipes.credit_name) ?? 0) + 1);
  }
  const creditNames = [...credits.keys()].sort();
  const filtering = Boolean(q || tag || credit);
  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: q || undefined, tag, from: credit, ...extra })) if (v) p.set(k, v);
    const s = p.toString();
    return `/circles/${id}${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold md:text-4xl">{circle.name}</h1>
          {circle.description && <p className="mt-1 text-ink-soft">{circle.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/recipes/new?circle=${id}`} className="btn-primary">Add a recipe</Link>
          {canInvite && <Link href={`/circles/${id}/invite`} className="btn-secondary">Invite</Link>}
          <Link href={`/circles/${id}/settings`} className="btn-quiet">Settings</Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_16rem] lg:grid-rows-[auto_1fr] lg:gap-x-8">
        {/* Search and label filters: above the recipes on smaller screens, top of the right rail on large ones. */}
        <div className="space-y-4 lg:col-start-2 lg:row-start-1">
          <h2 className="hidden text-lg font-semibold lg:block">Find a recipe</h2>
          <form className="flex gap-2 lg:flex-col" role="search">
            <label htmlFor="q" className="sr-only">Search recipes</label>
            <input id="q" name="q" defaultValue={q} className="field" placeholder="Search by name, ingredient or who it's from" />
            {tag && <input type="hidden" name="tag" value={tag} />}
            {credit && <input type="hidden" name="from" value={credit} />}
            <button className="btn-secondary lg:self-start">Search</button>
          </form>
          {(credits.size > 0 || labels.length > 0) && (
            <div className="flex flex-wrap gap-2">
              {creditNames.length > MAX_FROM_CHIPS ? (
                <FromFilter
                  names={creditNames}
                  current={credit}
                  hrefFor={Object.fromEntries([["", qs({ from: undefined })], ...creditNames.map((c) => [c, qs({ from: c })])])}
                />
              ) : (
                creditNames.map((c) => (
                  <Link key={`c-${c}`} href={qs({ from: credit === c ? undefined : c })} className={`chip ${credit === c ? "chip-on" : ""}`}>
                    from {c}
                  </Link>
                ))
              )}
              {labels.map(({ tag: t }) => (
                <Link key={`t-${t}`} href={qs({ tag: tag === t ? undefined : t })} className={`chip ${tag === t ? "chip-on" : ""}`}>
                  #{t}
                </Link>
              ))}
              {filtering && <Link href={`/circles/${id}`} className="chip">Clear</Link>}
            </div>
          )}
        </div>

        <section aria-label="Recipes" className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {list.length ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((r) => (
                <RecipeCard
                  key={r.id}
                  href={`/recipes/${r.id}?circle=${id}`}
                  recipe={{ ...r, photoUrl: covers[r.id]?.url, isOriginal: covers[r.id]?.isOriginal }}
                />
              ))}
            </div>
          ) : filtering ? (
            <p className="panel text-ink-soft">No recipes match. Try a different word.</p>
          ) : (
            <div className="panel space-y-3 text-center">
              <p className="font-serif text-2xl">This circle&apos;s table is set and waiting.</p>
              <p className="text-ink-soft">Add the first recipe, or take a pic of a recipe card.</p>
              <div className="mx-auto flex max-w-sm flex-col gap-2">
                <Link href={`/recipes/new?circle=${id}&mode=snap`} className="btn-primary w-full">Take a pic of a recipe card</Link>
                {nothingToBring ? (
                  <>
                    <button type="button" className="btn-secondary w-full" disabled aria-describedby="no-bring">Bring recipes you already have</button>
                    <p id="no-bring" className="text-sm text-ink-soft">{noBringReason}</p>
                  </>
                ) : (
                  <Link href={`/circles/${id}/bring`} className="btn-secondary w-full">Bring recipes you already have</Link>
                )}
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-3 lg:col-start-2 lg:row-start-2 lg:self-start lg:border-t lg:border-line lg:pt-6">
          <h2 className="text-lg font-semibold">Around the table</h2>
          <ul className="space-y-1">
            {(members ?? []).map((m) => (
              <li key={m.user_id} className="flex items-center justify-between gap-2">
                <span>{m.profiles?.display_name || "New member"}</span>
                <span className="text-sm text-ink-soft">{m.role}</span>
              </li>
            ))}
          </ul>
          {nothingToBring ? (
            <p className="text-sm text-ink-soft">
              <span className="block font-semibold">Bring recipes from your other circles</span>
              {noBringReason}
            </p>
          ) : (
            <Link href={`/circles/${id}/bring`} className="block text-sm text-tomato underline">
              Bring recipes from your other circles ({bringable.length})
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
