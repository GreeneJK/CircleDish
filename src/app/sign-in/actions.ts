"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { cleanOtpCode, safeNext } from "@/lib/auth-links";
import { siteUrl } from "@/lib/env";
import type { FormState } from "@/components/FormMessage";

export async function sendMagicLink(_: FormState, formData: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Please enter a valid email address." };
  const next = safeNext(String(formData.get("next") ?? ""));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
  });
  if (error) {
    if (error.status === 429) return { error: "Too many sign-in emails just now. Please wait a minute and try again." };
    return { error: "We couldn't send the email. Please try again." };
  }
  return { ok: email.data };
}

/** The 6-digit code from the same email: works when the link is opened somewhere else, or was already used up. */
export async function verifyEmailCode(_: FormState, formData: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  const token = cleanOtpCode(String(formData.get("code") ?? ""));
  const next = safeNext(String(formData.get("next") ?? ""));
  if (!email.success) return { error: "Please start again with your email address." };
  if (!token) return { error: "Type the code from the email. It's the number under the button." };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token, type: "email" });
  if (error) {
    if (error.status === 429) return { error: "Too many tries just now. Please wait a minute and try again." };
    return { error: "That code didn't work. Check it, or use the code from the newest email." };
  }
  redirect(`/welcome?next=${encodeURIComponent(next)}`);
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(String(formData.get("next") ?? ""));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect(`/sign-in?error=google&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}
