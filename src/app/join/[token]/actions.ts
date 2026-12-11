"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function acceptInvite(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invite", { p_token: token });
  // 42501: the invite was sent to a different email address.
  if (error?.code === "42501") redirect(`/join/${encodeURIComponent(token)}?error=email`);
  if (error || !data) redirect(`/join/${encodeURIComponent(token)}?error=1`);
  redirect(`/circles/${data}`);
}
