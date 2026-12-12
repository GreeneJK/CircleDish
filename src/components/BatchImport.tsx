"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { PhotoPicker, type PickedPhoto } from "@/components/PhotoPicker";
import { applyDraft, emptyValues, RecipeEditor } from "@/components/RecipeEditor";
import { foodPhotoSpot, groupUploads, normalizeDraft, type CardDraft } from "@/lib/card-draft";
import { extractFoodPhoto } from "@/lib/food-photo";
import { isPdfPath } from "@/lib/files";

type Reading = { status: "reading" } | { status: "done"; draft: CardDraft; food: PickedPhoto | null } | { status: "failed"; error: string };

const keyOf = (group: PickedPhoto[]) => group.map((p) => p.path).join("|");

/**
 * Take a pic or upload recipes: each PDF is one recipe, photos together are one recipe (front and back)
 * unless split. Every recipe is read as soon as its files are up, then reviewed one at a time.
 * Each recipe is saved when the person moves on, so closing the tab only loses the rest.
 */
export function BatchImport({
  userId,
  circles,
  selectedCircles,
  backCircle,
}: {
  userId: string;
  circles: { id: string; name: string; detail?: string }[];
  selectedCircles: string[];
  backCircle?: string;
}) {
  const router = useRouter();
  const [files, setFiles] = useState<PickedPhoto[]>([]);
  const [splitPhotos, setSplitPhotos] = useState(false);
  const [readings, setReadings] = useState<Record<string, Reading>>({});
  const started = useRef(new Set<string>());
  const [step, setStep] = useState<number | null>(null);
  const [saved, setSaved] = useState<{ id: string; title: string }[]>([]);
  const [plan, setPlan] = useState<PickedPhoto[][]>([]);
  const [round, setRound] = useState(0);

  const groups = useMemo(() => groupUploads(files, splitPhotos), [files, splitPhotos]);
  const photoCount = files.filter((f) => !isPdfPath(f.path)).length;
  // Recipes still being read. A failed reading counts as finished: it opens as a blank form to type in or skip.
  const stillReading = groups.filter((g) => {
    const r = readings[keyOf(g)];
    return !r || r.status === "reading";
  }).length;

  // Read each recipe as soon as its files are uploaded. A changed group is a new key and is read again.
  useEffect(() => {
    for (const group of groups) {
      const key = keyOf(group);
      if (started.current.has(key)) continue;
      started.current.add(key);
      setReadings((r) => ({ ...r, [key]: { status: "reading" } }));
      fetch("/api/scan-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: group.map((p) => p.path) }),
      })
        .then(async (res) => {
          const json = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(json.error || "We couldn't read that. You can type it in instead.");
          const draft = normalizeDraft(json.draft);
          if (!draft.is_recipe) throw new Error("That doesn't look like a recipe. You can type it in, or skip it.");
          // If the page has a photo of the dish, cut it out so it can be the recipe's picture.
          const spot = foodPhotoSpot(draft.food_photo, group.length);
          const food = spot ? await extractFoodPhoto(group, spot, userId) : null;
          setReadings((r) => ({ ...r, [key]: { status: "done", draft, food } }));
        })
        .catch((e: unknown) =>
          setReadings((r) => ({ ...r, [key]: { status: "failed", error: e instanceof Error ? e.message : "We couldn't read that." } })),
        );
    }
  }, [groups, userId]);

  // Warn before closing the tab while recipes are still waiting to be saved.
  const unsaved = step !== null && step < plan.length;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  function startOver() {
    setFiles([]);
    setSplitPhotos(false);
    setSaved([]);
    setPlan([]);
    setStep(null);
    setRound((r) => r + 1);
  }

  function next(savedRecipe?: { id: string; title: string }) {
    const all = savedRecipe ? [...saved, savedRecipe] : saved;
    if (savedRecipe) setSaved(all);
    const n = (step ?? 0) + 1;
    window.scrollTo({ top: 0 });
    if (n >= plan.length && plan.length === 1 && all.length === 1) {
      router.push(`/recipes/${all[0].id}${backCircle ? `?circle=${backCircle}` : ""}`);
      return;
    }
    setStep(n);
  }

  // Review: one recipe at a time.
  if (step !== null && step < plan.length) {
    const group = plan[step];
    const reading = readings[keyOf(group)];
    if (!reading || reading.status === "reading") {
      return (
        <div className="space-y-4">
          <Stepper step={step} total={plan.length} />
          <div className="panel text-center" aria-live="polite">
            <p className="text-lg font-semibold">Reading recipe {step + 1}…</p>
            <SlowReadNote />
          </div>
        </div>
      );
    }
    const applied = reading.status === "done" ? applyDraft(reading.draft, emptyValues) : null;
    return (
      <div className="space-y-4">
        <Stepper step={step} total={plan.length} />
        <RecipeEditor
          key={keyOf(group)}
          userId={userId}
          circles={circles}
          selectedCircles={selectedCircles}
          backCircle={backCircle}
          originals={group}
          foods={reading.status === "done" && reading.food ? [reading.food] : []}
          initial={applied?.values ?? emptyValues}
          initialFlags={applied?.flags}
          initialUnsure={applied?.unsure}
          initialChecks={applied?.checks}
          initialGuesses={applied?.guesses}
          initiallyRead={Boolean(applied)}
          readNote={reading.status === "failed" ? reading.error : null}
          batch={{
            index: step,
            total: plan.length,
            onSaved: (id, title) => next({ id, title }),
            onSkip: () => next(),
          }}
        />
      </div>
    );
  }

  // Finished a batch of more than one.
  if (step !== null) {
    return (
      <div className="panel mx-auto max-w-xl space-y-4">
        <h2 className="text-2xl font-semibold">
          {saved.length ? `${saved.length} recipe${saved.length === 1 ? "" : "s"} saved` : "Nothing saved"}
        </h2>
        {saved.length > 0 && (
          <ul className="list-disc space-y-1 pl-5">
            {saved.map((r) => (
              <li key={r.id}>
                <Link href={`/recipes/${r.id}${backCircle ? `?circle=${backCircle}` : ""}`} className="text-tomato underline">
                  {r.title || "Untitled recipe"}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-3">
          {backCircle && <Link href={`/circles/${backCircle}`} className="btn-primary">Back to the circle</Link>}
          <button type="button" className={backCircle ? "btn-secondary" : "btn-primary"} onClick={startOver}>
            Add more recipes
          </button>
        </div>
      </div>
    );
  }

  // Upload.
  return (
    <div className="space-y-6">
      <section className="panel space-y-4">
        <PhotoPicker
          key={round}
          name="upload"
          userId={userId}
          label="Photos or PDFs of your recipes"
          hint="Each PDF becomes its own recipe. Photos of one card (front and back) go together. We start reading as soon as each file is up."
          capture
          allowPdf
          max={5}
          buttonText="Choose photos or PDFs"
          onChange={setFiles}
        />
        {photoCount > 1 && (
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={splitPhotos} onChange={(e) => setSplitPhotos(e.target.checked)} className="mt-1 size-5 accent-tomato" />
            <span>Each photo is a different recipe <span className="text-ink-soft">(leave unticked for the front and back of one card)</span></span>
          </label>
        )}
      </section>

      {groups.length > 0 && (
        <section className="panel space-y-3">
          <h2 className="text-xl font-semibold">
            {groups.length === 1 ? "1 recipe to add…" : `${groups.length} recipes to add…`}
          </h2>
          <ol className="space-y-2">
            {groups.map((g, i) => {
              const r = readings[keyOf(g)];
              const title = r?.status === "done" ? r.draft.title : null;
              return (
                <li key={keyOf(g)} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2 last:border-0">
                  <span>
                    <strong>{i + 1}.</strong> {title || g.map((p) => p.name ?? (isPdfPath(p.path) ? "PDF" : "Photo")).join(" + ")}
                  </span>
                  <span className={`text-sm ${r?.status === "failed" ? "text-tomato" : "text-ink-soft"}`}>
                    {!r || r.status === "reading" ? "Reading…" : r.status === "done" ? "Ready to check" : "Couldn't read it"}
                  </span>
                </li>
              );
            })}
          </ol>
          {stillReading > 0 && <SlowReadNote />}
          <button
            type="button"
            className="btn-primary"
            disabled={stillReading > 0}
            aria-describedby={stillReading > 0 ? "still-reading" : undefined}
            onClick={() => {
              setPlan(groups);
              setStep(0);
            }}
          >
            {stillReading > 0
              ? `Reading ${stillReading} of ${groups.length}…`
              : groups.length === 1
                ? "Check the recipe"
                : `Check ${groups.length} recipes, one at a time`}
          </button>
          {stillReading > 0 && (
            <p id="still-reading" className="text-sm text-ink-soft">You can check them once they&apos;ve all been read.</p>
          )}
          <p className="hint">Each recipe is saved when you move on to the next one.</p>
        </section>
      )}
    </div>
  );
}

function Stepper({ step, total }: { step: number; total: number }) {
  if (total < 2) return null;
  return (
    <div className="flex items-center gap-3" aria-label={`Recipe ${step + 1} of ${total}`}>
      <span className="font-semibold">Recipe {step + 1} of {total}</span>
      <div className="flex flex-1 gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-tomato" : "bg-line"}`} />
        ))}
      </div>
    </div>
  );
}

/** Reassurance while a reading runs long. Messy handwriting can take the model 30 seconds or more. */
export function SlowReadNote() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  if (seconds < 20) return <p className="text-ink-soft">This usually takes about 20 seconds. The others are being read at the same time.</p>;
  if (seconds < 45) return <p className="text-ink-soft">Still reading. Messy handwriting and cross-outs can take a little longer.</p>;
  return <p className="text-ink-soft">Almost there. Long or very messy pages can take up to a minute.</p>;
}
