import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getProfile, getUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SubmitButton } from "@/components/SubmitButton";
import { acceptInvite } from "./actions";

export const metadata: Metadata = { title: "Join a circle" };

export default async function JoinPage({ params, searchParams }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const here = `/join/${token}`;
  if (!(await getUserId())) redirect(`/sign-in?next=${encodeURIComponent(here)}`);
  const profile = await getProfile();
  if (!profile?.terms_accepted_at || !profile.display_name) redirect(`/welcome?next=${encodeURIComponent(here)}`);

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_invite", { p_token: token });
  const invite = data?.[0];
  const { data: claims } = await supabase.auth.getClaims();
  const myEmail = typeof claims?.claims?.email === "string" ? claims.claims.email : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">
      <Logo href="/home" />
      <div className="mt-12">
        {!invite || !invite.valid ? (
          <div className="panel space-y-3">
            <h1 className="text-2xl font-semibold">This invite link has expired</h1>
            <p className="text-ink-soft">Ask the person who sent it for a new one.</p>
          </div>
        ) : invite.for_you === false ? (
          <div className="panel space-y-4">
            <h1 className="text-2xl font-semibold">This invite was sent to a different email</h1>
            <p>
              {invite.invited_by || "Someone"} sent this invite to <strong>{invite.invited_email_hint ?? "another address"}</strong>
              {myEmail && (
                <>
                  , but you&apos;re signed in as <strong>{myEmail}</strong>
                </>
              )}
              .
            </p>
            <p className="text-ink-soft">
              Sign in with the email it was sent to, or ask {invite.invited_by || "the person who sent it"} for a new invite.
            </p>
            <div className="flex flex-col gap-2">
              <form action="/auth/signout" method="post">
                <input type="hidden" name="next" value={here} />
                <button className="btn-primary w-full">Sign in with a different email</button>
              </form>
              <Link href="/home" className="btn-secondary w-full">Go to my circles</Link>
            </div>
          </div>
        ) : (
          <div className="panel space-y-5 text-center">
            <p className="text-ink-soft">{invite.invited_by ? `${invite.invited_by} invited you to` : "You're invited to"}</p>
            <h1 className="text-3xl font-semibold">{invite.circle_name}</h1>
            {invite.circle_description && <p className="text-ink-soft">{invite.circle_description}</p>}
            {invite.member_count !== null && (
              <p className="text-sm text-ink-soft">{invite.member_count} {invite.member_count === 1 ? "person is" : "people are"} already at the table.</p>
            )}
            {sp.error === "email" ? (
              <p className="text-tomato">This invite was sent to a different email address.</p>
            ) : (
              sp.error && <p className="text-tomato">We couldn&apos;t add you. The link may have just expired.</p>
            )}
            <form action={acceptInvite}>
              <input type="hidden" name="token" value={token} />
              <SubmitButton className="btn-primary w-full" pendingText="Joining…">Join {invite.circle_name}</SubmitButton>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
