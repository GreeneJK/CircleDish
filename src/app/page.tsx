import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getUserId } from "@/lib/auth";

export default async function Landing() {
  if (await getUserId()) redirect("/home");

  return (
    <main>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <Link href="/sign-in" className="btn-secondary">
          Sign in
        </Link>
      </header>

      <section className="mx-auto grid max-w-5xl items-center gap-12 px-5 pt-8 pb-16 md:grid-cols-2">
        <div className="space-y-6">
          <h1 className="text-4xl font-semibold md:text-5xl">Your family&apos;s living cookbook</h1>
          <p className="text-lg text-ink-soft">
            Recipes live on stained index cards, in text threads and in one relative&apos;s memory. Circle Dish keeps them in one private place, with the handwriting and the stories that make them yours.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/sign-in" className="btn-primary">
              Start your circle
            </Link>
          </div>
          <p className="text-sm text-ink-soft">Private and invite-only. Free while we&apos;re getting started.</p>
        </div>

        {/* A recipe card, the product's hero object */}
        <div className="relative mx-auto w-full max-w-sm">
          <div className="absolute inset-0 translate-x-3 translate-y-3 rotate-2 rounded-2xl bg-butter" aria-hidden />
          <div className="relative -rotate-1 rounded-2xl border border-line bg-card p-6 shadow-lg">
            <p className="credit">from Grandma Dolores, 1962</p>
            <h2 className="mt-1 text-2xl font-semibold">Sunday Lasagna</h2>
            <div className="mt-4 border-t border-dashed border-line pt-4 text-sm">
              <ul className="space-y-1">
                <li>1 lb ricotta</li>
                <li>2 cups mozzarella, shredded</li>
                <li>1 jar Grandpa&apos;s sauce</li>
                <li>12 lasagna noodles</li>
              </ul>
            </div>
            <p className="mt-4 rounded-xl bg-herb-soft px-3 py-2 text-sm text-herb">Made it · Sarah · &ldquo;Doubled the sauce, no regrets.&rdquo;</p>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-card">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 py-14 md:grid-cols-3">
          {[
            ["Take a pic of the card", "Take a picture of Grandma's handwritten card, or upload a photo or PDF. Circle Dish types it up for you to check, and keeps the original beside it."],
            ["Share with your circle", "Invite the family by text or email. Every recipe stays private to the circles you share it with."],
            ["Cook from your phone", "Big steps, a screen that stays awake, and a place to say you made it, with a photo and a tip."],
          ].map(([title, body]) => (
            <div key={title}>
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-ink-soft">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto flex max-w-5xl flex-wrap gap-4 px-5 py-8 text-sm text-ink-soft">
        <span>© {new Date().getFullYear()} Circle Dish</span>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
      </footer>
    </main>
  );
}
