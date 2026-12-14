/**
 * Helpers for email sign-in links. Kept free of server-only imports so tests can load them.
 *
 * Sign-in emails link to /auth/confirm?token_hash=…&type=email&next={{ .RedirectTo }}. Unlike the
 * default Supabase link (PKCE), a token_hash link works in any browser on any device, because it
 * doesn't need the secret that the asking browser kept in a cookie.
 */
import type { EmailOtpType } from "@supabase/supabase-js";

const OTP_TYPES = new Set<EmailOtpType>(["email", "magiclink", "signup", "invite", "recovery", "email_change"]);

export function otpType(raw: string | null | undefined): EmailOtpType | null {
  return raw && OTP_TYPES.has(raw as EmailOtpType) ? (raw as EmailOtpType) : null;
}

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null | undefined, fallback = "/home") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/**
 * The `next` in a sign-in email link is Supabase's {{ .RedirectTo }}: either a relative path or the
 * absolute URL we passed as emailRedirectTo (…/auth/callback?next=%2Fjoin%2F…). Turn it back into a
 * safe relative path, and only trust absolute URLs on our own origins.
 */
export function nextFromEmailLink(raw: string | null | undefined, allowedOrigins: string[], fallback = "/home"): string {
  if (!raw) return fallback;
  if (raw.startsWith("/")) return safeNext(raw, fallback);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return fallback;
  }
  if (!allowedOrigins.includes(url.origin)) return fallback;
  if (url.pathname === "/auth/callback" || url.pathname === "/auth/confirm") return safeNext(url.searchParams.get("next"), fallback);
  return safeNext(url.pathname + url.search, fallback);
}

/** Codes in the email are 6 digits by default (Supabase lets a project pick 6 to 10). */
export function cleanOtpCode(raw: string): string | null {
  const digits = raw.replace(/\s|-/g, "");
  return /^\d{6,10}$/.test(digits) ? digits : null;
}
