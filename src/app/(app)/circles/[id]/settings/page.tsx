import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { deleteCircle, leaveCircle, removeMember, setMemberRole, transferOwnership } from "../../actions";
import { CircleDetailsForm } from "./CircleDetailsForm";
import { removeLabel, restoreLabel } from "./label-actions";
import { countLabels } from "@/lib/labels";

export const metadata: Metadata = { title: "Circle settings" };

export default async function CircleSettingsPage({ params, searchParams }: PageProps<"/circles/[id]/settings">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, userId } = await requireMember(`/circles/${id}/settings`);
  const { data: circle } = await supabase.from("circles").select("*").eq("id", id).maybeSingle();
  if (!circle) notFound();
  const { data: members } = await supabase
    .from("circle_members")
    .select("role, user_id, joined_at, profiles(display_name)")
    .eq("circle_id", id)
    .order("joined_at");
  const myRole = members?.find((m) => m.user_id === userId)?.role;
  const isOwner = myRole === "owner";
  const isAdmin = isOwner || myRole === "admin";

  const [{ data: tagRows }, { data: hiddenRows }] = isOwner
    ? await Promise.all([
        supabase.from("recipe_circles").select("recipes(tags)").eq("circle_id", id),
        supabase.from("circle_hidden_tags").select("tag").eq("circle_id", id).order("tag"),
      ])
    : [{ data: [] }, { data: [] }];
  const removed = (hiddenRows ?? []).map((h) => h.tag);
  const labels = countLabels((tagRows ?? []).map((r) => r.recipes?.tags), new Set(removed));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={`/circles/${id}`} className="text-sm text-ink-soft">← {circle.name}</Link>
        <h1 className="mt-1 text-3xl font-semibold">Circle settings</h1>
      </div>

      {isAdmin && (
        <section className="panel">
          <h2 className="mb-4 text-xl font-semibold">Details</h2>
          <CircleDetailsForm circle={circle} />
        </section>
      )}

      {isOwner && (
        <section className="panel space-y-4" aria-labelledby="labels-heading">
          <div>
            <h2 id="labels-heading" className="text-xl font-semibold">Labels</h2>
            <p className="hint mt-1">
              Remove a label you don&apos;t need and it disappears from this circle&apos;s filters and recipe pages, now and on recipes added later.
              The recipes themselves aren&apos;t changed, and other circles still see their labels. Only you, as the owner, see this.
            </p>
          </div>
          {labels.length ? (
            <ul className="flex flex-wrap gap-2">
              {labels.map(({ tag, count }) => (
                <li key={tag}>
                  <form action={removeLabel} className="chip gap-1 pr-1">
                    <input type="hidden" name="circle_id" value={id} />
                    <input type="hidden" name="tag" value={tag} />
                    <span>#{tag}</span>
                    <span className="text-ink-soft">{count}</span>
                    <button className="ml-1 inline-flex size-7 items-center justify-center rounded-full text-lg text-tomato hover:bg-tomato/10" aria-label={`Remove label ${tag}`} title="Remove label">×</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-soft">{removed.length ? "Every label here has been removed." : "No labels yet. They show up as recipes get tags."}</p>
          )}
          {removed.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold">Removed labels</h3>
              <ul className="flex flex-wrap gap-2">
                {removed.map((tag) => (
                  <li key={tag}>
                    <form action={restoreLabel} className="chip gap-1 pr-1 text-ink-soft">
                      <input type="hidden" name="circle_id" value={id} />
                      <input type="hidden" name="tag" value={tag} />
                      <span className="line-through">#{tag}</span>
                      <button className="ml-1 rounded-full px-1.5 text-sm text-tomato underline" aria-label={`Put back label ${tag}`}>Put back</button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="panel">
        <h2 className="mb-4 text-xl font-semibold">People</h2>
        <ul className="divide-y divide-line">
          {(members ?? []).map((m) => {
            const self = m.user_id === userId;
            return (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="font-semibold">{m.profiles?.display_name || "New member"}{self && " (you)"}</div>
                  <div className="text-sm text-ink-soft">{m.role}</div>
                </div>
                {!self && m.role !== "owner" && (
                  <div className="flex flex-wrap gap-1">
                    {isOwner && (
                      <form action={setMemberRole}>
                        <input type="hidden" name="circle_id" value={id} />
                        <input type="hidden" name="user_id" value={m.user_id} />
                        <input type="hidden" name="role" value={m.role === "admin" ? "member" : "admin"} />
                        <button className="btn-quiet text-sm">{m.role === "admin" ? "Make member" : "Make admin"}</button>
                      </form>
                    )}
                    {isOwner && (
                      <form action={transferOwnership}>
                        <input type="hidden" name="circle_id" value={id} />
                        <input type="hidden" name="user_id" value={m.user_id} />
                        <button className="btn-quiet text-sm">Make owner</button>
                      </form>
                    )}
                    {isAdmin && (
                      <form action={removeMember}>
                        <input type="hidden" name="circle_id" value={id} />
                        <input type="hidden" name="user_id" value={m.user_id} />
                        <button className="btn-quiet text-sm text-tomato">Remove</button>
                      </form>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="hint mt-3">When someone leaves or is removed, the recipes they shared stay in the circle. The owner and admins can then edit or remove them.</p>
      </section>

      <section className="panel space-y-3">
        <h2 className="text-xl font-semibold">Leave</h2>
        <p className="text-ink-soft">
          {isOwner ? "If you leave, ownership passes to the longest-standing admin, or else the longest-standing member. " : ""}
          Recipes you shared here stay in the circle.
        </p>
        <form action={leaveCircle}>
          <input type="hidden" name="circle_id" value={id} />
          <button className="btn-secondary">Leave {circle.name}</button>
        </form>
      </section>

      {isOwner && (
        <section className="panel space-y-3 border-tomato/40">
          <h2 className="text-xl font-semibold text-tomato">Delete this circle</h2>
          <p className="text-ink-soft">This removes the circle, its comments and circle photos for everyone. Recipes are not deleted; they stay with their authors and other circles.</p>
          <form action={deleteCircle} className="space-y-2">
            <input type="hidden" name="circle_id" value={id} />
            {sp.confirm && <p className="text-tomato">Type &quot;delete&quot; to confirm.</p>}
            <input name="confirm" className="field" placeholder='Type "delete" to confirm' autoComplete="off" />
            <button className="btn bg-tomato text-white">Delete circle</button>
          </form>
        </section>
      )}
    </div>
  );
}
