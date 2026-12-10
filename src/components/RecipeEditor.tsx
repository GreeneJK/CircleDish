"use client";
import { useActionState, useState } from "react";
import { saveRecipe } from "@/app/(app)/recipes/actions";
import { FormMessage } from "@/components/FormMessage";
import { PdfTile, PhotoPicker, type PickedPhoto } from "@/components/PhotoPicker";
import { isPdfPath } from "@/lib/files";
import { SubmitButton } from "@/components/SubmitButton";

export type EditorValues = {
  title: string;
  summary: string;
  credit_name: string;
  credit_note: string;
  origin_story: string;
  servings: string;
  prep_minutes: string;
  cook_minutes: string;
  ingredients_text: string;
  steps_text: string;
  tags: string;
  notes: string;
  visibility: "private" | "shareable";
};

export const emptyValues: EditorValues = {
  title: "",
  summary: "",
  credit_name: "",
  credit_note: "",
  origin_story: "",
  servings: "",
  prep_minutes: "",
  cook_minutes: "",
  ingredients_text: "",
  steps_text: "",
  tags: "",
  notes: "",
  visibility: "shareable",
};

type CardDraft = {
  is_recipe: boolean;
  title: string;
  credit: string;
  servings: string;
  prep_minutes: number | null;
  cook_minutes: number | null;
  ingredient_sections: { title: string; items: string[] }[];
  step_sections: { title: string; steps: string[] }[];
  notes: string;
  unsure: string[];
};

function draftToValues(d: CardDraft, prev: EditorValues): EditorValues {
  const sections = <T,>(list: { title: string; [k: string]: unknown }[], key: string) =>
    list
      .map((s) => [s.title ? `## ${s.title}` : null, ...((s[key] as T[]) ?? [])].filter(Boolean).join("\n"))
      .join("\n\n");
  return {
    ...prev,
    title: d.title || prev.title,
    credit_name: prev.credit_name || d.credit.replace(/^(from\s+)?(the\s+)?(kitchen\s+of\s+)?/i, "").trim(),
    servings: d.servings || prev.servings,
    prep_minutes: d.prep_minutes ? String(d.prep_minutes) : prev.prep_minutes,
    cook_minutes: d.cook_minutes ? String(d.cook_minutes) : prev.cook_minutes,
    ingredients_text: sections<string>(d.ingredient_sections, "items") || prev.ingredients_text,
    steps_text: sections<string>(d.step_sections, "steps") || prev.steps_text,
    notes: d.notes || prev.notes,
  };
}

