"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { sendInviteEmail } from "@/lib/email";
import { claimUsage } from "@/lib/usage";
import type { FormState } from "@/components/FormMessage";

const uuid = z.uuid();

export async function createCircle(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!name) return { error: "Give your circle a name." };
  if (name.length > 80) return { error: "That name is a little long (80 characters at most)." };

  const id = randomUUID();
  const { error } = await supabase.from("circles").insert({ id, name, description, owner_id: userId });
  if (error) return { error: "We couldn't create the circle. Please try again." };

  const picked = formData.getAll("recipe").map(String).filter((r) => uuid.safeParse(r).success);
  if (picked.length) {
    // Only own recipes, or published Shareable ones, may come along (RLS enforces this too).
    const { data: allowed } = await supabase
      .from("recipes")
      .select("id, author_id, visibility, status")
      .in("id", picked);
    const rows = (allowed ?? [])
      .filter((r) => r.author_id === userId || (r.visibility !== "private" && r.status === "published"))
      .map((r) => ({ recipe_id: r.id, circle_id: id, added_by: userId }));
    if (rows.length) await supabase.from("recipe_circles").insert(rows);
  }

  revalidatePath("/home");
  redirect(`/circles/${id}/invite?new=1`);
}

export async function updateCircle(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 80) return { error: "Circle names need 1 to 80 characters." };
  const { error } = await supabase
    .from("circles")
    .update({
      name,
      description: String(formData.get("description") ?? "").trim() || null,
      members_can_invite: formData.get("members_can_invite") === "on",
    })
    .eq("id", circleId);
  if (error) return { error: "Only the owner and admins can change the circle." };
  revalidatePath(`/circles/${circleId}`, "layout");
  return { ok: "Saved." };
}

export async function createInviteLink(formData: FormData) {
  const { supabase, userId } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  await supabase.from("circle_invites").insert({ circle_id: circleId, created_by: userId });
  revalidatePath(`/circles/${circleId}/invite`);
}

export async function revokeInvite(formData: FormData) {
  const { supabase } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const inviteId = uuid.parse(formData.get("invite_id"));
  await supabase.from("circle_invites").update({ revoked_at: new Date().toISOString() }).eq("id", inviteId);
  revalidatePath(`/circles/${circleId}/invite`);
}

export async function emailInvites(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId, profile } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const emails = String(formData.get("emails") ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const valid = Array.from(new Set(emails.filter((e) => z.email().safeParse(e).success))).slice(0, 25);
  if (!valid.length) return { error: "Add at least one email address." };

  const { data: circle } = await supabase.from("circles").select("name").eq("id", circleId).single();
  if (!circle) return { error: "Circle not found." };

  const tokens: { email: string; token: string }[] = [];
  for (const email of valid) {
    const { data, error } = await supabase
      .from("circle_invites")
      .insert({ circle_id: circleId, created_by: userId, email, max_uses: 1 })
      .select("token")
      .single();
    if (error || !data) return { error: "You don't have permission to invite people to this circle." };
    tokens.push({ email, token: data.token });
  }

  // Daily caps protect the shared email quota (it also carries everyone's sign-in links).
  // Over the cap, the personal links are still created so they can be copied and sent by hand.
  const usage = await claimUsage(supabase, "invite_email", tokens.length);
  const results =
    usage === "ok"
      ? await Promise.all(
          tokens.map((t) => sendInviteEmail({ to: t.email, token: t.token, circleName: circle.name, inviterName: profile.display_name })),
        )
      : [];
  revalidatePath(`/circles/${circleId}/invite`);
  const sent = results.filter((r) => r === "sent").length;
  if (sent === tokens.length) return { ok: `Invites sent to ${sent} ${sent === 1 ? "person" : "people"}.` };
  if (usage !== "ok") {
    return {
      ok: `Created ${tokens.length} personal invite ${tokens.length === 1 ? "link" : "links"} below. We've sent a lot of invite emails today, so copy each link and send it yourself.`,
    };
  }
  return {
    ok: `Created ${tokens.length} personal invite ${tokens.length === 1 ? "link" : "links"} below. Email isn't set up yet, so copy each link and send it yourself.`,
  };
}

export async function removeMember(formData: FormData) {
  const { supabase } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const memberId = uuid.parse(formData.get("user_id"));
  await supabase.from("circle_members").delete().eq("circle_id", circleId).eq("user_id", memberId);
  revalidatePath(`/circles/${circleId}`, "layout");
}

export async function setMemberRole(formData: FormData) {
  const { supabase } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const memberId = uuid.parse(formData.get("user_id"));
  const role = z.enum(["admin", "member"]).parse(formData.get("role"));
  await supabase.from("circle_members").update({ role }).eq("circle_id", circleId).eq("user_id", memberId);
  revalidatePath(`/circles/${circleId}`, "layout");
}

export async function transferOwnership(formData: FormData) {
  const { supabase } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const memberId = uuid.parse(formData.get("user_id"));
  await supabase.rpc("transfer_circle_ownership", { p_circle: circleId, p_new_owner: memberId });
  revalidatePath(`/circles/${circleId}`, "layout");
}

export async function leaveCircle(formData: FormData) {
  const { supabase, userId } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  await supabase.from("circle_members").delete().eq("circle_id", circleId).eq("user_id", userId);
  revalidatePath("/home");
  redirect("/home");
}

export async function deleteCircle(formData: FormData) {
  const { supabase } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  if (formData.get("confirm") !== "delete") redirect(`/circles/${circleId}/settings?confirm=1`);
  await supabase.from("circles").delete().eq("id", circleId);
  revalidatePath("/home");
  redirect("/home");
}

export async function removeRecipeFromCircle(formData: FormData) {
  const { supabase } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const recipeId = uuid.parse(formData.get("recipe_id"));
  await supabase.from("recipe_circles").delete().eq("circle_id", circleId).eq("recipe_id", recipeId);
  revalidatePath(`/circles/${circleId}`);
  redirect(`/circles/${circleId}`);
}

export async function bringRecipes(formData: FormData) {
  const { supabase, userId } = await requireMember();
  const circleId = uuid.parse(formData.get("circle_id"));
  const picked = formData.getAll("recipe").map(String).filter((r) => uuid.safeParse(r).success);
  if (picked.length) {
    const { data: allowed } = await supabase.from("recipes").select("id, author_id, visibility, status").in("id", picked);
    const rows = (allowed ?? [])
      .filter((r) => r.author_id === userId || (r.visibility !== "private" && r.status === "published"))
      .map((r) => ({ recipe_id: r.id, circle_id: circleId, added_by: userId }));
    if (rows.length) await supabase.from("recipe_circles").upsert(rows, { onConflict: "recipe_id,circle_id", ignoreDuplicates: true });
  }
  revalidatePath(`/circles/${circleId}`);
  redirect(`/circles/${circleId}`);
}
