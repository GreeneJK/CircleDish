import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptAttr, checkPicked, fileKind, isPdfPath, mediaTypeFor, pickMessage, MAX_FILE_BYTES } from "../src/lib/files.ts";

const f = (name: string, type: string, size = 1000) => ({ name, type, size }) as File;

test("recognises photo formats and PDFs", () => {
  assert.equal(fileKind(f("a.jpg", "image/jpeg")), "image");
  assert.equal(fileKind(f("a.png", "image/png")), "image");
  assert.equal(fileKind(f("a.webp", "image/webp")), "image");
  assert.equal(fileKind(f("IMG_1.HEIC", "image/heic")), "heic");
  assert.equal(fileKind(f("IMG_1.heif", "image/heif")), "heic");
  assert.equal(fileKind(f("IMG_1.HEIC", "")), "heic", "desktop browsers can report HEIC with no type");
  assert.equal(fileKind(f("card.pdf", "application/pdf"), true), "pdf");
  assert.equal(fileKind(f("card.pdf", ""), true), "pdf");
  assert.equal(fileKind(f("card.pdf", "application/pdf"), false), null, "PDFs only where allowed");
  assert.equal(fileKind(f("a.gif", "image/gif")), null);
  assert.equal(fileKind(f("notes.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"), true), null);
});

test("accept attribute lists types and extensions", () => {
  assert.ok(acceptAttr(true).includes("application/pdf"));
  assert.ok(acceptAttr(true).includes(".heic"));
  assert.ok(!acceptAttr(false).includes("pdf"));
});

test("caps a pick at 5 and at the room left", () => {
  const six = Array.from({ length: 6 }, (_, i) => f(`${i}.jpg`, "image/jpeg"));
  const c = checkPicked(six, { allowPdf: true, room: 10 });
  assert.equal(c.accepted.length, 5);
  assert.equal(c.overLimit, 1);
  assert.match(pickMessage(c, { allowPdf: true, room: 10 })!, /up to 5 at a time/);

  const c2 = checkPicked(six.slice(0, 3), { allowPdf: true, room: 2 });
  assert.equal(c2.accepted.length, 2);
  assert.match(pickMessage(c2, { allowPdf: true, room: 2 })!, /room for 2 more/);
});

test("turns away wrong types and big files with a reason", () => {
  const c = checkPicked([f("a.gif", "image/gif"), f("big.jpg", "image/jpeg", MAX_FILE_BYTES + 1), f("ok.pdf", "application/pdf")], { allowPdf: true, room: 5 });
  assert.deepEqual(c.accepted.map((x) => x.name), ["ok.pdf"]);
  const msg = pickMessage(c, { allowPdf: true, room: 5 })!;
  assert.match(msg, /a\.gif isn't a type we take/);
  assert.match(msg, /big\.jpg is over 15 MB/);
  assert.equal(pickMessage(checkPicked([f("a.jpg", "image/jpeg")], { allowPdf: false, room: 5 }), { allowPdf: false, room: 5 }), null);
});

test("media types for stored files", () => {
  assert.ok(isPdfPath("u/x.PDF"));
  assert.ok(!isPdfPath("u/x.jpg"));
  assert.equal(mediaTypeFor("u/x.pdf", "application/octet-stream"), "application/pdf");
  assert.equal(mediaTypeFor("u/x.jpg", ""), "image/jpeg");
  assert.equal(mediaTypeFor("u/x.png", "image/png"), "image/png");
});
