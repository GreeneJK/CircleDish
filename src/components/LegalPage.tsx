import { Logo } from "@/components/Logo";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <Logo />
      <article className="mt-10 space-y-4 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="rounded-xl bg-butter-soft px-4 py-3 text-sm">Draft for the family preview. Have these reviewed before Circle Dish opens to people outside the family.</p>
        {children}
      </article>
    </main>
  );
}
