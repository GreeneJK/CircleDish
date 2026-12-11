import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { asIngredientSections, asStepSections } from "@/lib/recipe";
import { signPaths } from "@/lib/media";
import { myCircles } from "@/lib/queries";

/** Everything the recipe, cook and print pages need. Null when the viewer can't see it. */
export async function loadRecipe(supabase: SupabaseClient<Database>, id: string, userId: string) {
  const { data: recipe } = await supabase.from("recipes").select("*").eq("id", id).maybeSingle();
  if (!recipe) return null;

  const [{ data: shared }, { data: photos }, { data: memberships }, mine, { data: origin }] = await Promise.all([
    supabase.from("recipe_circles").select("circle_id, added_by, circles(id, name)").eq("recipe_id", id),
    supabase.from("recipe_photos").select("*").eq("recipe_id", id).is("circle_id", null).order("position"),
    supabase.from("circle_members").select("circle_id, user_id, role"),
    myCircles(supabase, userId),
    supabase.rpc("recipe_origin", { p_recipe: id }),
  ]);
  const labels = new Map(mine.map((c) => [c.id, c]));

  const myCircleIds = new Set((memberships ?? []).filter((m) => m.user_id === userId).map((m) => m.circle_id));
  const circles = (shared ?? [])
    .filter((s) => s.circles && myCircleIds.has(s.circle_id))
    .map((s) => ({ id: s.circles!.id, name: s.circles!.name, detail: labels.get(s.circle_id)?.detail ?? "", addedBy: s.added_by }));
  const first = origin?.[0];
  // Where the recipe was first shared, with the viewer's own label for it when they're in that circle too.
  const originCircle = first
    ? {
        id: first.circle_id,
        name: first.circle_name,
        detail: labels.get(first.circle_id)?.detail || (first.owner_name ? `${first.owner_name}'s circle` : ""),
      }
    : null;

  const isAuthor = recipe.author_id === userId;
  const recipeCircleIds = new Set((shared ?? []).map((s) => s.circle_id));
  const adminSomewhere = (memberships ?? []).some(
    (m) => m.user_id === userId && recipeCircleIds.has(m.circle_id) && (m.role === "owner" || m.role === "admin"),
  );
  const authorStillHere =
    recipe.author_id !== null && (memberships ?? []).some((m) => m.user_id === recipe.author_id && recipeCircleIds.has(m.circle_id));
  const canEdit = isAuthor || (adminSomewhere && !authorStillHere);

  const urls = await signPaths(supabase, (photos ?? []).map((p) => p.storage_path));
  const withUrls = (photos ?? []).map((p) => ({ ...p, url: urls[p.storage_path] })).filter((p) => p.url);

  return {
    recipe,
    ingredients: asIngredientSections(recipe.ingredients),
    steps: asStepSections(recipe.steps),
    circles,
    originCircle,
    originals: withUrls.filter((p) => p.kind === "original"),
    foods: withUrls.filter((p) => p.kind === "food"),
    isAuthor,
    canEdit,
    adminCircles: (memberships ?? [])
      .filter((m) => m.user_id === userId && recipeCircleIds.has(m.circle_id) && (m.role === "owner" || m.role === "admin"))
      .map((m) => m.circle_id),
  };
}
