"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { coverOrder } from "@/lib/cover";
import { isOwnPath } from "@/lib/media";
import { isPdfPath } from "@/lib/files";
import { parseIngredients, parseSteps, parseTags } from "@/lib/recipe";
import type { FormState } from "@/components/FormMessage";

const uuid = z.uuid();

function str(formData: FormData, key: string, max: number) {
  const v = String(formData.get(key) ?? "").trim();
  return v ? v.slice(0, max) : null;
}

function minutes(formData: FormData, key: string) {
  const v = String(formData.get(key) ?? "").trim();
  if (!v) return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 && n <= 10000 ? n : null;
}

export async function saveRecipe(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember();
  const existingId = formData.get("recipe_id") ? uuid.parse(formData.get("recipe_id")) : null;

  const title = str(formData, "title", 200);
  if (!title) return { error: "Give the recipe a name." };
  const ingredients = parseIngredients(String(formData.get("ingredients_text") ?? ""));
  const steps = parseSteps(String(formData.get("steps_text") ?? ""));
  if (!existingId && !ingredients.some((sec) => sec.items.length)) return { error: "Add the ingredients." };
  if (!existingId && !steps.some((sec) => sec.steps.length)) return { error: "Add the steps." };
  const visibility: "private" | "shareable" = formData.get("visibility") === "private" ? "private" : "shareable";

  const fields = {
    title,
    summary: str(formData, "summary", 2000),
    credit_name: str(formData, "credit_name", 120),
    credit_note: str(formData, "credit_note", 200),
    origin_story: str(formData, "origin_story", 20000),
    servings: str(formData, "servings", 60),
    prep_minutes: minutes(formData, "prep_minutes"),
    cook_minutes: minutes(formData, "cook_minutes"),
    notes: str(formData, "notes", 5000),
    tags: parseTags(String(formData.get("tags") ?? "")),
    ingredients,
    steps,
  };

  const circleIds = formData.getAll("circle").map(String).filter((c) => uuid.safeParse(c).success);
  const originals = formData.getAll("original_photo").map(String).filter((p) => isOwnPath(p, userId));
  const foods = formData.getAll("food_photo").map(String).filter((p) => isOwnPath(p, userId) && !isPdfPath(p));
  const removePhotos = formData.getAll("remove_photo").map(String).filter((p) => uuid.safeParse(p).success);
  const backTo = formData.get("back_circle") ? uuid.safeParse(formData.get("back_circle")) : null;

  let recipeId: string;
  if (existingId) {
    recipeId = existingId;
    const { data: current } = await supabase.from("recipes").select("author_id, visibility").eq("id", recipeId).single();
    if (!current) return { error: "Recipe not found." };
    const isAuthor = current.author_id === userId;
    // Visibility can go Private -> Shareable, never back (enforced in the database too).
    const update = isAuthor && current.visibility === "private" ? { ...fields, visibility } : fields;
    const { data: updated, error } = await supabase.from("recipes").update(update).eq("id", recipeId).select("id");
    if (error || !updated?.length) return { error: "You can't edit this recipe." };

    if (isAuthor) {
      const { data: shared } = await supabase.from("recipe_circles").select("circle_id").eq("recipe_id", recipeId);
      const have = new Set((shared ?? []).map((s) => s.circle_id));
      const want = new Set(circleIds);
      const toAdd = circleIds.filter((c) => !have.has(c));
      const toRemove = [...have].filter((c) => !want.has(c) && formData.getAll("circle_option").includes(c));
      if (toAdd.length)
        await supabase.from("recipe_circles").insert(toAdd.map((c) => ({ recipe_id: recipeId, circle_id: c, added_by: userId })));
      if (toRemove.length) await supabase.from("recipe_circles").delete().eq("recipe_id", recipeId).in("circle_id", toRemove);
    }
  } else {
    if (!circleIds.length) return { error: "Choose at least one circle to share this recipe with." };
    recipeId = randomUUID();
    const source = formData.get("source") === "card" ? "card" : "typed";
    const { error } = await supabase.from("recipes").insert({ id: recipeId, author_id: userId, visibility, source, ...fields });
    if (error) return { error: "We couldn't save the recipe. Please try again." };
    const { error: shareError } = await supabase
      .from("recipe_circles")
      .insert(circleIds.map((c) => ({ recipe_id: recipeId, circle_id: c, added_by: userId })));
    if (shareError) return { error: "Saved, but we couldn't share it to one of those circles." };
  }

  if (removePhotos.length) await supabase.from("recipe_photos").delete().in("id", removePhotos).eq("recipe_id", recipeId).is("circle_id", null);
  const { count } = await supabase.from("recipe_photos").select("id", { count: "exact", head: true }).eq("recipe_id", recipeId);
  let pos = count ?? 0;
  const photoRows = [
    ...originals.map((p) => ({ recipe_id: recipeId, kind: "original" as const, storage_path: p, uploaded_by: userId, position: pos++ })),
    ...foods.map((p) => ({ recipe_id: recipeId, kind: "food" as const, storage_path: p, uploaded_by: userId, position: pos++ })),
  ];
  if (photoRows.length) await supabase.from("recipe_photos").insert(photoRows);

  // The "use the food photo as the main picture" box: put food photos or the original card first.
  if (formData.get("cover_choice") === "1") {
    const { data: photos } = await supabase
      .from("recipe_photos")
      .select("id, kind, storage_path, position")
      .eq("recipe_id", recipeId)
      .is("circle_id", null)
      .order("position");
    const ordered = coverOrder(photos ?? [], formData.get("food_cover") === "1");
    const moves = ordered.map((p, i) => ({ id: p.id, position: i })).filter((m, i) => ordered[i].position !== m.position);
    await Promise.all(moves.map((m) => supabase.from("recipe_photos").update({ position: m.position }).eq("id", m.id)));
  }

  revalidatePath(`/recipes/${recipeId}`);
  revalidatePath("/recipes");
  if (formData.get("stay") === "1") return { savedId: recipeId };
  const circle = backTo?.success ? backTo.data : circleIds[0];
  redirect(`/recipes/${recipeId}${circle ? `?circle=${circle}` : ""}`);
}

