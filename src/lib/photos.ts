import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { signPaths } from "@/lib/media";
import { isPdfPath } from "@/lib/files";

/** Cover photo per recipe: first food photo, else the original card (PDF originals can't be a cover). */
export async function coverPhotos(supabase: SupabaseClient<Database>, recipeIds: string[]) {
  const out: Record<string, { url: string; isOriginal: boolean }> = {};
  if (!recipeIds.length) return out;
  const { data } = await supabase
    .from("recipe_photos")
    .select("recipe_id, storage_path, kind, position")
    .in("recipe_id", recipeIds)
    .is("circle_id", null)
    .order("position");
  const pick: Record<string, { path: string; isOriginal: boolean }> = {};
  for (const p of data ?? []) {
    if (isPdfPath(p.storage_path)) continue;
    const cur = pick[p.recipe_id];
    if (!cur || (cur.isOriginal && p.kind === "food")) pick[p.recipe_id] = { path: p.storage_path, isOriginal: p.kind === "original" };
  }
  const urls = await signPaths(supabase, Object.values(pick).map((p) => p.path));
  for (const [id, p] of Object.entries(pick)) if (urls[p.path]) out[id] = { url: urls[p.path], isOriginal: p.isOriginal };
  return out;
}
