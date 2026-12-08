import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { coverPhotos } from "@/lib/photos";
import { RecipeCard } from "@/components/RecipeCard";

export const metadata: Metadata = { title: "My recipes" };

export default async function MyRecipesPage() {
  const { supabase, userId } = await requireMember("/recipes");
  const { data } = await supabase
    .from("recipes")
    .select("id, title, credit_name, author_name, tags, visibility")
    .eq("author_id", userId)
    .order("updated_at", { ascending: false });
  const recipes = data ?? [];
  const covers = await coverPhotos(supabase, recipes.map((r) => r.id));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">My recipes</h1>
        <div className="flex gap-2">
          <a href="/api/export" className="btn-quiet">Export</a>
          <Link href="/recipes/new" className="btn-primary">Add a recipe</Link>
        </div>
      </div>
      {recipes.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((r) => (
            <RecipeCard key={r.id} href={`/recipes/${r.id}`} recipe={{ ...r, photoUrl: covers[r.id]?.url, isOriginal: covers[r.id]?.isOriginal }} />
          ))}
        </div>
      ) : (
        <p className="panel text-ink-soft">Recipes you add will show up here, whichever circles they&apos;re in.</p>
      )}
    </div>
  );
}
