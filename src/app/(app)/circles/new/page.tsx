import type { Metadata } from "next";
import { requireMember } from "@/lib/auth";
import { bringableRecipes } from "@/lib/queries";
import { RecipePicker } from "@/components/RecipePicker";
import { NewCircleForm } from "./NewCircleForm";

export const metadata: Metadata = { title: "Start a circle" };

export default async function NewCirclePage() {
  const { supabase, userId } = await requireMember("/circles/new");
  const recipes = await bringableRecipes(supabase, userId);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Start a circle</h1>
        <p className="mt-1 text-ink-soft">A circle is a private group: your side of the family, the in-laws, a supper club.</p>
      </div>
      <NewCircleForm picker={<RecipePicker recipes={recipes} />} />
    </div>
  );
}
