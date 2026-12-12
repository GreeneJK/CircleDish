import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { foodIsCover } from "@/lib/cover";
import { loadRecipe } from "@/lib/recipe-data";
import { myCircles } from "@/lib/queries";
import { ingredientsToText, stepsToText } from "@/lib/recipe";
import { RecipeEditor } from "@/components/RecipeEditor";
import { deleteRecipe } from "../../actions";

export const metadata: Metadata = { title: "Edit recipe" };

export default async function EditRecipePage({ params, searchParams }: PageProps<"/recipes/[id]/edit">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, userId } = await requireMember(`/recipes/${id}/edit`);
  const data = await loadRecipe(supabase, id, userId);
  if (!data || !data.canEdit) notFound();
  const { recipe } = data;
  const circles = await myCircles(supabase, userId);
  const back = typeof sp.circle === "string" ? sp.circle : undefined;

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/recipes/${id}${back ? `?circle=${back}` : ""}`} className="text-sm text-ink-soft">← {recipe.title}</Link>
        <h1 className="mt-1 text-3xl font-semibold">Edit recipe</h1>
        {!data.isAuthor && (
          <p className="mt-2 rounded-xl bg-butter-soft px-4 py-3">
            {recipe.author_name || "The person who added this"} is no longer in this circle, so as an owner or admin you can look after this recipe.
          </p>
        )}
      </div>
      <RecipeEditor
        userId={userId}
        recipeId={id}
        backCircle={back}
        isAuthor={data.isAuthor}
        visibilityLocked={recipe.visibility !== "private"}
        circles={circles}
        selectedCircles={data.circles.map((c) => c.id)}
        originals={data.originals.map((p) => ({ id: p.id, path: p.storage_path, url: p.url }))}
        foods={data.foods.map((p) => ({ id: p.id, path: p.storage_path, url: p.url }))}
        initialFoodCover={foodIsCover([...data.originals, ...data.foods].sort((a, b) => a.position - b.position))}
        initial={{
          title: recipe.title,
          summary: recipe.summary ?? "",
          credit_name: recipe.credit_name ?? "",
          credit_note: recipe.credit_note ?? "",
          origin_story: recipe.origin_story ?? "",
          servings: recipe.servings ?? "",
          prep_minutes: recipe.prep_minutes?.toString() ?? "",
          cook_minutes: recipe.cook_minutes?.toString() ?? "",
          ingredients_text: ingredientsToText(data.ingredients),
          steps_text: stepsToText(data.steps),
          tags: recipe.tags.join(", "),
          notes: recipe.notes ?? "",
          visibility: recipe.visibility === "private" ? "private" : "shareable",
        }}
      />
      {data.isAuthor && (
        <section className="panel space-y-3 border-tomato/40">
          <h2 className="text-xl font-semibold text-tomato">Delete recipe</h2>
          <p className="text-ink-soft">This removes the recipe from every circle it&apos;s in, with its comments and photos.</p>
          <form action={deleteRecipe} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="recipe_id" value={id} />
            <label className="flex items-center gap-2">
              <input type="checkbox" name="confirm" value="yes" className="size-5 accent-tomato" required />
              Yes, delete it everywhere
            </label>
            <button className="btn bg-tomato text-white">Delete</button>
          </form>
          {sp.confirmDelete && <p className="text-tomato">Tick the box to confirm.</p>}
        </section>
      )}
    </div>
  );
}
