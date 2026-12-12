import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { signPaths } from "@/lib/media";
import { pickCover } from "@/lib/cover";

/**
 * Cover photo per recipe: the first photo by position that isn't a PDF. Saving a recipe puts food photos first
 * unless the person chose to keep the original card as the main picture.
 */
export async function coverPhotos(supabase: SupabaseClient<Database>, recipeIds: string[]) {
  const out: Record<string, { url: string; isOriginal: boolean }> = {};
  if (!recipeIds.length) return out;
  const { data } = await supabase
    .from("recipe_photos")
    .select("recipe_id, storage_path, kind, position")
    .in("recipe_id", recipeIds)
    .is("circle_id", null)
    .order("position");
  const byRecipe: Record<string, NonNullable<typeof data>> = {};
  for (const p of data ?? []) (byRecipe[p.recipe_id] ??= []).push(p);
  const pick: Record<string, { path: string; isOriginal: boolean }> = {};
  for (const [id, photos] of Object.entries(byRecipe)) {
    const cover = pickCover(photos);
    if (cover) pick[id] = { path: cover.storage_path, isOriginal: cover.kind === "original" };
  }
  const urls = await signPaths(supabase, Object.values(pick).map((p) => p.path));
  for (const [id, p] of Object.entries(pick)) if (urls[p.path]) out[id] = { url: urls[p.path], isOriginal: p.isOriginal };
  return out;
}
