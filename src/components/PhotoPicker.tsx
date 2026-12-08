"use client";
import { useRef, useState } from "react";
import { uploadPhoto } from "@/lib/upload";

export type PickedPhoto = { path: string; url: string; id?: string };

/**
 * Upload photos straight to private storage. Emits hidden inputs `${name}` with storage paths,
 * and `remove_photo` for existing photos the user removes.
 */
export function PhotoPicker({
  name,
  userId,
  label,
  hint,
  initial = [],
  capture,
  max = 6,
  onChange,
  buttonText = "Add photos",
}: {
  name: string;
  userId: string;
  label: string;
  hint?: string;
  initial?: PickedPhoto[];
  capture?: boolean;
  max?: number;
  onChange?: (photos: PickedPhoto[]) => void;
  buttonText?: string;
}) {
  const [photos, setPhotos] = useState<PickedPhoto[]>(initial);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      const added: PickedPhoto[] = [];
      for (const f of Array.from(files).slice(0, max - photos.length)) {
        const path = await uploadPhoto(f, userId);
        added.push({ path, url: URL.createObjectURL(f) });
      }
      const next = [...photos, ...added];
      setPhotos(next);
      onChange?.(next);
    } catch {
      setError("That photo didn't upload. Check your connection and try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  function remove(p: PickedPhoto) {
    const next = photos.filter((x) => x !== p);
    setPhotos(next);
    if (p.id) setRemoved((r) => [...r, p.id!]);
    onChange?.(next);
  }

  return (
    <div>
      <span className="label">{label}</span>
      {hint && <p className="hint mb-2 mt-0">{hint}</p>}
      <div className="flex flex-wrap gap-3">
        {photos.map((p) => (
          <div key={p.path} className="relative size-28 overflow-hidden rounded-xl border border-line bg-paper">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt="" className="size-full object-cover" />
            <button type="button" onClick={() => remove(p)} className="absolute right-1 top-1 rounded-full bg-ink/80 px-2 text-sm text-white" aria-label="Remove photo">
              ✕
            </button>
            {!p.id && <input type="hidden" name={name} value={p.path} />}
          </div>
        ))}
        {photos.length < max && (
          <label className="flex size-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line text-center text-sm text-tomato hover:border-tomato">
            {busy ? "Uploading…" : buttonText}
            <input
              ref={input}
              type="file"
              accept="image/*"
              multiple={max > 1}
              {...(capture ? { capture: "environment" as const } : {})}
              className="sr-only"
              onChange={(e) => onFiles(e.target.files)}
              disabled={busy}
            />
          </label>
        )}
      </div>
      {removed.map((id) => (
        <input key={id} type="hidden" name="remove_photo" value={id} />
      ))}
      {error && <p className="mt-2 text-tomato">{error}</p>}
    </div>
  );
}
