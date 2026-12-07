"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserId, safeNext } from "@/lib/auth";
import type { FormState } from "@/components/FormMessage";

export async function completeWelcome(_: FormState, formData: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) redirect("/sign-in");
  const name = String(formData.get("display_name") ?? "").trim();
  if (!name) return { error: "Please tell us what your family calls you." };
  if (name.length > 80) return { error: "That name is a little long. Try a shorter one." };
  if (formData.get("terms") !== "on") return { error: "Please read and accept the terms to continue." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: name, terms_accepted_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) return { error: "Something went wrong saving your name. Please try again." };
  redirect(safeNext(String(formData.get("next") ?? "")));
}
