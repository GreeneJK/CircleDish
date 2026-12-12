"use client";
import { useActionState, useEffect, useState } from "react";
import { saveRecipe } from "@/app/(app)/recipes/actions";
import { FormMessage } from "@/components/FormMessage";
import { HighlightTextarea } from "@/components/HighlightTextarea";
import { PdfTile, PhotoPicker, type PickedPhoto } from "@/components/PhotoPicker";
import { SubmitButton } from "@/components/SubmitButton";
import {
  draftCheckNotes,
  draftFlags,
  draftGuesses,
  draftToFields,
  foodPhotoSpot,
  normalizeDraft,
  unsureRanges,
  type CardDraft,
  type CheckNote,
  type DraftFields,
  type FieldFlags,
} from "@/lib/card-draft";
import { isPdfPath } from "@/lib/files";
import { DISH_PHOTO_NAME, extractFoodPhoto } from "@/lib/food-photo";

export type EditorValues = DraftFields & { visibility: "private" | "shareable" };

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

/** Apply a reading to the form: returns the filled values, which fields to highlight and the hard-to-read words. */
export function applyDraft(d: CardDraft, prev: EditorValues) {
  const values = draftToFields(d, prev);
  return {
    values,
    flags: draftFlags(d, values),
    unsure: d.unsure ?? [],
    checks: draftCheckNotes(d),
    guesses: draftGuesses(d, values),
  };
}

/** When the editor is one step of a multi-recipe import. */
export type BatchStep = {
  index: number;
  total: number;
  onSaved: (recipeId: string, title: string) => void;
  onSkip: () => void;
};

