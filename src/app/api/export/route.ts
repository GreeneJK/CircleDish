import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Download every recipe you added (and the circles they're in) as JSON. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return NextResponse.redirect(new URL("/sign-in", request.url));

  const circleId = new URL(request.url).searchParams.get("circle");
  let query = supabase
    .from("recipes")
    .select("title, summary, credit_name, credit_note, origin_story, servings, prep_minutes, cook_minutes, ingredients, steps, tags, notes, visibility, author_name, created_at, updated_at, recipe_circles(circles(name))");
  if (circleId) {
    // Whole-circle export: owners only.
    const { data: me } = await supabase.from("circle_members").select("role").eq("circle_id", circleId).eq("user_id", userId).maybeSingle();
    if (me?.role !== "owner") return NextResponse.json({ error: "Only the circle owner can export the whole circle." }, { status: 403 });
    const { data: ids } = await supabase.from("recipe_circles").select("recipe_id").eq("circle_id", circleId);
    query = query.in("id", (ids ?? []).map((r) => r.recipe_id));
  } else {
    query = query.eq("author_id", userId);
  }
  const { data, error } = await query.order("title");
  if (error) return NextResponse.json({ error: "Export failed." }, { status: 500 });

  const body = JSON.stringify({ exported_at: new Date().toISOString(), recipes: data }, null, 2);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="circledish-${circleId ? "circle" : "my-recipes"}-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
