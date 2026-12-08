import Link from "next/link";

export type CardRecipe = {
  id: string;
  title: string;
  credit_name: string | null;
  author_name: string;
  tags: string[];
  photoUrl?: string;
  isOriginal?: boolean;
};

export function RecipeCard({ recipe, href }: { recipe: CardRecipe; href: string }) {
  return (
    <Link href={href} className="group block overflow-hidden rounded-2xl border border-line bg-card transition hover:border-tomato">
      <div className="aspect-[4/3] bg-butter-soft">
        {recipe.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={recipe.photoUrl} alt="" className={`size-full ${recipe.isOriginal ? "object-contain p-2" : "object-cover"}`} loading="lazy" />
        ) : (
          <div className="flex size-full items-center justify-center p-4 text-center font-serif text-2xl text-ink-soft/70">{recipe.title}</div>
        )}
      </div>
      <div className="p-4">
        <h3 className="text-lg font-semibold group-hover:text-tomato">{recipe.title}</h3>
        <p className="text-sm text-ink-soft">{recipe.credit_name ? `from ${recipe.credit_name}` : `added by ${recipe.author_name || "a former member"}`}</p>
      </div>
    </Link>
  );
}
