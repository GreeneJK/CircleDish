"use client";
import { createClient } from "@/lib/supabase/client";

const MAX_EDGE = 2000;

/** Downscale a photo in the browser (phones produce 4–12 MB images) and return a JPEG blob. */
export async function resizeImage(file: File, maxEdge = MAX_EDGE): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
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
    return file; // Browser can't decode it (e.g. HEIC on desktop): upload as-is.
  }
}

/** Upload into the signed-in user's own folder; returns the storage path. */
export async function uploadPhoto(file: File, userId: string): Promise<string> {
  const blob = await resizeImage(file);
  const type = blob.type || file.type || "image/jpeg";
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : type.includes("hei") ? "heic" : "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from("recipe-media").upload(path, blob, { contentType: type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}
