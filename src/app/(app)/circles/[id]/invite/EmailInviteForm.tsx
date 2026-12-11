"use client";
import { useActionState } from "react";
import { emailInvites } from "../../actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function EmailInviteForm({ circleId }: { circleId: string }) {
  const [state, action] = useActionState(emailInvites, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="circle_id" value={circleId} />
      <label htmlFor="emails" className="label">Email addresses</label>
      <textarea id="emails" name="emails" rows={3} className="field" placeholder="mom@example.com, sue@example.com" />
      <p className="hint">Separate addresses with commas or new lines. Each person gets their own link, which only works when they sign in with that email.</p>
      <FormMessage state={state} />
      <SubmitButton pendingText="Sending…">Send invites</SubmitButton>
    </form>
  );
}
