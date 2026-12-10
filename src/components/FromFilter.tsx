"use client";
import { useRouter } from "next/navigation";

/** "Who it's from" filter as one dropdown, for circles with many names. */
export function FromFilter({ names, current, hrefFor }: { names: string[]; current?: string; hrefFor: Record<string, string> }) {
  const router = useRouter();
  return (
    <label className="inline-flex items-center gap-2">
      <span className="sr-only">Show recipes from</span>
      <select
        className={`chip appearance-auto pr-2 ${current ? "chip-on" : ""}`}
        value={current ?? ""}
        onChange={(e) => router.push(hrefFor[e.target.value] ?? hrefFor[""])}
      >
        <option value="">From anyone</option>
        {names.map((n) => (
          <option key={n} value={n}>
            from {n}
          </option>
        ))}
      </select>
    </label>
  );
}
