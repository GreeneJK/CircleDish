/** File rules shared by the upload pickers, the server actions and the card reader. No browser or server imports. */

/** Most files a person can pick in one go. */
export const MAX_FILES_PER_PICK = 5;

/** Matches the recipe-media bucket's file_size_limit (15 MB). */
export const MAX_FILE_BYTES = 15 * 1024 * 1024;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;
export const PDF_TYPE = "application/pdf";

const IMAGE_EXTS = ["jpg", "jpeg", "png", "webp", "heic", "heif"];

/**
 * Value for <input accept>. Extensions are listed as well as MIME types because some desktop
 * browsers report HEIC files with an empty type and would otherwise grey them out.
 */
export function acceptAttr(allowPdf: boolean) {
  const types: string[] = [...IMAGE_TYPES, ...IMAGE_EXTS.map((e) => `.${e}`)];
  if (allowPdf) types.push(PDF_TYPE, ".pdf");
  return types.join(",");
}

export type FileKind = "image" | "heic" | "pdf";

function ext(name: string) {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

/** What kind of upload this is, or null if we don't take it. Trusts the extension when the type is blank. */
export function fileKind(file: { name: string; type: string }, allowPdf = false): FileKind | null {
  const type = file.type.toLowerCase();
  const e = ext(file.name);
  if (type === PDF_TYPE || (!type && e === "pdf")) return allowPdf ? "pdf" : null;
  if (type === "image/heic" || type === "image/heif" || type === "image/heic-sequence" || type === "image/heif-sequence") return "heic";
  if (!type || type === "application/octet-stream") {
    if (e === "heic" || e === "heif") return "heic";
    if (IMAGE_EXTS.includes(e)) return "image";
    return null;
  }
  if ((IMAGE_TYPES as readonly string[]).includes(type) || type === "image/jpg") return "image";
  return null;
}

/** Storage paths keep the extension, so a PDF can be told apart without a lookup. */
export function isPdfPath(path: string | null | undefined) {
  return Boolean(path && path.toLowerCase().endsWith(".pdf"));
}

/** Media type for a stored file, from the storage response or else the path's extension. */
export function mediaTypeFor(path: string, reported?: string) {
  if (isPdfPath(path)) return PDF_TYPE;
  if (reported && reported !== "application/octet-stream") return reported;
  const e = ext(path);
  if (e === "png") return "image/png";
  if (e === "webp") return "image/webp";
  if (e === "heic" || e === "heif") return "image/heic";
  return "image/jpeg";
}

export type PickCheck = { accepted: File[]; skippedType: string[]; skippedSize: string[]; overLimit: number };

/** Split a picked list into what we'll upload and what we turn away, keeping at most `room` files. */
export function checkPicked(files: File[], { allowPdf, room }: { allowPdf: boolean; room: number }): PickCheck {
  const out: PickCheck = { accepted: [], skippedType: [], skippedSize: [], overLimit: 0 };
  const limit = Math.max(0, Math.min(room, MAX_FILES_PER_PICK));
  for (const f of files) {
    if (!fileKind(f, allowPdf)) out.skippedType.push(f.name);
    else if (f.size > MAX_FILE_BYTES) out.skippedSize.push(f.name);
    else if (out.accepted.length >= limit) out.overLimit++;
    else out.accepted.push(f);
  }
  return out;
}

/** One plain sentence explaining anything we skipped, or null. */
export function pickMessage(c: PickCheck, { allowPdf, room }: { allowPdf: boolean; room: number }) {
  const parts: string[] = [];
  if (c.skippedType.length)
    parts.push(
      `${list(c.skippedType)} ${c.skippedType.length === 1 ? "isn't" : "aren't"} a type we take. Use JPEG, PNG, HEIC or WebP${allowPdf ? " photos, or a PDF" : " photos"}.`,
    );
  if (c.skippedSize.length) parts.push(`${list(c.skippedSize)} ${c.skippedSize.length === 1 ? "is" : "are"} over 15 MB.`);
  if (c.overLimit) {
    const cap = Math.min(room, MAX_FILES_PER_PICK);
    parts.push(
      room < MAX_FILES_PER_PICK
        ? `There's room for ${cap} more here, so we added the first ${cap}.`
        : `You can add up to ${MAX_FILES_PER_PICK} at a time, so we added the first ${MAX_FILES_PER_PICK}.`,
    );
  }
  return parts.length ? parts.join(" ") : null;
}

function list(names: string[]) {
  return names.length > 2 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.join(" and ");
}
