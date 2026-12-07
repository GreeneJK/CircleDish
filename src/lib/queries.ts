import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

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

export async function myCircles(supabase: SupabaseClient<Database>, userId: string) {
  const { data } = await supabase
    .from("circle_members")
    .select("role, circles(id, name)")
    .eq("user_id", userId)
    .order("joined_at");
  return (data ?? []).filter((m) => m.circles).map((m) => ({ id: m.circles!.id, name: m.circles!.name, role: m.role }));
}
