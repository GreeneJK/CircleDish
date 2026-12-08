import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { loadRecipe } from "@/lib/recipe-data";
import { CookMode } from "./CookMode";

export const metadata: Metadata = { title: "Cook" };

export default async function CookPage({ params, searchParams }: PageProps<"/recipes/[id]/cook">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, userId } = await requireMember(`/recipes/${id}/cook`);
  const data = await loadRecipe(supabase, id, userId);
  if (!data) notFound();
  const circle = typeof sp.circle === "string" ? sp.circle : data.circles[0]?.id;
  const back = `/recipes/${id}${circle ? `?circle=${circle}` : ""}`;
  return (
    <CookMode
      title={data.recipe.title}
      servings={data.recipe.servings}
      ingredients={data.ingredients}
      steps={data.steps}
      backHref={back}
      madeItHref={`${back}#table-talk`}
    />
  );
}
