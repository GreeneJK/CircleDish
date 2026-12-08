import Link from "next/link";

export function Logo({ href = "/", size = 36 }: { href?: string; size?: number }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-ink no-underline" aria-label="Circle Dish home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/mark.svg" alt="" width={size} height={size} />
      <span className="font-serif text-xl font-semibold tracking-tight">Circle Dish</span>
    </Link>
  );
}
