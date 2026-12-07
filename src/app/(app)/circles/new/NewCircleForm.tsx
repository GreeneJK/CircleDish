"use client";
import { useActionState } from "react";
import { createCircle } from "../actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function NewCircleForm({ picker }: { picker: React.ReactNode }) {
  const [state, action] = useActionState(createCircle, undefined);
  return (
    <form action={action} className="space-y-6">
      <div className="panel space-y-4">
        <div>
          <label htmlFor="name" className="label">Circle name</label>
          <input id="name" name="name" required maxLength={80} className="field" placeholder="Greene Family Kitchen" />
        </div>
        <div>
          <label htmlFor="description" className="label">A line about it <span className="font-normal text-ink-soft">(optional)</span></label>
          <input id="description" name="description" maxLength={500} className="field" placeholder="Grandma Ruth's recipes and everything since" />
        </div>
      </div>
      <div className="panel">
        <h2 className="mb-3 text-xl font-semibold">Bring recipes along</h2>
        {picker}
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full sm:w-auto" pendingText="Creating…">Create circle</SubmitButton>
    </form>
  );
}
