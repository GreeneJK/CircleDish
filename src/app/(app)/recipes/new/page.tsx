import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { myCircles } from "@/lib/queries";
import { RecipeEditor } from "@/components/RecipeEditor";

export const metadata: Metadata = { title: "Add a recipe" };

export default async function NewRecipePage({ searchParams }: PageProps<"/recipes/new">) {
  const sp = await searchParams;
  const { supabase, userId } = await requireMember("/recipes/new");
  const circles = await myCircles(supabase, userId);
  const circle = typeof sp.circle === "string" && circles.some((c) => c.id === sp.circle) ? sp.circle : undefined;
  const mode = sp.mode === "snap" ? "snap" : sp.mode === "type" ? "type" : undefined;
  const q = (m: string) => `/recipes/new?mode=${m}${circle ? `&circle=${circle}` : ""}`;

  if (!circles.length) {
    return (
      <div className="panel mx-auto max-w-xl space-y-3 text-center">
        <h1 className="text-2xl font-semibold">Start a circle first</h1>
        <p className="text-ink-soft">Recipes live in circles. Start one for your family, or open an invite link someone sent you.</p>
        <Link href="/circles/new" className="btn-primary">Start a circle</Link>
      </div>
    );
  }

  if (!mode) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-3xl font-semibold">Add a recipe</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href={q("snap")} className="panel block hover:border-tomato">
            <h2 className="text-xl font-semibold text-tomato">Snap a recipe card</h2>
            <p className="mt-1 text-ink-soft">Take a photo of a handwritten card or cookbook page. We&apos;ll type it up for you to check.</p>
          </Link>
          <Link href={q("type")} className="panel block hover:border-tomato">
            <h2 className="text-xl font-semibold">Type it in</h2>
            <p className="mt-1 text-ink-soft">Paste or type the ingredients and steps.</p>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/recipes/new${circle ? `?circle=${circle}` : ""}`} className="text-sm text-ink-soft">← Add a recipe</Link>
        <h1 className="mt-1 text-3xl font-semibold">{mode === "snap" ? "Snap a recipe card" : "Type in a recipe"}</h1>
      </div>
      <RecipeEditor
        userId={userId}
        circles={circles}
        selectedCircles={circle ? [circle] : circles.length === 1 ? [circles[0].id] : []}
        backCircle={circle}
        snap={mode === "snap"}
      />
    </div>
  );
}