export async function deleteRecipe(formData: FormData) {
  const { supabase } = await requireMember();
  const recipeId = uuid.parse(formData.get("recipe_id"));
  if (formData.get("confirm") !== "yes") redirect(`/recipes/${recipeId}/edit?confirmDelete=1`);
  await supabase.from("recipes").delete().eq("id", recipeId);
  revalidatePath("/recipes");
  redirect("/recipes");
}

export async function addComment(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember();
  const recipeId = uuid.parse(formData.get("recipe_id"));
  const circleId = uuid.parse(formData.get("circle_id"));
  const kind = z.enum(["comment", "made_it", "story"]).catch("comment").parse(formData.get("kind"));
  const body = String(formData.get("body") ?? "").trim().slice(0, 10000);
  const photo = String(formData.get("photo") ?? "");
  const photoPath = photo && isOwnPath(photo, userId) && !isPdfPath(photo) ? photo : null;
  if (!body && !photoPath) return { error: "Write something or add a photo." };

  const { error } = await supabase
    .from("recipe_comments")
    .insert({ recipe_id: recipeId, circle_id: circleId, author_id: userId, kind, body, photo_path: photoPath });
  if (error) return { error: "We couldn't post that. Please try again." };
  revalidatePath(`/recipes/${recipeId}`);
  return { ok: kind === "made_it" ? "Nice! Your circle will see you made it." : "Posted." };
}

export async function deleteComment(formData: FormData) {
  const { supabase } = await requireMember();
  const id = uuid.parse(formData.get("comment_id"));
  const recipeId = uuid.parse(formData.get("recipe_id"));
  await supabase.from("recipe_comments").delete().eq("id", id);
  revalidatePath(`/recipes/${recipeId}`);
}
