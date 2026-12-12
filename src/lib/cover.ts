/** Which photo is a recipe's main picture (its cover on recipe cards). No browser or server imports, so it can be tested. */

const isPdfPath = (path: string) => path.toLowerCase().endsWith(".pdf");

type Photo = { kind: "original" | "food"; storage_path: string };

/** The cover is the first photo by position that can be shown as a picture. A PDF original can't be one. */
export function pickCover<P extends Photo>(byPosition: P[]): P | null {
  return byPosition.find((p) => !isPdfPath(p.storage_path)) ?? null;
}

/** Whether a food photo is the main picture today, which is what the "use the food photo" box starts as. */
export function foodIsCover(byPosition: Photo[]): boolean {
  const cover = pickCover(byPosition);
  return !cover || cover.kind === "food";
}

/**
 * New order for a recipe's photos: food photos first when one should be the main picture, else the original card
 * first. Each group keeps its own order.
 */
export function coverOrder<P extends Photo>(byPosition: P[], foodFirst: boolean): P[] {
  const foods = byPosition.filter((p) => p.kind === "food");
  const originals = byPosition.filter((p) => p.kind !== "food");
  return foodFirst ? [...foods, ...originals] : [...originals, ...foods];
}
