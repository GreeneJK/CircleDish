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
          <input id="name" name="name" required maxLength={80} className="field" placeholder="Smith Family Kitchen" />
        </div>
        <div>
          <label htmlFor="description" className="label">A line about it <span className="font-normal text-ink-soft">(optional)</span></label>
          <input id="description" name="description" maxLength={500} className="field" placeholder="Grandma Ruth's recipes and everything since" />
        </div>
      </div>
      <div className="panel">
        <h2 className="text-xl font-semibold">Bring recipes along <span className="text-base font-normal text-ink-soft">(optional)</span></h2>
        <p className="mb-3 text-sm text-ink-soft">Tick any recipes you want in the new circle. Nothing is added unless you tick it, and you can bring more later.</p>
        {picker}
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full sm:w-auto" pendingText="Creating…">Create circle</SubmitButton>
    </form>
  );
}
