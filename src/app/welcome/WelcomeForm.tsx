"use client";
import Link from "next/link";
import { useActionState } from "react";
import { completeWelcome } from "./actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function WelcomeForm({ next, defaultName }: { next: string; defaultName: string }) {
  const [state, action] = useActionState(completeWelcome, undefined);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="display_name" className="label">
          Your name
        </label>
        <input id="display_name" name="display_name" defaultValue={defaultName} required maxLength={80} className="field" placeholder="Aunt Sue" autoComplete="name" />
        <p className="hint">This is how your circle will see you. A nickname is fine.</p>
      </div>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="terms" className="mt-1 size-5 accent-tomato" required />
        <span>
          I agree to the{" "}
          <Link href="/terms" target="_blank" className="text-tomato underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className="text-tomato underline">
            Privacy notice
          </Link>
          . I understand that recipes I share stay with the circles I share them to, even if I leave a circle or delete my account.
        </span>
      </label>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full">Continue</SubmitButton>
    </form>
  );
}
