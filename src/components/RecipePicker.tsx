type PickRecipe = { id: string; title: string; credit_name: string | null; author_name: string; mine: boolean };

/** Checkbox list of recipes a member may bring into a circle: their own plus Shareable ones. */
export function RecipePicker({ recipes, name = "recipe", preselectMine = false }: { recipes: PickRecipe[]; name?: string; preselectMine?: boolean }) {
  if (!recipes.length) return <p className="text-ink-soft">No recipes to bring yet. You can add them once the circle is set up.</p>;
  const groups = [
    { label: "Your recipes", items: recipes.filter((r) => r.mine) },
    { label: "Shareable recipes from your other circles", items: recipes.filter((r) => !r.mine) },
  ].filter((g) => g.items.length);
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <fieldset key={g.label}>
          <legend className="mb-2 font-semibold">{g.label}</legend>
          <ul className="max-h-80 space-y-1 overflow-y-auto rounded-xl border border-line bg-paper p-2">
            {g.items.map((r) => (
              <li key={r.id}>
                <label className="flex min-h-12 items-center gap-3 rounded-lg px-2 hover:bg-card">
                  <input type="checkbox" name={name} value={r.id} defaultChecked={preselectMine && r.mine} className="size-5 accent-tomato" />
                  <span>
                    {r.title}
                    {(r.credit_name || !r.mine) && (
                      <span className="block text-sm text-ink-soft">{r.credit_name ? `from ${r.credit_name}` : `added by ${r.author_name}`}</span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ))}
    </div>
  );
}
