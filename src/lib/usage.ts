import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
export type UsageKind = "scan" | "invite_email";
export type UsageResult = "ok" | "user_limit" | "site_limit";

/**
 * Records usage against the daily caps in the database (see the usage_limits migration).
 * Fails closed: if the check itself breaks, nothing that costs money runs.
 */
export async function claimUsage(supabase: Supabase, kind: UsageKind, units = 1): Promise<UsageResult> {
  const { data, error } = await supabase.rpc("claim_usage", { p_kind: kind, p_units: units });
  if (error) {
    console.error("claim_usage failed", kind, error.message);
    return "site_limit";
  }
  return data === "ok" || data === "user_limit" ? data : "site_limit";
}

export const SCAN_LIMIT_MESSAGE: Record<Exclude<UsageResult, "ok">, string> = {
  user_limit:
    "You've read a lot of recipes today, so the reader is taking a break until tomorrow. You can type this one in next to the original.",
  site_limit:
    "The recipe reader is resting for now. You can type the recipe in next to the original, and the reader will be back tomorrow.",
};
