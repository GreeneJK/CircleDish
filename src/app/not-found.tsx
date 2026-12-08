import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 className="text-3xl font-semibold">Nothing on this plate</h1>
      <p className="mt-2 text-ink-soft">This page doesn&apos;t exist, or it belongs to a circle you&apos;re not in.</p>
      <Link href="/home" className="btn-primary mt-6">Back to your circles</Link>
    </main>
  );
}
