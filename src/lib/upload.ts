"use client";
import { createClient } from "@/lib/supabase/client";
import { fileKind, PDF_TYPE, type FileKind } from "@/lib/files";

const MAX_EDGE = 2000;

/** Downscale a photo in the browser (phones produce 4–12 MB images) and return a JPEG blob, or null if it can't be decoded. */
async function toJpeg(source: Blob, maxEdge = MAX_EDGE): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(source, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/jpeg", 0.85),
    );
  } catch {
    return null;
  }
}

/**
 * Turn an iPhone HEIC/HEIF photo into a JPEG. Safari decodes HEIC natively; other browsers
 * load a converter only when one is needed, so most visits never download it.
 */
async function heicToJpeg(file: File): Promise<Blob> {
  const native = await toJpeg(file);
  if (native) return native;
  const { heicTo } = await import("heic-to/next");
  const converted = await heicTo({ blob: file, type: "image/jpeg", quality: 0.9 });
  return (await toJpeg(converted)) ?? converted;
}

/** Kept for callers that only want the resized image. */
export async function resizeImage(file: File, maxEdge = MAX_EDGE): Promise<Blob> {
  return (await toJpeg(file, maxEdge)) ?? file;
}

export type UploadedMedia = { path: string; url: string; kind: FileKind };

async function prepare(file: File, kind: FileKind): Promise<{ blob: Blob; type: string; ext: string }> {
  if (kind === "pdf") return { blob: file, type: PDF_TYPE, ext: "pdf" };
  if (kind === "heic") return { blob: await heicToJpeg(file), type: "image/jpeg", ext: "jpg" };
  const jpeg = await toJpeg(file);
  if (jpeg) return { blob: jpeg, type: "image/jpeg", ext: "jpg" };
  // Couldn't decode it here: keep the original bytes and type.
  const type = file.type || "image/jpeg";
  return { blob: file, type, ext: type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg" };
}

/**
 * Upload a photo or PDF into the signed-in user's own folder. Photos (HEIC included) are stored as
 * JPEG so every browser and the card reader can show them. Returns the storage path and a local
 * preview URL.
 */
export async function uploadMedia(file: File, userId: string, { allowPdf = false } = {}): Promise<UploadedMedia> {
  const kind = fileKind(file, allowPdf);
  if (!kind) throw new Error("unsupported");
  const { blob, type, ext } = await prepare(file, kind);
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("recipe-media").upload(path, blob, { contentType: type, upsert: false });
  if (error) throw new Error(error.message);
  return { path, url: URL.createObjectURL(blob), kind };
}

/** Upload a JPEG made in the browser (such as a dish photo cut from a recipe page). */
export async function uploadJpeg(blob: Blob, userId: string): Promise<{ path: string; url: string }> {
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("recipe-media").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(error.message);
  return { path, url: URL.createObjectURL(blob) };
}

/** Upload a photo; returns the storage path. */
export async function uploadPhoto(file: File, userId: string): Promise<string> {
  return (await uploadMedia(file, userId)).path;
}
