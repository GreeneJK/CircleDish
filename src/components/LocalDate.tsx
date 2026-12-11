"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * A date shown in the viewer's own time zone. The server renders in UTC, which showed evening
 * posts in the US as the next day, so the date is filled in by the browser after hydration.
 */
export function LocalDate({
  iso,
  options = { month: "numeric", day: "numeric", year: "numeric" },
  className,
}: {
  iso: string;
  options?: Intl.DateTimeFormatOptions;
  className?: string;
}) {
  const text = useSyncExternalStore(
    noop,
    () => formatLocal(iso, options),
    () => null,
  );
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {text ?? " "}
    </time>
  );
}

export function formatLocal(iso: string, options: Intl.DateTimeFormatOptions, timeZone?: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone }).format(d);
}
