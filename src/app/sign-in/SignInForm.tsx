"use client";
import { useActionState } from "react";
import { sendMagicLink, verifyEmailCode } from "./actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(sendMagicLink, undefined);
  if (state?.ok) return <CodeForm email={state.ok} next={next} />;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="email" className="label">
          Your email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field" placeholder="you@example.com" />
        <p className="hint">No password needed. We&apos;ll email you a link that signs you in.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full" pendingText="Sending…">
        Email me a sign-in link
      </SubmitButton>
    </form>
  );
}

/** After the email is sent: the link works on any device, and the code signs in this one. */
function CodeForm({ email, next }: { email: string; next: string }) {
  const [state, action] = useActionState(verifyEmailCode, undefined);
  return (
    <div className="space-y-5">
      <div role="status" className="rounded-xl border border-herb/30 bg-herb-soft px-4 py-3 text-herb">
        <p className="font-semibold">Check your email</p>
        <p className="mt-1">
          We sent a sign-in link to <strong>{email}</strong>. Tap it on any phone or computer to sign in there.
        </p>
      </div>
      <form action={action} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <div>
          <label htmlFor="code" className="label">
            Or type the code from the email to sign in here
          </label>
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 -]*"
            maxLength={12}
            required
            className="field text-center text-2xl tracking-[0.3em]"
            placeholder="123456"
          />
          <p className="hint">Handy if the email is on your phone but you want to sign in on this computer.</p>
        </div>
        <FormMessage state={state} />
        <SubmitButton className="btn-primary w-full" pendingText="Checking…">
          Sign in with the code
        </SubmitButton>
      </form>
    </div>
  );
}
