import { unzlibSync } from "fflate";

/** Most PDFs a family scans are 1 to 3 pages. Longer ones cost real money to read. */
export const MAX_PDF_PAGES = 6;

const PAGE = /\/Type\s*\/Page(?![a-zA-Z])/g;
const PAGES_COUNT = /\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g;

function scan(text: string) {
  const pages = text.match(PAGE)?.length ?? 0;
  let count = 0;
  for (const m of text.matchAll(PAGES_COUNT)) count = Math.max(count, Number(m[1] ?? m[2]));
  return Math.max(pages, count);
}

const latin1 = (b: Uint8Array) => new TextDecoder("latin1").decode(b);

/**
 * Counts the pages in a PDF without a full parser: looks for page objects and the page tree's
 * /Count, including inside compressed object streams. Returns 0 when it can't tell.
 */
export function countPdfPages(bytes: Uint8Array): number {
  const text = latin1(bytes);
  let pages = scan(text);
  if (pages > 0) return pages;

  // PDF 1.5+ can hide page objects in compressed object streams. Inflate each stream and look again.
  const re = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  let inflated = 0;
  while ((m = re.exec(text)) && inflated < 200) {
    const start = m.index + m[0].length;
    const end = text.indexOf("endstream", start);
    if (end < 0) break;
    try {
      const out = unzlibSync(bytes.subarray(start, end));
      inflated++;
      pages = Math.max(pages, scan(latin1(out)));
    } catch {
      // Not a Flate stream (images, fonts), or trailing bytes: skip it.
    }
    re.lastIndex = end;
  }
  return pages;
}

/** Why a PDF can't be read, or null when it's fine. Unknown page counts are allowed only for small files. */
export function pdfProblem(bytes: Uint8Array): string | null {
  const pages = countPdfPages(bytes);
  if (pages > MAX_PDF_PAGES)
    return `That PDF has ${pages} pages. We can read up to ${MAX_PDF_PAGES} at a time, so save just the recipe's pages as a new PDF and try again.`;
  if (pages === 0 && bytes.length > 2 * 1024 * 1024)
    return "We couldn't tell how long that PDF is. Try a shorter PDF or a photo of the recipe instead.";
  return null;
}
