import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { nextFromEmailLink, otpType } from "@/lib/auth-links";
import { siteUrl } from "@/lib/env";

/**
 * Where sign-in emails point (see supabase/templates). Verifies the token_hash on the server, so the
 * link works whichever device or browser it is opened in, not only the one that asked for it.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = nextFromEmailLink(searchParams.get("next"), [origin, new URL(siteUrl()).origin]);
  const tokenHash = searchParams.get("token_hash");
  const type = otpType(searchParams.get("type"));
  const supabase = await createClient();

  if (tokenHash && type && !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error) {
    return NextResponse.redirect(new URL(`/welcome?next=${encodeURIComponent(next)}`, origin));
  }

  // Links work once. Opening one again in a browser that is already signed in shouldn't say "expired".
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) return NextResponse.redirect(new URL(`/welcome?next=${encodeURIComponent(next)}`, origin));
  return NextResponse.redirect(new URL(`/sign-in?error=link&next=${encodeURIComponent(next)}`, origin));
}
