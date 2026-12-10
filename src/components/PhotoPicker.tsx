"use client";
import { useRef, useState } from "react";
import { uploadMedia } from "@/lib/upload";
import { acceptAttr, checkPicked, isPdfPath, MAX_FILES_PER_PICK, pickMessage } from "@/lib/files";

export type PickedPhoto = { path: string; url: string; id?: string; name?: string };

/** A small tile for a PDF, since an <img> can't show one. */
export function PdfTile({ url, name, className = "" }: { url: string; name?: string; className?: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex flex-col items-center justify-center gap-1 bg-butter-soft p-2 text-center text-ink hover:text-tomato ${className}`}
    >
      <span aria-hidden className="rounded-md border border-line bg-card px-2 py-1 text-xs font-bold tracking-wide text-tomato">PDF</span>
      <span className="line-clamp-2 break-all text-xs">{name || "Open the PDF"}</span>
    </a>
  );
}

/**
 * Upload photos (JPEG, PNG, HEIC/HEIF, WebP) and, where allowed, PDFs straight to private storage.
 * Up to MAX_FILES_PER_PICK can be chosen at once. Emits hidden inputs `${name}` with storage paths,
 * and `remove_photo` for existing files the user removes.
 */
export function PhotoPicker({
  name,
  userId,
  label,
  hint,
  initial = [],
  capture,
  allowPdf = false,
  max = 6,
  onChange,
  buttonText = "Add photos",
}: {
  name: string;
  userId: string;
  label: string;
  hint?: string;
  initial?: PickedPhoto[];
  /** Also offer a "Take a photo" button that opens the camera on phones. */
  capture?: boolean;
  allowPdf?: boolean;
  max?: number;
  onChange?: (photos: PickedPhoto[]) => void;
  buttonText?: string;
}) {
  const [photos, setPhotos] = useState<PickedPhoto[]>(initial);
  const photosRef = useRef(photos);
  const [removed, setRemoved] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const filesInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const busy = progress !== null;
  const room = max - photos.length;

  async function onFiles(list: FileList | null) {
    const picked = Array.from(list ?? []);
    if (filesInput.current) filesInput.current.value = "";
    if (cameraInput.current) cameraInput.current.value = "";
    if (!picked.length) return;
    setError(null);
    const check = checkPicked(picked, { allowPdf, room });
    setNotice(pickMessage(check, { allowPdf, room }));
    if (!check.accepted.length) return;

    setProgress({ done: 0, total: check.accepted.length });
    const results = await Promise.allSettled(
      check.accepted.map(async (f) => {
        const up = await uploadMedia(f, userId, { allowPdf });
        setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
        return { path: up.path, url: up.url, name: f.name } satisfies PickedPhoto;
      }),
    );
    const added = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    const failed = results.length - added.length;
    if (failed) {
      setError(
        failed === results.length
          ? `${failed === 1 ? "That file" : "Those files"} didn't upload. Check your connection and try again.`
          : `${failed} of ${results.length} files didn't upload. Check your connection and try those again.`,
      );
    }
    setProgress(null);
    if (added.length) update([...photosRef.current, ...added]);
  }

  function update(next: PickedPhoto[]) {
    photosRef.current = next;
    setPhotos(next);
    onChange?.(next);
  }

  function remove(p: PickedPhoto) {
    if (p.id) setRemoved((r) => [...r, p.id!]);
    update(photosRef.current.filter((x) => x !== p));
  }

  const accept = acceptAttr(allowPdf);
  const tile = "flex size-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line px-2 text-center text-sm text-tomato hover:border-tomato";
  const uploading = progress && (progress.total > 1 ? `Uploading ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…` : "Uploading…");

  return (
    <div>
      <span className="label">{label}</span>
      {hint && <p className="hint mb-2 mt-0">{hint}</p>}
      <div className="flex flex-wrap gap-3">
        {photos.map((p) => (
          <div key={p.path} className="relative size-28 overflow-hidden rounded-xl border border-line bg-paper">
            {isPdfPath(p.path) ? (
              <PdfTile url={p.url} name={p.name} className="size-full" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.url} alt="" className="size-full object-cover" />
            )}
            <button type="button" onClick={() => remove(p)} className="absolute right-1 top-1 rounded-full bg-ink/80 px-2 text-sm text-white" aria-label={`Remove ${p.name ?? "file"}`}>
              ✕
            </button>
            {!p.id && <input type="hidden" name={name} value={p.path} />}
          </div>
        ))}
        {room > 0 && busy && <div className={`${tile} cursor-default`} aria-live="polite">{uploading}</div>}
        {room > 0 && !busy && capture && (
          <label className={tile}>
            Take a photo
            <input
              ref={cameraInput}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>
        )}
        {room > 0 && !busy && (
          <label className={tile}>
            {buttonText}
            <span className="mt-1 text-xs text-ink-soft">
              {Math.min(room, MAX_FILES_PER_PICK) > 1 ? `Up to ${Math.min(room, MAX_FILES_PER_PICK)} at once` : "One more"}
            </span>
            <input
              ref={filesInput}
              type="file"
              accept={accept}
              multiple={room > 1}
              className="sr-only"
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>
        )}
      </div>
      {removed.map((id) => (
        <input key={id} type="hidden" name="remove_photo" value={id} />
      ))}
      {notice && <p className="mt-2 text-sm text-ink-soft">{notice}</p>}
      {error && <p className="mt-2 text-tomato">{error}</p>}
    </div>
  );
}
