import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getProfile, getUserId, safeNext } from "@/lib/auth";
import { WelcomeForm } from "./WelcomeForm";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  if (!(await getUserId())) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  const profile = await getProfile();
  if (profile?.terms_accepted_at && profile.display_name) redirect(next);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">
      <Logo href="/home" />
      <div className="mt-12 space-y-6">
        <div>
          <h1 className="text-3xl font-semibold">Pull up a chair</h1>
          <p className="mt-2 text-ink-soft">Two quick things and you&apos;re in.</p>
        </div>
        <div className="panel">
          <WelcomeForm next={next} defaultName={profile?.display_name ?? ""} />
        </div>
      </div>
    </main>
  );
}