export function RecipeEditor({
  userId,
  recipeId,
  initial = emptyValues,
  circles,
  selectedCircles,
  backCircle,
  snap = false,
  isAuthor = true,
  visibilityLocked = false,
  originals = [],
  foods = [],
}: {
  userId: string;
  recipeId?: string;
  initial?: EditorValues;
  circles: { id: string; name: string }[];
  selectedCircles: string[];
  backCircle?: string;
  snap?: boolean;
  isAuthor?: boolean;
  visibilityLocked?: boolean;
  originals?: PickedPhoto[];
  foods?: PickedPhoto[];
}) {
  const [state, action] = useActionState(saveRecipe, undefined);
  const [v, setV] = useState<EditorValues>(initial);
  const [cardPhotos, setCardPhotos] = useState<PickedPhoto[]>(originals);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [unsure, setUnsure] = useState<string[]>([]);
  const [read, setRead] = useState(false);
  const set = (k: keyof EditorValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((prev) => ({ ...prev, [k]: e.target.value }));

  async function readCard(photos: PickedPhoto[]) {
    const fresh = photos.filter((p) => !p.id);
    if (!fresh.length) return;
    setReading(true);
    setReadError(null);
    try {
      const res = await fetch("/api/scan-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: fresh.map((p) => p.path) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const draft = json.draft as CardDraft;
      if (!draft.is_recipe) {
        setReadError("That doesn't look like a recipe. You can still type it in below.");
      } else {
        setV((prev) => draftToValues(draft, prev));
        setUnsure(draft.unsure ?? []);
        setRead(true);
      }
    } catch (e) {
      setReadError(e instanceof Error && e.message ? e.message : "We couldn't read that. You can type it in below.");
    } finally {
      setReading(false);
    }
  }

  const showForm = !snap || read || readError || Boolean(recipeId);

  return (
    <form action={action} className="space-y-6">
      {recipeId && <input type="hidden" name="recipe_id" value={recipeId} />}
      {backCircle && <input type="hidden" name="back_circle" value={backCircle} />}
      <input type="hidden" name="source" value={snap || cardPhotos.length ? "card" : "typed"} />

      <section className={`panel space-y-3 ${snap && !recipeId ? "border-tomato/40" : ""}`}>
        <PhotoPicker
          name="original_photo"
          userId={userId}
          label={snap ? "Photograph or upload the recipe" : "The original card or page (optional)"}
          hint={
            snap
              ? "Take a photo of the front, and the back if it has writing, or upload photos or a PDF (up to 5 at once). We keep it next to the typed recipe."
              : "Photos or a PDF of the handwritten card, cookbook page or clipping (up to 5 at once). It's kept beside the recipe."
          }
          initial={originals}
          capture={snap}
          allowPdf
          max={5}
          buttonText={snap ? "Choose photos or a PDF" : "Add the original"}
          onChange={setCardPhotos}
        />
        {cardPhotos.some((p) => !p.id) && (
          <button type="button" className="btn-primary" onClick={() => readCard(cardPhotos)} disabled={reading}>
            {reading ? "Reading it… (about 20 seconds)" : read ? "Read it again" : "Type it up for me"}
          </button>
        )}
        {readError && <p className="text-tomato">{readError}</p>}
        {read && (
          <div className="rounded-xl bg-butter-soft px-4 py-3">
            <p className="font-semibold">Here&apos;s our reading. Please check it against the card.</p>
            {unsure.length > 0 && <p className="mt-1 text-sm">Hard to read: {unsure.join(", ")}</p>}
          </div>
        )}
      </section>

      {showForm && (
        <div className={cardPhotos.length ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-6" : ""}>
          {cardPhotos.length > 0 && (
            <aside className="mb-6 lg:sticky lg:top-20 lg:mb-0 lg:self-start">
              <div className="space-y-3 rounded-2xl border border-line bg-butter-soft p-3">
                {cardPhotos.map((p) =>
                  isPdfPath(p.path) ? (
                    <object key={p.path} data={p.url} type="application/pdf" aria-label={p.name ?? "Original recipe PDF"} className="h-[32rem] w-full rounded-lg bg-card">
                      <PdfTile url={p.url} name={p.name} className="h-40 w-full rounded-lg" />
                    </object>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={p.path} src={p.url} alt="Original recipe card" className="w-full rounded-lg" />
                  ),
                )}
              </div>
            </aside>
          )}

          <div className="space-y-6">
            <section className="panel space-y-4">
              <div>
                <label htmlFor="title" className="label">Recipe name</label>
                <input id="title" name="title" value={v.title} onChange={set("title")} required maxLength={200} className="field text-xl" placeholder="Sunday Lasagna" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="credit_name" className="label">Who it&apos;s from</label>
                  <input id="credit_name" name="credit_name" value={v.credit_name} onChange={set("credit_name")} maxLength={120} className="field" placeholder="Grandma Ruth" />
                  <p className="hint">They don&apos;t need an account.</p>
                </div>
                <div>
                  <label htmlFor="credit_note" className="label">When or where <span className="font-normal text-ink-soft">(optional)</span></label>
                  <input id="credit_note" name="credit_note" value={v.credit_note} onChange={set("credit_note")} maxLength={200} className="field" placeholder="Duluth, 1962" />
                </div>
              </div>
              <div>
                <label htmlFor="summary" className="label">A line about it <span className="font-normal text-ink-soft">(optional)</span></label>
                <input id="summary" name="summary" value={v.summary} onChange={set("summary")} maxLength={2000} className="field" placeholder="The one we make every Christmas Eve" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="servings" className="label">Serves</label>
                  <input id="servings" name="servings" value={v.servings} onChange={set("servings")} maxLength={60} className="field" placeholder="8" />
                </div>
                <div>
                  <label htmlFor="prep_minutes" className="label">Prep (min)</label>
                  <input id="prep_minutes" name="prep_minutes" value={v.prep_minutes} onChange={set("prep_minutes")} inputMode="numeric" className="field" placeholder="20" />
                </div>
                <div>
                  <label htmlFor="cook_minutes" className="label">Cook (min)</label>
                  <input id="cook_minutes" name="cook_minutes" value={v.cook_minutes} onChange={set("cook_minutes")} inputMode="numeric" className="field" placeholder="45" />
                </div>
              </div>
            </section>

            <section className="panel space-y-4">
              <div>
                <label htmlFor="ingredients_text" className="label">Ingredients</label>
                <textarea id="ingredients_text" name="ingredients_text" value={v.ingredients_text} onChange={set("ingredients_text")} rows={10} className="field font-mono text-base" placeholder={"1 lb ricotta\n2 cups mozzarella, shredded\n\n## Sauce\n1 can crushed tomatoes"} />
                <p className="hint">One per line. Start a line with ## to make a section, like &quot;## Frosting&quot;.</p>
              </div>
              <div>
                <label htmlFor="steps_text" className="label">Steps</label>
                <textarea id="steps_text" name="steps_text" value={v.steps_text} onChange={set("steps_text")} rows={10} className="field" placeholder={"Heat the oven to 375°F.\nBrown the sausage and drain."} />
                <p className="hint">One step per line.</p>
              </div>
              <div>
                <label htmlFor="notes" className="label">Notes and tips <span className="font-normal text-ink-soft">(optional)</span></label>
                <textarea id="notes" name="notes" value={v.notes} onChange={set("notes")} rows={3} className="field" />
              </div>
              <div>
                <label htmlFor="tags" className="label">Tags <span className="font-normal text-ink-soft">(optional)</span></label>
                <input id="tags" name="tags" value={v.tags} onChange={set("tags")} className="field" placeholder="christmas, pasta, make-ahead" />
                <p className="hint">Separate with commas.</p>
              </div>
            </section>

            <section className="panel space-y-4">
              <div>
                <label htmlFor="origin_story" className="label">The story behind it <span className="font-normal text-ink-soft">(optional)</span></label>
                <textarea id="origin_story" name="origin_story" value={v.origin_story} onChange={set("origin_story")} rows={5} className="field" placeholder="Grandma made this every Sunday after church…" />
                <p className="hint">The story, the original card and who it&apos;s from go everywhere the recipe goes.</p>
              </div>
              <PhotoPicker name="food_photo" userId={userId} label="Photos of the food (optional)" initial={foods} max={6} />
            </section>

            {isAuthor && (
              <section className="panel space-y-4">
                <fieldset>
                  <legend className="label">Share with</legend>
                  {circles.length ? (
                    <div className="space-y-1">
                      {circles.map((c) => (
                        <label key={c.id} className="flex min-h-11 items-center gap-3">
                          <input type="hidden" name="circle_option" value={c.id} />
                          <input type="checkbox" name="circle" value={c.id} defaultChecked={selectedCircles.includes(c.id)} className="size-5 accent-tomato" />
                          {c.name}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="text-ink-soft">Start or join a circle first.</p>
                  )}
                </fieldset>

                <fieldset>
                  <legend className="label">Can others bring it to their other circles?</legend>
                  {visibilityLocked ? (
                    <>
                      <input type="hidden" name="visibility" value="shareable" />
                      <p className="text-ink-soft">Shareable. Members can bring this recipe into their other circles.</p>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <label className="flex items-start gap-3">
                        <input type="radio" name="visibility" value="shareable" checked={v.visibility === "shareable"} onChange={() => setV((p) => ({ ...p, visibility: "shareable" }))} className="mt-1 size-5 accent-tomato" />
                        <span>
                          <strong>Shareable</strong> (recommended). Members of your circles can bring it into their other circles, like a new in-law kitchen.
                        </span>
                      </label>
                      <label className="flex items-start gap-3">
                        <input type="radio" name="visibility" value="private" checked={v.visibility === "private"} onChange={() => setV((p) => ({ ...p, visibility: "private" }))} className="mt-1 size-5 accent-tomato" />
                        <span>
                          <strong>Private</strong>. It stays in the circles you choose here.
                        </span>
                      </label>
                      <p className="hint">Once a Shareable recipe is saved it can&apos;t be switched back to Private. Nothing is ever shown on the open internet.</p>
                    </div>
                  )}
                </fieldset>
              </section>
            )}

            <FormMessage state={state} />
            <div className="flex flex-wrap gap-3">
              <SubmitButton pendingText="Saving…">{recipeId ? "Save changes" : "Save recipe"}</SubmitButton>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
