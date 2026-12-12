/** Pure geometry for cutting a dish photo out of a recipe page. No browser or server imports, so it can be tested. */

/** A rectangle as fractions (0-1) of its page. */
export type Box = { left: number; top: number; width: number; height: number };

const area = (b: Box) => Math.max(0, b.width) * Math.max(0, b.height);

export function overlap(a: Box, b: Box): number {
  const w = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const h = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

export function iou(a: Box, b: Box): number {
  const inter = overlap(a, b);
  return inter ? inter / (area(a) + area(b) - inter) : 0;
}

/**
 * The reader's box is a rough guess. When a PDF has an embedded image near it, use that image's exact edges.
 * Images that fill most of the page are scans of the whole page, and tiny ones are logos or icons: both are skipped.
 */
export function snapToImage(guess: Box, images: Box[]): Box {
  let best: Box | null = null;
  let bestScore = 0;
  for (const img of images) {
    const a = area(img);
    if (a > 0.85 || a < 0.02) continue;
    const score = iou(guess, img);
    // Accept a good overlap, or an image the guess mostly covers or sits mostly inside.
    const inter = overlap(guess, img);
    const fits = inter / a > 0.7 || inter / area(guess) > 0.7;
    if ((score >= 0.3 || fits) && score > bestScore) {
      best = img;
      bestScore = score;
    }
  }
  return best ?? guess;
}

/**
 * pdf.js reports each drawn image as three corners (x0,y0, x1,y1, x2,y2) as fractions of the canvas.
 * Turns them into upright boxes.
 */
export function boxesFromCorners(coords: ArrayLike<number>): Box[] {
  const out: Box[] = [];
  for (let i = 0; i + 5 < coords.length; i += 6) {
    const xs = [coords[i], coords[i + 2], coords[i + 4], coords[i + 2] + coords[i + 4] - coords[i]];
    const ys = [coords[i + 1], coords[i + 3], coords[i + 5], coords[i + 3] + coords[i + 5] - coords[i + 1]];
    const left = Math.max(0, Math.min(...xs));
    const top = Math.max(0, Math.min(...ys));
    const right = Math.min(1, Math.max(...xs));
    const bottom = Math.min(1, Math.max(...ys));
    if (right > left && bottom > top) out.push({ left, top, width: right - left, height: bottom - top });
  }
  return out;
}

/**
 * How many rows (or columns) to trim from each end because they are blank paper: light and nearly flat.
 * `lines` holds the mean and spread of brightness (0-255) for each row or column, in order.
 * Never trims more than a quarter from either side, so a pale dish can't be eaten away.
 */
export function blankEdges(lines: { mean: number; spread: number }[]): [number, number] {
  const blank = (l: { mean: number; spread: number }) => l.mean > 215 && l.spread < 14;
  const cap = Math.floor(lines.length / 4);
  let start = 0;
  while (start < cap && blank(lines[start])) start++;
  let end = 0;
  while (end < cap && blank(lines[lines.length - 1 - end])) end++;
  return [start, end];
}
