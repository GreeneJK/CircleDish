import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** The verified user id, or null. */
export const getUserId = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
});

export const getProfile = cache(async () => {
  const id = await getUserId();
  if (!id) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", id).single();
  return data;
});

/** Signed in, named and has accepted the terms; otherwise redirect. */
export async function requireMember(next?: string) {
  const id = await getUserId();
  if (!id) redirect(`/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  const profile = await getProfile();
  if (!profile || !profile.terms_accepted_at || !profile.display_name) {
    redirect(`/welcome${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  }
  const supabase = await createClient();
  return { userId: id, profile, supabase };
}

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null | undefined, fallback = "/home") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
