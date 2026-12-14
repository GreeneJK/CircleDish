import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getUserId, safeNext } from "@/lib/auth";
import { googleSignInEnabled } from "@/lib/env";
import { SignInForm } from "./SignInForm";
import { signInWithGoogle } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  link: "That sign-in link was already used or has expired. Each link works once, so if you already tapped it, you're signed in on that device. To sign in here, ask for a new link below.",
  google: "Google sign-in didn't work. Try the email link instead.",
};

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  if (await getUserId()) redirect(next);
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const joining = next.startsWith("/join/");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">
      <Logo />
      <div className="mt-12 space-y-6">
        <div>
          <h1 className="text-3xl font-semibold">{joining ? "Join your family's circle" : "Welcome back to the table"}</h1>
          <p className="mt-2 text-ink-soft">
            {joining ? "Sign in with your email first, then you'll land right in the circle." : "Sign in or create an account with just your email."}
          </p>
        </div>
        {error && <p className="rounded-xl border border-tomato/30 bg-tomato/5 px-4 py-3 text-tomato">{error}</p>}
        <div className="panel">
          <SignInForm next={next} />
          {googleSignInEnabled && (
            <form action={signInWithGoogle} className="mt-4">
              <input type="hidden" name="next" value={next} />
              <button className="btn-secondary w-full">Continue with Google</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
