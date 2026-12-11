"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { IngredientSection, StepSection } from "@/lib/recipe";
import { formatIngredient } from "@/lib/recipe";

export function CookMode({
  title,
  backHref,
  madeItHref,
  ingredients,
  steps,
  servings,
}: {
  title: string;
  backHref: string;
  madeItHref: string;
  ingredients: IngredientSection[];
  steps: StepSection[];
  servings: string | null;
}) {
  const [doneIng, setDoneIng] = useState<Set<string>>(new Set());
  const [doneStep, setDoneStep] = useState<Set<string>>(new Set());
  const [awake, setAwake] = useState<"on" | "off" | "unsupported">("off");

  // Keep the screen on while cooking.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    async function acquire() {
      if (!("wakeLock" in navigator)) return setAwake("unsupported");
      try {
        lock = await navigator.wakeLock.request("screen");
        setAwake("on");
        lock.addEventListener("release", () => setAwake("off"));
      } catch {
        setAwake("off");
      }
    }
    acquire();
    const onVisible = () => document.visibilityState === "visible" && acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, []);

  const toggle = (set: Set<string>, key: string, update: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    update(next);
  };
  const totalSteps = steps.reduce((n, s) => n + s.steps.length, 0);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 text-[1.35rem] leading-relaxed">
      <header className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur">
        <Link href={backHref} className="btn-quiet text-base">✕ Done</Link>
        {totalSteps > 0 && (
          <span className="text-base font-semibold" aria-live="polite">
            {doneStep.size >= totalSteps ? `All ${totalSteps} steps done` : `Step ${doneStep.size + 1} of ${totalSteps}`}
          </span>
        )}
        <span className="text-right text-sm text-ink-soft">
          {awake === "on" ? "Screen stays on" : awake === "unsupported" ? "Tip: turn off auto-lock" : ""}
        </span>
        {totalSteps > 0 && (
          <div
            className="absolute inset-x-0 bottom-0 h-1 bg-line"
            role="progressbar"
            aria-label="Steps done"
            aria-valuemin={0}
            aria-valuemax={totalSteps}
            aria-valuenow={doneStep.size}
          >
            <div className="h-full bg-herb transition-[width]" style={{ width: `${(doneStep.size / totalSteps) * 100}%` }} />
          </div>
        )}
      </header>
      <h1 className="mt-6 text-4xl font-semibold">{title}</h1>
      {servings && <p className="mt-1 text-ink-soft">Serves {servings}</p>}

      <section className="mt-8">
        <h2 className="mb-3 text-3xl font-semibold">Ingredients</h2>
        {ingredients.map((s, i) => (
          <div key={i} className="mb-5">
            {s.title && <h3 className="mb-2 font-sans text-lg font-semibold tracking-wide text-herb uppercase">{s.title}</h3>}
            <ul className="space-y-2">
              {s.items.map((it, j) => {
                const key = `${i}-${j}`;
                const done = doneIng.has(key);
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => toggle(doneIng, key, setDoneIng)}
                      aria-pressed={done}
                      className={`flex min-h-14 w-full items-center gap-4 rounded-xl border px-4 py-2 text-left ${done ? "border-herb bg-herb-soft text-ink-soft line-through" : "border-line bg-card"}`}
                    >
                      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-herb bg-herb text-white" : "border-line"}`}>{done ? "✓" : ""}</span>
                      {formatIngredient(it)}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-3xl font-semibold">Steps</h2>
        {steps.map((s, i) => (
          <div key={i} className="mb-6">
            {s.title && <h3 className="mb-2 font-sans text-lg font-semibold tracking-wide text-herb uppercase">{s.title}</h3>}
            <ol className="space-y-3">
              {s.steps.map((st, j) => {
                const key = `${i}-${j}`;
                const done = doneStep.has(key);
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => toggle(doneStep, key, setDoneStep)}
                      aria-pressed={done}
                      className={`flex w-full gap-4 rounded-2xl border p-5 text-left ${done ? "border-herb bg-herb-soft text-ink-soft" : "border-line bg-card"}`}
                    >
                      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full font-semibold ${done ? "bg-herb text-white" : "bg-tomato text-white"}`}>{done ? "✓" : j + 1}</span>
                      <span>{st}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </section>

      {totalSteps > 0 && doneStep.size === totalSteps && (
        <div className="mt-8 rounded-2xl bg-herb-soft p-6 text-center">
          <p className="font-serif text-3xl">Looks delicious.</p>
          <Link href={madeItHref} className="btn-primary mt-4">Tell your circle you made it</Link>
        </div>
      )}
    </div>
  );
}
