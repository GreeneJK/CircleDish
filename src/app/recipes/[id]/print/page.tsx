import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { loadRecipe } from "@/lib/recipe-data";
import { formatIngredient, formatMinutes } from "@/lib/recipe";
import { isPdfPath } from "@/lib/files";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: "Print" };

export default async function PrintPage({ params, searchParams }: PageProps<"/recipes/[id]/print">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, userId } = await requireMember(`/recipes/${id}/print`);
  const data = await loadRecipe(supabase, id, userId);
  if (!data) notFound();
  const { recipe, ingredients, steps, originals } = data;
  const withOriginal = sp.original === "1";
  const meta = [
    recipe.servings && `Serves ${recipe.servings}`,
    formatMinutes(recipe.prep_minutes) && `Prep ${formatMinutes(recipe.prep_minutes)}`,
    formatMinutes(recipe.cook_minutes) && `Cook ${formatMinutes(recipe.cook_minutes)}`,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-3xl bg-white px-8 py-8 text-[11pt] text-black print:p-0">
      <div className="no-print mb-6 flex flex-wrap items-center gap-3">
        <Link href={`/recipes/${id}`} className="btn-quiet">← Back</Link>
        <PrintButton />
        {originals.length > 0 && (
          <Link href={`/recipes/${id}/print${withOriginal ? "" : "?original=1"}`} className="btn-secondary">
            {withOriginal ? "Hide the original card" : "Include the original card"}
          </Link>
        )}
      </div>
      <article className="break-inside-avoid">
        {recipe.credit_name && <p className="font-hand text-2xl">from {recipe.credit_name}{recipe.credit_note ? `, ${recipe.credit_note}` : ""}</p>}
        <h1 className="text-3xl font-semibold">{recipe.title}</h1>
        {meta.length > 0 && <p className="mt-1">{meta.join(" · ")}</p>}
        <div className="mt-5 grid grid-cols-[2fr_3fr] gap-8">
          <section>
            <h2 className="mb-2 text-lg font-semibold">Ingredients</h2>
            {ingredients.map((s, i) => (
              <div key={i} className="mb-3">
                {s.title && <h3 className="font-sans text-xs font-semibold uppercase">{s.title}</h3>}
                <ul className="space-y-0.5">
                  {s.items.map((it, j) => <li key={j}>{formatIngredient(it)}</li>)}
                </ul>
              </div>
            ))}
          </section>
          <section>
            <h2 className="mb-2 text-lg font-semibold">Steps</h2>
            {steps.map((s, i) => (
              <div key={i} className="mb-3">
                {s.title && <h3 className="font-sans text-xs font-semibold uppercase">{s.title}</h3>}
                <ol className="list-decimal space-y-1.5 pl-5">
                  {s.steps.map((st, j) => <li key={j}>{st}</li>)}
                </ol>
              </div>
            ))}
          </section>
        </div>
        {recipe.notes && <p className="mt-4 border-t pt-3 whitespace-pre-line"><strong>Notes:</strong> {recipe.notes}</p>}
        {recipe.origin_story && <p className="mt-3 whitespace-pre-line italic">{recipe.origin_story}</p>}
        <p className="mt-6 text-xs text-neutral-500">From our Circle Dish recipe box</p>
      </article>
      {withOriginal &&
        originals.map((p) =>
          isPdfPath(p.storage_path) ? (
            <p key={p.id} className="mt-6 text-sm print:hidden">
              The original is a PDF, so it prints on its own.{" "}
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline">Open the PDF to print it</a>.
            </p>
          ) : (
            <div key={p.id} className="mt-6 break-before-page">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="Original recipe card" className="mx-auto max-h-[9in]" />
            </div>
          ),
        )}
    </div>
  );
}
