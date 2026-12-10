"use client";
import { useRef } from "react";
import { unsureRanges } from "@/lib/card-draft";

/**
 * A textarea that marks hard-to-read words in place. A backdrop with the same box and font sits
 * behind a transparent textarea and paints <mark>s under the matching text.
 */
export function HighlightTextarea({
  unsure,
  className = "",
  value,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string; unsure: string[] }) {
  const backdrop = useRef<HTMLDivElement>(null);
  const ranges = unsure.length ? unsureRanges(value, unsure) : [];
  if (!ranges.length) return <textarea value={value} className={className} {...props} />;

  const parts: React.ReactNode[] = [];
  let at = 0;
  ranges.forEach(([a, b], i) => {
    if (a > at) parts.push(value.slice(at, a));
    parts.push(
      <mark key={i} className="rounded-sm bg-butter text-transparent">
        {value.slice(a, b)}
      </mark>,
    );
    at = b;
  });
  parts.push(value.slice(at) + "\n");

  return (
    <div className="relative">
      <div
        ref={backdrop}
        aria-hidden
        className={`${className} pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words text-transparent`}
      >
        {parts}
      </div>
      <textarea
        value={value}
        className={`${className} relative bg-transparent!`}
        onScroll={(e) => {
          if (backdrop.current) backdrop.current.scrollTop = e.currentTarget.scrollTop;
        }}
        {...props}
      />
    </div>
  );
}
