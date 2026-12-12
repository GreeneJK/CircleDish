"use client";
import { isPdfPath } from "@/lib/files";
import { blankEdges, boxesFromCorners, snapToImage, type Box } from "@/lib/food-crop";
import type { FoodPhotoSpot } from "@/lib/card-draft";
import { uploadJpeg } from "@/lib/upload";

/** Longest edge of the saved dish photo. Big enough to fill a recipe card or the recipe page's photo strip. */
const MAX_EDGE = 1600;
/** Longest edge a PDF page is drawn at before cutting. */
const PAGE_EDGE = 2400;
/** Small photos can't be enlarged to a card cover without looking mushy. */
const MIN_EDGE = 240;

/** Name given to a dish photo cut from the original, so the form can say where it came from. */
export const DISH_PHOTO_NAME = "Dish photo from the original";

type Source = { path: string; url: string };

/**
 * Cut the dish photo the reader spotted out of the original (a photo or a PDF page), save it as a JPEG in the
 * person's folder and return it ready to drop into "Photos of the food". All the work runs in the browser:
 * no extra AI call and no server time. Returns null if anything fails, since the photo is a nice-to-have.
 */
export async function extractFoodPhoto(files: Source[], spot: FoodPhotoSpot, userId: string) {
  try {
    const blob = await cutFoodPhoto(files, spot);
    if (!blob) return null;
    const up = await uploadJpeg(blob, userId);
    return { path: up.path, url: up.url, name: DISH_PHOTO_NAME };
  } catch (e) {
    console.warn("Couldn't cut out the dish photo", e);
    return null;
  }
}

/** The cut-out dish photo as a JPEG, or null when there's nothing usable. */
export async function cutFoodPhoto(files: Source[], spot: FoodPhotoSpot): Promise<Blob | null> {
  const source = files[spot.file];
  if (!source) return null;
  const page = isPdfPath(source.path) ? await drawPdfPage(source.url, spot.page) : await drawPhoto(source.url);
  const guess: Box = { left: spot.left, top: spot.top, width: spot.width, height: spot.height };
  const box = page.images.length ? snapToImage(guess, page.images) : guess;
  return cut(page.canvas, box, page.images.includes(box));
}

async function drawPhoto(url: string) {
  const bitmap = await createImageBitmap(await (await fetch(url)).blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return { canvas, images: [] as Box[] };
}

/** Draw one PDF page and note where its embedded images sit, so the cut can follow their exact edges. */
async function drawPdfPage(url: string, pageNumber: number) {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  }
  const data = new Uint8Array(await (await fetch(url)).arrayBuffer());
  const loading = pdfjs.getDocument({ data });
  const doc = await loading.promise;
  try {
    const page = await doc.getPage(Math.min(Math.max(1, pageNumber), doc.numPages));
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: PAGE_EDGE / Math.max(base.width, base.height) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const task = page.render({ canvas, viewport, recordImages: true });
    await task.promise;
    return { canvas, images: boxesFromCorners(task.imageCoordinates ?? []) };
  } finally {
    await loading.destroy();
  }
}

/** Crop to the box, trim blank paper at the edges (unless the box is an exact embedded image), and shrink to MAX_EDGE. */
async function cut(page: HTMLCanvasElement, box: Box, exact: boolean): Promise<Blob | null> {
  let x = Math.round(box.left * page.width);
  let y = Math.round(box.top * page.height);
  let w = Math.round(box.width * page.width);
  let h = Math.round(box.height * page.height);
  if (!exact) {
    const ctx = page.getContext("2d", { willReadFrequently: true })!;
    const px = ctx.getImageData(x, y, w, h).data;
    const [top, bottom] = blankEdges(lineStats(px, w, h, "row"));
    const [left, right] = blankEdges(lineStats(px, w, h, "col"));
    x += left;
    y += top;
    w -= left + right;
    h -= top + bottom;
  }
  if (Math.min(w, h) < MIN_EDGE) return null;
  const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
  const out = document.createElement("canvas");
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  out.getContext("2d")!.drawImage(page, x, y, w, h, 0, 0, out.width, out.height);
  return new Promise((resolve) => out.toBlob((b) => resolve(b), "image/jpeg", 0.85));
}

/** Mean and spread of brightness along each row or column, sampling every few pixels to stay quick. */
function lineStats(px: Uint8ClampedArray, w: number, h: number, dir: "row" | "col") {
  const lines = dir === "row" ? h : w;
  const along = dir === "row" ? w : h;
  const step = Math.max(1, Math.floor(along / 200));
  const out: { mean: number; spread: number }[] = [];
  for (let i = 0; i < lines; i++) {
    let sum = 0;
    let sq = 0;
    let n = 0;
    for (let j = 0; j < along; j += step) {
      const o = ((dir === "row" ? i * w + j : j * w + i) * 4) | 0;
      const lum = 0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2];
      sum += lum;
      sq += lum * lum;
      n++;
    }
    const mean = sum / n;
    out.push({ mean, spread: Math.sqrt(Math.max(0, sq / n - mean * mean)) });
  }
  return out;
}
