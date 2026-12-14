import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { otpType, safeNext } from "@/lib/auth-links";

// Handles the PKCE code (Google, and sign-in emails sent before the templates moved to /auth/confirm)
// and token_hash links.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = otpType(searchParams.get("type"));
  const supabase = await createClient();

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }
  // A used or other-browser link, opened where the person is already signed in, just carries on.
  if (!ok) ok = Boolean((await supabase.auth.getClaims()).data?.claims?.sub);

  if (!ok) {
    return NextResponse.redirect(new URL(`/sign-in?error=link&next=${encodeURIComponent(next)}`, origin));
  }
  return NextResponse.redirect(new URL(`/welcome?next=${encodeURIComponent(next)}`, origin));
}
