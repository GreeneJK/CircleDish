"use client";
import { useActionState } from "react";
import { deleteAccount, updateName } from "./actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function NameForm({ name }: { name: string }) {
  const [state, action] = useActionState(updateName, undefined);
  return (
    <form action={action} className="space-y-3">
      <label htmlFor="display_name" className="label">Your name</label>
      <input id="display_name" name="display_name" defaultValue={name} maxLength={80} required className="field" />
      <FormMessage state={state} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccount, undefined);
  return (
    <form action={action} className="space-y-3">
      <label htmlFor="confirm" className="label">Type &quot;delete my account&quot; to confirm</label>
      <input id="confirm" name="confirm" className="field" autoComplete="off" />
      <FormMessage state={state} />
      <SubmitButton className="btn bg-tomato text-white" pendingText="Deleting…">Delete my account</SubmitButton>
    </form>
  );
}
