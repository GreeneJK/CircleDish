"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FormState } from "@/components/FormMessage";

export async function updateName(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember();
  const name = String(formData.get("display_name") ?? "").trim();
  if (!name || name.length > 80) return { error: "Names need 1 to 80 characters." };
  const { error } = await supabase.from("profiles").update({ display_name: name }).eq("id", userId);
  if (error) return { error: "Couldn't save. Please try again." };
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

/** Deletes the login. Recipes stay in their circles (author is cleared, the name snapshot remains). */
export async function deleteAccount(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember();
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== "delete my account")
    return { error: 'Type "delete my account" to confirm.' };
  const admin = createAdminClient();
  if (!admin) return { error: "Account deletion isn't switched on yet. Ask Jeremy to remove your account." };
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: "Something went wrong. Please try again." };
  await supabase.auth.signOut();
  redirect("/");
}
