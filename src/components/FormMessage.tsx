/** savedId is set when a save asked to stay on the page (the step-through import) instead of redirecting. */
export type FormState = { error?: string; ok?: string; savedId?: string } | undefined;

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error)
    return (
      <p role="alert" className="rounded-xl border border-tomato/30 bg-tomato/5 px-4 py-3 text-tomato">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="rounded-xl border border-herb/30 bg-herb-soft px-4 py-3 text-herb">
        {state.ok}
      </p>
    );
  return null;
}
