"use client";
import { useActionState, useRef, useState } from "react";
import { addComment } from "../actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import { uploadMedia } from "@/lib/upload";
import { acceptAttr } from "@/lib/files";

export function CommentForm({ recipeId, circleId, userId }: { recipeId: string; circleId: string; userId: string }) {
  const [kind, setKind] = useState<"comment" | "made_it" | "story">("comment");
  const [photo, setPhoto] = useState<{ path: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (prev: Parameters<typeof addComment>[0], fd: FormData) => {
    const result = await addComment(prev, fd);
    if (result?.ok) {
      form.current?.reset();
      setPhoto(null);
      setKind("comment");
    }
    return result;
  }, undefined);

  return (
    <form ref={form} action={action} className="panel space-y-3">
      <input type="hidden" name="recipe_id" value={recipeId} />
      <input type="hidden" name="circle_id" value={circleId} />
      <input type="hidden" name="kind" value={kind} />
      {photo && <input type="hidden" name="photo" value={photo.path} />}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What are you sharing?">
        {([
          ["comment", "Comment"],
          ["made_it", "I made it"],
          ["story", "Share a story"],
        ] as const).map(([k, label]) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={`chip ${kind === k ? "chip-on" : ""}`}>
            {label}
          </button>
        ))}
      </div>
      <label htmlFor="body" className="sr-only">Your message</label>
      <textarea
        id="body"
        name="body"
        rows={3}
        className="field"
        placeholder={kind === "made_it" ? "How did it turn out? Any tips?" : kind === "story" ? "A memory of this dish…" : "Say something to the circle"}
      />
      <div className="flex flex-wrap items-center gap-3">
        <label className="btn-secondary cursor-pointer">
          {busy ? "Uploading…" : photo ? "Change photo" : "Add a photo"}
          <input
            type="file"
            accept={acceptAttr(false)}
            className="sr-only"
            disabled={busy}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try {
                const up = await uploadMedia(f, userId);
                setPhoto({ path: up.path, url: up.url });
              } catch {
                // Leave the form as it was; the person can try another photo.
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.url} alt="" className="size-14 rounded-lg object-cover" />
        )}
        <SubmitButton pendingText="Posting…">{kind === "made_it" ? "Post I made it" : "Post"}</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
