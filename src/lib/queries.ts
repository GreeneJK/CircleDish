import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { labelCircles, toCircleInfo } from "@/lib/circles";

/** Recipes the user may bring into a circle: their own, plus published Shareable ones they can see. */
export async function bringableRecipes(supabase: SupabaseClient<Database>, userId: string, excludeCircle?: string) {
  const { data } = await supabase
    .from("recipes")
    .select("id, title, credit_name, author_name, author_id, visibility, status, recipe_circles(circle_id)")
    .order("title");
  return (data ?? [])
    .filter((r) => r.author_id === userId || (r.visibility !== "private" && r.status === "published"))
    .filter((r) => !excludeCircle || !r.recipe_circles.some((rc) => rc.circle_id === excludeCircle))
    .map((r) => ({ id: r.id, title: r.title, credit_name: r.credit_name, author_name: r.author_name, mine: r.author_id === userId }));
}

/** The user's circles, oldest membership first, each labelled so same-named circles can be told apart. */
export async function myCircles(supabase: SupabaseClient<Database>, userId: string) {
  const { data } = await supabase
    .from("circle_members")
    .select("role, circles(id, name, created_at, circle_members(user_id, role, profiles(display_name)))")
    .eq("user_id", userId)
    .order("joined_at");
  const rows = (data ?? []).filter((m) => m.circles);
  const labelled = labelCircles(rows.map((m) => toCircleInfo(m.circles!)), userId);
  return labelled.map((c, i) => ({ ...c, role: rows[i].role }));
}
