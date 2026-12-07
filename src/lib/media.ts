import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export const MEDIA_BUCKET = "recipe-media";

/** Signed URLs (1 hour) for private photos, keyed by storage path. */
export async function signPaths(supabase: SupabaseClient<Database>, paths: (string | null | undefined)[]) {
  const unique = Array.from(new Set(paths.filter((p): p is string => Boolean(p))));
  const out: Record<string, string> = {};
  if (!unique.length) return out;
  const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(unique, 60 * 60);
  for (const row of data ?? []) {
    if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  }
  return out;
}

/** A storage path is acceptable from a form only if it sits in the caller's own folder. */
export function isOwnPath(path: string, userId: string) {
  return /^[0-9a-f-]{36}\/[A-Za-z0-9._-]+$/.test(path) && path.startsWith(`${userId}/`);
}
