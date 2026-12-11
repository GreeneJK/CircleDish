import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // Signing out from an invite meant for another email goes straight to sign-in, then back to the invite.
  const form = await request.formData().catch(() => null);
  const next = form?.get("next");
  const to = typeof next === "string" && next ? `/sign-in?next=${encodeURIComponent(safeNext(next))}` : "/";
  return NextResponse.redirect(new URL(to, request.nextUrl.origin), { status: 303 });
}
