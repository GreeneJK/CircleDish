import { NextResponse } from "next/server";
import { zipSync } from "fflate";
import { createClient } from "@/lib/supabase/server";
import { MEDIA_BUCKET } from "@/lib/media";
import { isPdfPath } from "@/lib/files";
import { asIngredientSections, asStepSections } from "@/lib/recipe";
import { recipePdf, type PdfRecipe } from "@/lib/recipe-pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Safe, readable file name for a recipe. */
function fileName(title: string, used: Set<string>) {
  const base = (title || "Untitled recipe").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Recipe";
  let name = base;
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base} (${i})`;
  used.add(name.toLowerCase());
  return name;
}

function imageFormat(path: string): "jpg" | "png" | null {
  const p = path.toLowerCase();
  if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "jpg";
  if (p.endsWith(".png")) return "png";
  return null; // WebP and others can't go in a PDF; the recipe still exports.
}

/**
 * Download every recipe you added as a .zip with one formatted PDF per recipe.
 * Original cards that are photos go on their own page; originals that are PDFs ride along as their own file.
 * ?circle=<id> exports the whole circle (owners only).
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return NextResponse.redirect(new URL("/sign-in", request.url));

  const circleId = new URL(request.url).searchParams.get("circle");
  let query = supabase
    .from("recipes")
    .select("id, title, summary, credit_name, credit_note, origin_story, servings, prep_minutes, cook_minutes, ingredients, steps, tags, notes, author_name");
  if (circleId) {
    const { data: me } = await supabase.from("circle_members").select("role").eq("circle_id", circleId).eq("user_id", userId).maybeSingle();
    if (me?.role !== "owner") return NextResponse.json({ error: "Only the circle owner can export the whole circle." }, { status: 403 });
    const { data: ids } = await supabase.from("recipe_circles").select("recipe_id").eq("circle_id", circleId);
    query = query.in("id", (ids ?? []).map((r) => r.recipe_id));
  } else {
    query = query.eq("author_id", userId);
  }
  const { data: recipes, error } = await query.order("title");
  if (error) return NextResponse.json({ error: "Export failed." }, { status: 500 });

  const ids = (recipes ?? []).map((r) => r.id);
  const { data: photos } = ids.length
    ? await supabase.from("recipe_photos").select("recipe_id, kind, storage_path, position").in("recipe_id", ids).is("circle_id", null).order("position")
    : { data: [] };

  const download = async (path: string) => {
    const { data } = await supabase.storage.from(MEDIA_BUCKET).download(path);
    return data ? Buffer.from(await data.arrayBuffer()) : null;
  };

  const files: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  for (const r of recipes ?? []) {
    const mine = (photos ?? []).filter((p) => p.recipe_id === r.id);
    const name = fileName(r.title, used);
    const originalImages: PdfRecipe["originalImages"] = [];
    let k = 0;
    for (const p of mine.filter((p) => p.kind === "original")) {
      const bytes = await download(p.storage_path);
      if (!bytes) continue;
      if (isPdfPath(p.storage_path)) {
        files[`${name} - original${++k > 1 ? ` ${k}` : ""}.pdf`] = bytes;
        continue;
      }
      const format = imageFormat(p.storage_path);
      if (format) originalImages.push({ data: bytes, format });
    }
    const food = mine.find((p) => p.kind === "food" && imageFormat(p.storage_path));
    const foodBytes = food ? await download(food.storage_path) : null;

    files[`${name}.pdf`] = await recipePdf({
      ...r,
      tags: r.tags,
      ingredients: asIngredientSections(r.ingredients),
      steps: asStepSections(r.steps),
      originalImages,
      foodImage: food && foodBytes ? { data: foodBytes, format: imageFormat(food.storage_path)! } : null,
    });
  }

  const date = new Date().toISOString().slice(0, 10);
  const zip = zipSync(files, { level: 0 });
  return new NextResponse(Buffer.from(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="circledish-${circleId ? "circle" : "my-recipes"}-${date}.zip"`,
    },
  });
}
