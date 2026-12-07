import Link from "next/link";
import { Logo } from "@/components/Logo";
import { requireMember } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireMember();
  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <header className="no-print sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Logo href="/home" size={32} />
          <nav className="hidden items-center gap-1 md:flex">
            <Link href="/home" className="btn-quiet">Circles</Link>
            <Link href="/recipes" className="btn-quiet">My recipes</Link>
            <Link href="/account" className="btn-quiet">{profile.display_name}</Link>
            <Link href="/recipes/new" className="btn-primary ml-2">Add a recipe</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card md:hidden" aria-label="Main">
        <div className="mx-auto grid max-w-md grid-cols-4 text-center text-sm">
          <Link href="/home" className="flex min-h-16 flex-col items-center justify-center">Circles</Link>
          <Link href="/recipes" className="flex min-h-16 flex-col items-center justify-center">My recipes</Link>
          <Link href="/recipes/new" className="flex min-h-16 flex-col items-center justify-center font-semibold text-tomato">+ Add</Link>
          <Link href="/account" className="flex min-h-16 flex-col items-center justify-center">Me</Link>
        </div>
      </nav>
    </div>
  );
}
