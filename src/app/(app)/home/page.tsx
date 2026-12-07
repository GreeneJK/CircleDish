import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";

export const metadata: Metadata = { title: "Your circles" };

export default async function HomePage() {
  const { supabase, profile, userId } = await requireMember("/home");
  const { data: memberships } = await supabase
    .from("circle_members")
    .select("role, circles(id, name, description, recipe_circles(count), circle_members(count))")
    .eq("user_id", userId)
    .order("joined_at", { ascending: true });

  const circles = (memberships ?? [])
    .map((m) => ({ role: m.role, circle: m.circles }))
    .filter((m): m is { role: typeof m.role; circle: NonNullable<typeof m.circle> } => Boolean(m.circle));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold">Hi, {profile.display_name}</h1>
        <p className="mt-1 text-ink-soft">{circles.length ? "Pick a circle to see what's cooking." : "Start a circle for your family, or ask someone to send you an invite link."}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {circles.map(({ circle, role }) => {
          const recipes = circle.recipe_circles?.[0]?.count ?? 0;
          const members = circle.circle_members?.[0]?.count ?? 0;
          return (
            <Link key={circle.id} href={`/circles/${circle.id}`} className="panel block transition hover:border-tomato">
              <h2 className="text-2xl font-semibold">{circle.name}</h2>
              {circle.description && <p className="mt-1 line-clamp-2 text-ink-soft">{circle.description}</p>}
              <p className="mt-3 text-sm text-ink-soft">
                {recipes} {recipes === 1 ? "recipe" : "recipes"} · {members} {members === 1 ? "person" : "people"}
                {role !== "member" && <span className="ml-2 rounded-full bg-butter-soft px-2 py-0.5 text-ink">{role}</span>}
              </p>
            </Link>
          );
        })}
        <Link href="/circles/new" className="flex min-h-32 items-center justify-center rounded-2xl border-2 border-dashed border-line p-5 text-lg font-semibold text-tomato hover:border-tomato">
          + Start a new circle
        </Link>
      </div>
    </div>
  );
}
