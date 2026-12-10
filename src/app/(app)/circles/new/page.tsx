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
        <p className="mt-2 text-ink-soft">A circle is a private group to share your best eats with:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
          <li>Every family recipe in one place, from stained index cards to the ones in the group chat.</li>
          <li>The original card, the story behind it and who it&apos;s from stay with each recipe.</li>
          <li>Only the people you invite can see it: your side of the family, the in-laws, a supper club.</li>
          <li>Everyone can add recipes, say they made it, and leave a tip or a photo.</li>
        </ul>
      </div>
      <NewCircleForm picker={<RecipePicker recipes={recipes} />} />
    </div>
  );
}
