import { test } from "node:test";
import assert from "node:assert/strict";
import { zlibSync } from "fflate";
import { countPdfPages, pdfProblem, MAX_PDF_PAGES } from "../src/lib/pdf-pages.ts";

const enc = (s: string) => new TextEncoder().encode(s);

function plainPdf(n: number) {
  const kids = Array.from({ length: n }, (_, i) => `${i + 3} 0 R`).join(" ");
  let s = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [${kids}] /Count ${n} >> endobj\n`;
  for (let i = 0; i < n; i++) s += `${i + 3} 0 obj << /Type /Page /Parent 2 0 R >> endobj\n`;
  return enc(s + "%%EOF\n");
}

function compressedPdf(n: number) {
  const inner = enc(`<< /Type /Pages /Count ${n} >> ` + Array.from({ length: n }, () => "<< /Type /Page >>").join(" "));
  const z = zlibSync(inner);
  const head = enc("%PDF-1.7\n5 0 obj << /Type /ObjStm /Filter /FlateDecode >>\nstream\n");
  const tail = enc("\nendstream\nendobj\n%%EOF\n");
  const out = new Uint8Array(head.length + z.length + tail.length);
  out.set(head);
  out.set(z, head.length);
  out.set(tail, head.length + z.length);
  return out;
}

test("counts pages in a plain PDF", () => {
  assert.equal(countPdfPages(plainPdf(1)), 1);
  assert.equal(countPdfPages(plainPdf(3)), 3);
});

test("counts pages hidden in a compressed object stream", () => {
  assert.equal(countPdfPages(compressedPdf(2)), 2);
  assert.equal(countPdfPages(compressedPdf(40)), 40);
});

test("allows short PDFs and refuses long ones", () => {
  assert.equal(pdfProblem(plainPdf(MAX_PDF_PAGES)), null);
  assert.match(pdfProblem(plainPdf(MAX_PDF_PAGES + 1)) ?? "", /pages/);
  assert.match(pdfProblem(compressedPdf(200)) ?? "", /200 pages/);
});

test("unknown page count is allowed only for small files", () => {
  assert.equal(pdfProblem(enc("%PDF-1.4 nothing here")), null);
  assert.match(pdfProblem(new Uint8Array(3 * 1024 * 1024)) ?? "", /couldn't tell/);
});
