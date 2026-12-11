"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { normaliseLabel } from "@/lib/labels";

const uuid = z.uuid();

// Only the circle owner may do these; row level security enforces it, these just ask.

export async function removeLabel(formData: FormData) {
  const { supabase, userId } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const tag = normaliseLabel(formData.get("tag"));
  if (!tag) return;
  await supabase
    .from("circle_hidden_tags")
    .upsert({ circle_id: circleId, tag, hidden_by: userId }, { onConflict: "circle_id,tag", ignoreDuplicates: true });
  revalidatePath(`/circles/${circleId}`, "layout");
}

export async function restoreLabel(formData: FormData) {
  const { supabase } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const tag = normaliseLabel(formData.get("tag"));
  if (!tag) return;
  await supabase.from("circle_hidden_tags").delete().eq("circle_id", circleId).eq("tag", tag);
  revalidatePath(`/circles/${circleId}`, "layout");
}
