"use client";
import { useActionState } from "react";
import { sendMagicLink } from "./actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(sendMagicLink, undefined);
  if (state?.ok) return <FormMessage state={state} />;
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
