"use client";
import { useState } from "react";

/** Copy / text / share buttons for an invite link. */
export function CopyShare({ url, circleName }: { url: string; circleName: string }) {
  const [copied, setCopied] = useState(false);
  const message = `Join "${circleName}" on Circle Dish, our family's recipe box: ${url}`;
  return (
    <div className="space-y-3">
      <input readOnly value={url} className="field font-mono text-sm" onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-primary"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copied!" : "Copy link"}
        </button>
        <a className="btn-secondary" href={`sms:?&body=${encodeURIComponent(message)}`}>Send as a text</a>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            if (navigator.share) navigator.share({ title: circleName, text: message, url }).catch(() => {});
            else navigator.clipboard.writeText(message);
          }}
        >
          Share…
        </button>
      </div>
    </div>
  );
}
