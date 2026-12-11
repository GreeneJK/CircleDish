import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { bringableRecipes, myCircles } from "@/lib/queries";
import { RecipePicker } from "@/components/RecipePicker";
import { SubmitButton } from "@/components/SubmitButton";
import { bringRecipes } from "../../actions";

export const metadata: Metadata = { title: "Bring recipes" };

export default async function BringPage({ params }: PageProps<"/circles/[id]/bring">) {
  const { id } = await params;
  const { supabase, userId } = await requireMember(`/circles/${id}/bring`);
  const { data: circle } = await supabase.from("circles").select("id, name").eq("id", id).maybeSingle();
  if (!circle) notFound();
  const [recipes, mine] = await Promise.all([bringableRecipes(supabase, userId, id), myCircles(supabase, userId)]);
  const detail = mine.find((c) => c.id === id)?.detail;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={`/circles/${id}`} className="text-sm text-ink-soft">← {circle.name}</Link>
        <h1 className="mt-1 text-3xl font-semibold">Bring recipes into {circle.name}</h1>
        {detail && <p className="text-sm text-ink-soft">The {circle.name} {detail}</p>}
        <p className="mt-1 text-ink-soft">Your own recipes can always come along. Recipes others added come along only if they marked them Shareable.</p>
      </div>
      <form action={bringRecipes} className="panel space-y-4">
        <input type="hidden" name="circle_id" value={id} />
        <RecipePicker recipes={recipes} preselectMine />
        {recipes.length > 0 && <SubmitButton>Add to {circle.name}</SubmitButton>}
      </form>
    </div>
  );
}
