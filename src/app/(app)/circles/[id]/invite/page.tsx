import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { myCircles } from "@/lib/queries";
import { siteUrl } from "@/lib/env";
import { CopyShare } from "@/components/CopyShare";
import { createInviteLink, revokeInvite } from "../../actions";
import { EmailInviteForm } from "./EmailInviteForm";
import { LocalDate } from "@/components/LocalDate";

export const metadata: Metadata = { title: "Invite" };

export default async function InvitePage({ params, searchParams }: PageProps<"/circles/[id]/invite">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, userId } = await requireMember(`/circles/${id}/invite`);
  const { data: circle } = await supabase.from("circles").select("id, name, members_can_invite").eq("id", id).maybeSingle();
  if (!circle) notFound();
  const { data: me } = await supabase.from("circle_members").select("role").eq("circle_id", id).eq("user_id", userId).single();
  const isAdmin = me?.role === "owner" || me?.role === "admin";
  const canInvite = isAdmin || circle.members_can_invite;

  const detail = (await myCircles(supabase, userId)).find((c) => c.id === id)?.detail;
  const now = new Date().toISOString();
  const { data: invites } = await supabase
    .from("circle_invites")
    .select("*")
    .eq("circle_id", id)
    .is("revoked_at", null)
    .gt("expires_at", now)
    .order("created_at", { ascending: false });

  const active = (invites ?? []).filter((i) => i.max_uses === null || i.use_count < i.max_uses);
  const shareLink = active.find((i) => !i.email && (isAdmin || i.created_by === userId));
  const emailLinks = active.filter((i) => i.email && (isAdmin || i.created_by === userId));
  const base = siteUrl();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={`/circles/${id}`} className="text-sm text-ink-soft">← {circle.name}{detail ? ` (${detail})` : ""}</Link>
        <h1 className="mt-1 text-3xl font-semibold">{sp.new ? "Your circle is ready." : "Invite people"}</h1>
        {sp.new && <p className="mt-1 text-ink-soft">Invite the family now, or add your first recipe and invite them later.</p>}
      </div>

      {!canInvite ? (
        <p className="panel">Only the owner and admins can invite people to this circle.</p>
      ) : (
        <>
          <section className="panel space-y-4">
            <h2 className="text-xl font-semibold">Share a link</h2>
            <p className="text-ink-soft"><strong className="text-ink">Anyone with this link can join</strong> after signing in. Text it to the family group chat. To invite one person only, use email below: those links only work for the address they were sent to.</p>
            {shareLink ? (
              <>
                <CopyShare url={`${base}/join/${shareLink.token}`} circleName={circle.name} />
                <form action={revokeInvite}>
                  <input type="hidden" name="circle_id" value={id} />
                  <input type="hidden" name="invite_id" value={shareLink.id} />
                  <button className="text-sm text-ink-soft underline">Turn this link off</button>
                  <span className="ml-2 text-sm text-ink-soft">Expires <LocalDate iso={shareLink.expires_at} />.</span>
                </form>
              </>
            ) : (
              <form action={createInviteLink}>
                <input type="hidden" name="circle_id" value={id} />
                <button className="btn-primary">Create an invite link</button>
              </form>
            )}
          </section>

          <section className="panel space-y-4">
            <h2 className="text-xl font-semibold">Invite by email</h2>
            <EmailInviteForm circleId={id} />
            {emailLinks.length > 0 && (
              <div>
                <h3 className="mt-4 font-semibold">Waiting to join</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {emailLinks.map((i) => (
                    <li key={i.id} className="rounded-xl border border-line p-3">
                      <div className="font-semibold">{i.email}</div>
                      <div className="break-all font-mono text-ink-soft">{`${base}/join/${i.token}`}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {sp.new && <Link href={`/recipes/new?circle=${id}`} className="btn-primary">Add your first recipe</Link>}
        <Link href={`/circles/${id}`} className="btn-secondary">{sp.new ? "Go to the circle" : "Back to the circle"}</Link>
      </div>
    </div>
  );
}
