import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { loadRecipe } from "@/lib/recipe-data";
import { signPaths } from "@/lib/media";
import { isPdfPath } from "@/lib/files";
import { PdfTile } from "@/components/PhotoPicker";
import { formatMinutes } from "@/lib/recipe";
import { visibleTags } from "@/lib/labels";
import { removeRecipeFromCircle } from "../../circles/actions";
import { deleteComment } from "../actions";
import { CommentForm } from "./CommentForm";
import { LocalDate } from "@/components/LocalDate";
import { Lightbox } from "@/components/Lightbox";

export const metadata: Metadata = { title: "Recipe" };

const KIND_LABEL = { comment: null, made_it: "Made it", story: "Story" } as const;

export default async function RecipePage({ params, searchParams }: PageProps<"/recipes/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, userId } = await requireMember(`/recipes/${id}`);
  const data = await loadRecipe(supabase, id, userId);
  if (!data) notFound();
  const { recipe, ingredients, steps, circles, originCircle, originals, foods, canEdit, adminCircles } = data;

  const circleId = typeof sp.circle === "string" && circles.some((c) => c.id === sp.circle) ? sp.circle : circles[0]?.id;
  const circle = circles.find((c) => c.id === circleId);

  const [{ data: comments }, { data: circlePhotos }, { data: hiddenRows }] = circleId
    ? await Promise.all([
        supabase.from("recipe_comments").select("*").eq("recipe_id", id).eq("circle_id", circleId).order("created_at"),
        supabase.from("recipe_photos").select("*").eq("recipe_id", id).eq("circle_id", circleId).order("created_at"),
        supabase.from("circle_hidden_tags").select("tag").eq("circle_id", circleId),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const tags = visibleTags(recipe.tags, new Set((hiddenRows ?? []).map((h) => h.tag)));
  const urls = await signPaths(supabase, [...(comments ?? []).map((c) => c.photo_path), ...(circlePhotos ?? []).map((p) => p.storage_path)]);
  const madeItCount = (comments ?? []).filter((c) => c.kind === "made_it").length;
  const q = circleId ? `?circle=${circleId}` : "";
  const times = [
    recipe.servings && `Serves ${recipe.servings}`,
    formatMinutes(recipe.prep_minutes) && `Prep ${formatMinutes(recipe.prep_minutes)}`,
    formatMinutes(recipe.cook_minutes) && `Cook ${formatMinutes(recipe.cook_minutes)}`,
  ].filter(Boolean);

  return (
    <article className="space-y-8">
      <header className="space-y-3">
        {circle && <Link href={`/circles/${circle.id}`} className="no-print text-sm text-ink-soft">← {circle.name}</Link>}
        {recipe.credit_name && (
          <p className="credit">
            from {recipe.credit_name}
            {recipe.credit_note && <span className="text-xl text-ink-soft">, {recipe.credit_note}</span>}
          </p>
        )}
        <h1 className="text-4xl font-semibold md:text-5xl">{recipe.title}</h1>
        {recipe.summary && <p className="text-lg text-ink-soft">{recipe.summary}</p>}
        <p className="text-sm text-ink-soft">
          Added by {recipe.author_name || "a former member"}
          {originCircle && circleId && originCircle.id !== circleId && (
            <>
              {" · Originally shared in "}
              <span className="font-semibold">{originCircle.name}</span>
              {originCircle.detail && ` (${originCircle.detail})`}
            </>
          )}
          {recipe.status === "draft" && " · Draft"}
          {recipe.visibility === "private" && " · Private to its circles"}
          {madeItCount > 0 && ` · Made ${madeItCount} ${madeItCount === 1 ? "time" : "times"} in this circle`}
        </p>
        {times.length > 0 && <p className="font-semibold">{times.join(" · ")}</p>}
        <div className="no-print flex flex-wrap gap-2 pt-2">
          <Link href={`/recipes/${id}/cook${q}`} className="btn-primary">Cook</Link>
          <Link href={`/recipes/${id}/print`} className="btn-secondary">Print</Link>
          {canEdit && <Link href={`/recipes/${id}/edit${q}`} className="btn-secondary">Edit</Link>}
          {circleId && adminCircles.includes(circleId) && !data.isAuthor && (
            <form action={removeRecipeFromCircle}>
              <input type="hidden" name="circle_id" value={circleId} />
              <input type="hidden" name="recipe_id" value={id} />
              <button className="btn-quiet text-tomato">Remove from this circle</button>
            </form>
          )}
        </div>
      </header>

      <div className={`grid gap-8 ${originals.length ? "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]" : ""}`}>
        <div className="space-y-8">
          {foods.length > 0 && (
            <div className="flex snap-x gap-3 overflow-x-auto">
              {foods.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.id} src={p.url} alt={p.caption ?? `${recipe.title}`} className="h-64 snap-start rounded-2xl object-cover" />
              ))}
            </div>
          )}
          <section className="panel">
            <h2 className="mb-3 text-2xl font-semibold">Ingredients</h2>
            {ingredients.length ? (
              ingredients.map((s, i) => (
                <div key={i} className="mb-4 last:mb-0">
                  {s.title && <h3 className="mb-1 font-sans text-sm font-semibold tracking-wide text-herb uppercase">{s.title}</h3>}
                  <ul className="space-y-1.5">
                    {s.items.map((it, j) => (
                      <li key={j} className="border-b border-dashed border-line pb-1.5 last:border-0">
                        {(it.qty || it.unit) && <strong>{[it.qty, it.unit].filter(Boolean).join(" ")} </strong>}
                        {it.item}
                        {it.note && <span className="text-ink-soft">, {it.note}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p className="text-ink-soft">No ingredients listed yet.</p>
            )}
          </section>
          <section className="panel">
            <h2 className="mb-3 text-2xl font-semibold">Steps</h2>
            {steps.length ? (
              steps.map((s, i) => (
                <div key={i} className="mb-5 last:mb-0">
                  {s.title && <h3 className="mb-2 font-sans text-sm font-semibold tracking-wide text-herb uppercase">{s.title}</h3>}
                  <ol className="list-decimal space-y-3 pl-6 marker:font-semibold marker:text-tomato">
                    {s.steps.map((st, j) => (
                      <li key={j}>{st}</li>
                    ))}
                  </ol>
                </div>
              ))
            ) : (
              <p className="text-ink-soft">No steps written yet.</p>
            )}
          </section>
          {recipe.notes && (
            <section className="rounded-2xl bg-butter-soft p-5">
              <h2 className="mb-1 text-lg font-semibold">Notes</h2>
              <p className="whitespace-pre-line">{recipe.notes}</p>
            </section>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <Link key={t} href={circleId ? `/circles/${circleId}?tag=${encodeURIComponent(t)}` : "#"} className="chip">#{t}</Link>
              ))}
            </div>
          )}
        </div>

        {(originals.length > 0 || recipe.origin_story) && (
          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            {originals.length > 0 && (
              <div className="rounded-2xl border border-line bg-butter-soft p-3">
                <p className="mb-2 px-1 text-sm font-semibold">The original</p>
                <div className="space-y-3">
                  {originals.map((p) =>
                    isPdfPath(p.storage_path) ? (
                      <div key={p.id} className="space-y-2">
                        <object data={p.url} type="application/pdf" aria-label="Original recipe PDF" className="hidden h-[36rem] w-full rounded-lg bg-card sm:block" />
                        <PdfTile url={p.url} name="Open the original PDF" className="h-24 w-full rounded-lg" />
                      </div>
                    ) : (
                      <Lightbox key={p.id} src={p.url} alt="Original recipe card" className="w-full rounded-lg" />
                    ),
                  )}
                </div>
              </div>
            )}
            {recipe.origin_story && (
              <div className="panel">
                <h2 className="mb-2 text-xl font-semibold">The story</h2>
                <p className="whitespace-pre-line">{recipe.origin_story}</p>
              </div>
            )}
          </aside>
        )}
      </div>

      {circle && (
        <section className="no-print space-y-4" aria-labelledby="table-talk">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="table-talk" className="text-2xl font-semibold">Around the table in {circle.name}</h2>
            {circles.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {circles.map((c) => (
                  <Link key={c.id} href={`/recipes/${id}?circle=${c.id}`} className={`chip ${c.id === circleId ? "chip-on" : ""}`} title={c.detail || undefined}>
                    {c.name}
                    {c.detail && <span className="ml-1 text-xs opacity-80">({c.detail})</span>}
                    {originCircle?.id === c.id && circles.length > 1 && <span className="ml-1 text-xs opacity-80">· original</span>}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <p className="text-sm text-ink-soft">Comments, stories and photos here are seen only by {circle.name}.</p>
          <ul className="space-y-3">
            {(comments ?? []).map((c) => (
              <li key={c.id} className={`panel ${c.kind === "made_it" ? "border-herb/40 bg-herb-soft/40" : ""}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-semibold">
                    {c.author_name || "A former member"}
                    {KIND_LABEL[c.kind] && <span className="ml-2 rounded-full bg-herb px-2 py-0.5 text-xs text-white">{KIND_LABEL[c.kind]}</span>}
                  </p>
                  <LocalDate iso={c.created_at} className="text-sm text-ink-soft" />
                </div>
                {c.body && <p className="mt-1 whitespace-pre-line">{c.body}</p>}
                {c.photo_path && urls[c.photo_path] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urls[c.photo_path]} alt="" className="mt-3 max-h-80 rounded-xl" />
                )}
                {(c.author_id === userId || adminCircles.includes(circle.id)) && (
                  <form action={deleteComment} className="mt-2">
                    <input type="hidden" name="comment_id" value={c.id} />
                    <input type="hidden" name="recipe_id" value={id} />
                    <button className="text-sm text-ink-soft underline">Delete</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <CommentForm recipeId={id} circleId={circle.id} userId={userId} />
        </section>
      )}
    </article>
  );
}