export function RecipeEditor({
  userId,
  recipeId,
  initial = emptyValues,
  circles,
  selectedCircles,
  backCircle,
  isAuthor = true,
  visibilityLocked = false,
  originals = [],
  foods = [],
  initialFoodCover = true,
  initialFlags = {},
  initialUnsure = [],
  initialChecks = [],
  initialGuesses = [],
  readNote,
  initiallyRead = false,
  batch,
}: {
  userId: string;
  recipeId?: string;
  initial?: EditorValues;
  circles: { id: string; name: string; detail?: string }[];
  selectedCircles: string[];
  backCircle?: string;
  isAuthor?: boolean;
  visibilityLocked?: boolean;
  originals?: PickedPhoto[];
  foods?: PickedPhoto[];
  /** A food photo is the main picture rather than the original card. */
  initialFoodCover?: boolean;
  initialFlags?: FieldFlags;
  initialUnsure?: string[];
  /** What the reader wants checked (cross-outs, substitutions). Shown while checking, never saved. */
  initialChecks?: CheckNote[];
  /** Fields the reader guessed rather than copied. */
  initialGuesses?: (keyof DraftFields)[];
  /** A message about the automatic reading, shown above the form. */
  readNote?: string | null;
  /** The form was filled by the reader before it opened. */
  initiallyRead?: boolean;
  batch?: BatchStep;
}) {
  const [state, action] = useActionState(saveRecipe, undefined);
  const [v, setV] = useState<EditorValues>(initial);
  const [flags, setFlags] = useState<FieldFlags>(initialFlags);
  const [unsure, setUnsure] = useState<string[]>(initialUnsure);
  const [checks, setChecks] = useState<CheckNote[]>(initialChecks);
  const [guesses, setGuesses] = useState<(keyof DraftFields)[]>(initialGuesses);
  const [cardPhotos, setCardPhotos] = useState<PickedPhoto[]>(originals);
  const [foodPhotos, setFoodPhotos] = useState<PickedPhoto[]>(foods);
  // Bumped when a dish photo cut from the original is added, so the picker starts again with it.
  const [foodRound, setFoodRound] = useState(0);
  const [foodCover, setFoodCover] = useState(initialFoodCover);
  // Only worth asking when there's both a food photo and an original card that could be the picture (a PDF can't).
  const askCover = foodPhotos.length > 0 && cardPhotos.some((p) => !isPdfPath(p.path));
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [read, setRead] = useState(initiallyRead);
  // A new recipe in someone's only circle goes there without them having to tick it.
  const [chosen, setChosen] = useState<string[]>(
    !recipeId && !selectedCircles.length && circles.length === 1 ? [circles[0].id] : selectedCircles,
  );

  const savedId = state?.savedId;
  useEffect(() => {
    if (savedId && batch) batch.onSaved(savedId, v.title);
    // Only when a save comes back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedId]);

  const set = (k: keyof DraftFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    setV((prev) => ({ ...prev, [k]: value }));
    setGuesses((g) => (g.includes(k) ? g.filter((x) => x !== k) : g));
    // Editing a field counts as checking it, unless a required field was emptied.
    setFlags((f) => {
      if (!f[k]) return f;
      const next = { ...f };
      delete next[k];
      return next;
    });
  };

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
      const draft = normalizeDraft(json.draft);
      if (!draft.is_recipe) {
        setReadError("That doesn't look like a recipe. You can still type it in below.");
      } else {
        const applied = applyDraft(draft, v);
        setV(applied.values);
        setFlags(applied.flags);
        setUnsure(applied.unsure);
        setChecks(applied.checks);
        setGuesses(applied.guesses);
        setRead(true);
        const spot = foodPhotoSpot(draft.food_photo, fresh.length);
        const food = spot && foodPhotos.length < 6 ? await extractFoodPhoto(fresh, spot, userId) : null;
        if (food) {
          setFoodPhotos((f) => [food, ...f]);
          setFoodRound((n) => n + 1);
        }
      }
    } catch (e) {
      setReadError(e instanceof Error && e.message ? e.message : "We couldn't read that. You can type it in below.");
    } finally {
      setReading(false);
    }
  }

  const ring = (k: keyof DraftFields, isRequired = false) =>
    isRequired && (flags[k] || (checkRequired && !v[k].trim()))
      ? "border-tomato ring-2 ring-tomato/30"
      : flags[k] === "unsure"
        ? "border-butter ring-2 ring-butter"
        : "";
  const note = (k: keyof DraftFields, isRequired = false) => {
    if (isRequired && checkRequired && !v[k].trim()) return <p className="mt-1 text-sm font-semibold text-tomato">Needed before you can save.</p>;
    if (flags[k] === "unsure")
      return <p className={`mt-1 text-sm font-semibold ${isRequired ? "text-tomato" : "text-ink"}`}>Check this against the original. We weren&apos;t sure.</p>;
    return null;
  };
  const flagged = Object.keys(flags).length;
  const highlighted = unsure.length > 0 && unsureRanges(`${v.ingredients_text}\n${v.steps_text}`, unsure).length > 0;
  const guessed = (k: keyof DraftFields) =>
    guesses.includes(k) ? (
      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-butter-soft px-2 py-0.5 align-middle text-xs font-normal text-ink">
        We guessed this
        <button type="button" className="underline" onClick={() => setGuesses((g) => g.filter((x) => x !== k))} aria-label="Looks right">
          OK
        </button>
      </span>
    ) : null;
  // Point out empty required fields once the reader has filled the form (a blank typed form stays calm).
  const checkRequired = !recipeId && (read || Boolean(batch));
  const lastStep = batch && batch.index === batch.total - 1;
  const needsCircle = checkRequired && isAuthor && circles.length > 0 && !chosen.length;

  return (
    <form action={action} className="space-y-6">
      {recipeId && <input type="hidden" name="recipe_id" value={recipeId} />}
      {backCircle && <input type="hidden" name="back_circle" value={backCircle} />}
      {batch && <input type="hidden" name="stay" value="1" />}
      <input type="hidden" name="source" value={cardPhotos.length ? "card" : "typed"} />

      <section className="panel space-y-3">
        <PhotoPicker
          name="original_photo"
          userId={userId}
          label="The original card or page (optional)"
          hint="Photos or a PDF of the handwritten card, cookbook page or clipping (up to 5 at once). It's kept beside the recipe."
          initial={originals}
          allowPdf
          max={5}
          buttonText="Add the original"
          onChange={setCardPhotos}
        />
        {!batch && cardPhotos.some((p) => !p.id) && (
          <button type="button" className="btn-primary" onClick={() => readCard(cardPhotos)} disabled={reading}>
            {reading ? "Reading it… (about 20 seconds)" : read ? "Read it again" : "Type it up for me"}
          </button>
        )}
        {readError && <p className="text-tomato">{readError}</p>}
        {readNote && <p className="text-tomato">{readNote}</p>}
        {read && (
          <div className="rounded-xl bg-butter-soft px-4 py-3">
            <p className="font-semibold">Here&apos;s our reading. Please check it against the original.</p>
            <p className="mt-1 text-sm">
              {flagged
                ? "Fields outlined in red are needed and need a look. Yellow ones are optional but we weren't sure of them."
                : "We were sure of everything we found, but give it a quick look."}
              {highlighted && " Words we couldn't quite read are highlighted in yellow."}
              {guesses.length > 0 && " Fields marked \u201cWe guessed this\u201d aren't written on the card."}
            </p>
            {checks.length > 0 && (
              <div className="mt-3">
                <p className="text-sm font-semibold">What we changed or want you to check</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                  {checks.map((c, i) => (
                    <li key={i}>{c.note}</li>
                  ))}
                </ul>
              </div>
            )}
            {unsure.length > 0 && !highlighted && (
              <p className="mt-2 text-sm">Hard to read: {unsure.map((w) => `\u201c${w}\u201d`).join(", ")}.</p>
            )}
          </div>
        )}
      </section>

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
              <label htmlFor="title" className="label">Recipe name{guessed("title")}</label>
              <input id="title" name="title" value={v.title} onChange={set("title")} required maxLength={200} className={`field text-xl ${ring("title", true)}`} placeholder="Sunday Lasagna" />
              {note("title", true)}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="credit_name" className="label">Who it&apos;s from{guessed("credit_name")}</label>
                <input id="credit_name" name="credit_name" value={v.credit_name} onChange={set("credit_name")} maxLength={120} className={`field ${ring("credit_name")}`} placeholder="Grandma Ruth" />
                {note("credit_name") ?? <p className="hint">They don&apos;t need an account.</p>}
              </div>
              <div>
                <label htmlFor="credit_note" className="label">When or where <span className="font-normal text-ink-soft">(optional)</span>{guessed("credit_note")}</label>
                <input id="credit_note" name="credit_note" value={v.credit_note} onChange={set("credit_note")} maxLength={200} className={`field ${ring("credit_note")}`} placeholder="Duluth, 1962" />
              </div>
            </div>
            <div>
              <label htmlFor="summary" className="label">A line about it <span className="font-normal text-ink-soft">(optional)</span>{guessed("summary")}</label>
              <input id="summary" name="summary" value={v.summary} onChange={set("summary")} maxLength={2000} className="field" placeholder="The one we make every Christmas Eve" />
            </div>
            <span id="minutes-unit" className="sr-only">in minutes</span>
            <div className="grid grid-cols-3 items-start gap-3">
              <div>
                <label htmlFor="servings" className="label whitespace-nowrap">Serves{guessed("servings")}</label>
                <input id="servings" name="servings" value={v.servings} onChange={set("servings")} maxLength={60} className={`field ${ring("servings")}`} placeholder="8" />
              </div>
              <div>
                <label htmlFor="prep_minutes" className="label whitespace-nowrap">Prep <span className="text-sm font-normal text-ink-soft">min</span></label>
                <input id="prep_minutes" name="prep_minutes" value={v.prep_minutes} onChange={set("prep_minutes")} inputMode="numeric" className={`field ${ring("prep_minutes")}`} placeholder="20" aria-describedby="minutes-unit" />
              </div>
              <div>
                <label htmlFor="cook_minutes" className="label whitespace-nowrap">Cook <span className="text-sm font-normal text-ink-soft">min</span></label>
                <input id="cook_minutes" name="cook_minutes" value={v.cook_minutes} onChange={set("cook_minutes")} inputMode="numeric" className={`field ${ring("cook_minutes")}`} placeholder="45" aria-describedby="minutes-unit" />
              </div>
            </div>
            {(flags.servings || flags.prep_minutes || flags.cook_minutes) && (
              <p className="-mt-2 text-sm font-semibold">Check the servings and times against the original. We weren&apos;t sure.</p>
            )}
          </section>

          <section className="panel space-y-4">
            <div>
              <label htmlFor="ingredients_text" className="label">Ingredients</label>
              <HighlightTextarea id="ingredients_text" name="ingredients_text" value={v.ingredients_text} onChange={set("ingredients_text")} unsure={unsure} rows={10} className={`field font-mono text-base ${ring("ingredients_text", true)}`} placeholder={"1 lb ricotta\n2 cups mozzarella, shredded\n\n## Sauce\n1 can crushed tomatoes"} />
              {note("ingredients_text", !recipeId) ?? <p className="hint">One per line. Start a line with ## to make a section, like &quot;## Frosting&quot;.</p>}
            </div>
            <div>
              <label htmlFor="steps_text" className="label">Steps</label>
              <HighlightTextarea id="steps_text" name="steps_text" value={v.steps_text} onChange={set("steps_text")} unsure={unsure} rows={10} className={`field ${ring("steps_text", true)}`} placeholder={"Heat the oven to 375°F.\nBrown the sausage and drain."} />
              {note("steps_text", !recipeId) ?? <p className="hint">One step per line.</p>}
            </div>
            <div>
              <label htmlFor="notes" className="label">Notes and tips <span className="font-normal text-ink-soft">(optional)</span></label>
              <textarea id="notes" name="notes" value={v.notes} onChange={set("notes")} rows={3} className={`field ${ring("notes")}`} />
              {note("notes")}
            </div>
            <div>
              <label htmlFor="tags" className="label">Tags <span className="font-normal text-ink-soft">(optional)</span>{guesses.includes("tags") && <span className="ml-2 rounded-full bg-butter-soft px-2 py-0.5 text-xs font-normal">Suggested</span>}</label>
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
            <PhotoPicker
              key={foodRound}
              name="food_photo"
              userId={userId}
              label="Photos of the food (optional)"
              hint={foodPhotos.some((p) => p.name === DISH_PHOTO_NAME) ? "We found a photo of the dish in the original and cut it out. Remove it if it's not right." : undefined}
              initial={foodPhotos}
              max={6}
              onChange={setFoodPhotos}
            />
            {askCover && (
              <label className="flex items-start gap-3">
                <input type="hidden" name="cover_choice" value="1" />
                <input
                  type="checkbox"
                  name="food_cover"
                  value="1"
                  checked={foodCover}
                  onChange={(e) => setFoodCover(e.target.checked)}
                  className="mt-1 size-5 accent-tomato"
                />
                <span>
                  Use the food photo as the recipe&apos;s main picture
                  <span className="block text-sm text-ink-soft">
                    It replaces the original card at the top of the recipe&apos;s tile. The original stays with the recipe, further down its page.
                  </span>
                </span>
              </label>
            )}
          </section>

          {isAuthor && (
            <section className="panel space-y-4">
              <fieldset className={needsCircle ? "rounded-xl p-2 ring-2 ring-tomato/30" : ""}>
                <legend className="label">Share with</legend>
                {circles.length ? (
                  <div className="space-y-1">
                    {circles.map((c) => (
                      <label key={c.id} className="flex min-h-11 items-center gap-3">
                        <input type="hidden" name="circle_option" value={c.id} />
                        <input
                          type="checkbox"
                          name="circle"
                          value={c.id}
                          checked={chosen.includes(c.id)}
                          onChange={(e) => setChosen((cur) => (e.target.checked ? [...cur, c.id] : cur.filter((x) => x !== c.id)))}
                          className="size-5 accent-tomato"
                        />
                        <span>
                          {c.name}
                          {c.detail && <span className="block text-sm text-ink-soft">{c.detail}</span>}
                        </span>
                      </label>
                    ))}
                    {needsCircle && <p className="text-sm font-semibold text-tomato">Choose at least one circle.</p>}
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

          <FormMessage state={state?.savedId ? undefined : state} />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButtonGate
              blocked={checkRequired && (!v.title.trim() || !v.ingredients_text.trim() || !v.steps_text.trim() || needsCircle)}
            >
              {batch
                ? lastStep
                  ? "Save recipe"
                  : `Save and go to recipe ${batch.index + 2} of ${batch.total}`
                : recipeId
                  ? "Save changes"
                  : "Save recipe"}
            </SubmitButtonGate>
            {batch && (
              <button type="button" className="btn-secondary" onClick={batch.onSkip}>
                {lastStep ? "Skip this one" : "Skip this one for now"}
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}

/** The save button, disabled with a reason while a required field is empty. */
function SubmitButtonGate({ blocked, children }: { blocked: boolean; children: React.ReactNode }) {
  if (!blocked) return <SubmitButton pendingText="Saving…">{children}</SubmitButton>;
  return (
    <>
      <button type="submit" className="btn-primary" disabled aria-describedby="save-blocked">
        {children}
      </button>
      <span id="save-blocked" className="text-sm text-tomato">Fill in the fields outlined in red first.</span>
    </>
  );
}
