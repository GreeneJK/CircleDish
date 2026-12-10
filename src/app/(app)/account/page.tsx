import type { Metadata } from "next";
import { requireMember } from "@/lib/auth";
import { DeleteAccountForm, NameForm } from "./AccountForms";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const { profile, supabase } = await requireMember("/account");
  const { data: claims } = await supabase.auth.getClaims();
  const email = (claims?.claims?.email as string | undefined) ?? "";
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-semibold">Your account</h1>
      <section className="panel space-y-2">
        <p className="text-ink-soft">Signed in as {email}</p>
        <NameForm name={profile.display_name} />
      </section>
      <section className="panel space-y-3">
        <h2 className="text-xl font-semibold">Install on your phone</h2>
        <p className="text-ink-soft">
          On iPhone, tap the Share button in Safari, then &quot;Add to Home Screen&quot;. On Android, open the Chrome menu and tap &quot;Install app&quot;. Circle Dish then opens like an app.
        </p>
      </section>
      <section className="panel space-y-3">
        <h2 className="text-xl font-semibold">Your recipes</h2>
        <p className="text-ink-soft">Download every recipe you&apos;ve added as a .zip file, with one ready-to-print PDF per recipe and the original cards included.</p>
        <a href="/api/export" className="btn-secondary">Export my recipes</a>
      </section>
      <section className="panel space-y-3">
        <form action="/auth/signout" method="post">
          <button className="btn-secondary">Sign out</button>
        </form>
      </section>
      <section className="panel space-y-3 border-tomato/40">
        <h2 className="text-xl font-semibold text-tomato">Delete your account</h2>
        <p className="text-ink-soft">
          Your login and profile are removed. Your recipes are not deleted: they stay in the circles you shared them with, visible only to those circles, with your name kept on them.
        </p>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
