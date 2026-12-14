import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanOtpCode, nextFromEmailLink, otpType, safeNext } from "../src/lib/auth-links.ts";

const origins = ["https://circledish.app"];

test("next from the email link: our callback URL with its own next", () => {
  // What {{ .RedirectTo }} looks like inside the email link once the browser has decoded the query.
  const url = new URL("https://circledish.app/auth/confirm?token_hash=pkce_abc&type=email&next=https://circledish.app/auth/callback?next=%2Fjoin%2Fc9a7");
  assert.equal(nextFromEmailLink(url.searchParams.get("next"), origins), "/join/c9a7");
});

test("next from the email link: other shapes", () => {
  assert.equal(nextFromEmailLink("https://circledish.app/circles/1?x=2", origins), "/circles/1?x=2");
  assert.equal(nextFromEmailLink("https://circledish.app", origins), "/");
  assert.equal(nextFromEmailLink("/recipes", origins), "/recipes");
  assert.equal(nextFromEmailLink("https://evil.example/auth/callback?next=%2Fhome", origins), "/home");
  assert.equal(nextFromEmailLink("https://circledish.app/auth/callback?next=https://evil.example", origins), "/home");
  assert.equal(nextFromEmailLink("//evil.example", origins), "/home");
  assert.equal(nextFromEmailLink("not a url", origins), "/home");
  assert.equal(nextFromEmailLink(null, origins), "/home");
});

test("safeNext and otpType", () => {
  assert.equal(safeNext("/\\evil"), "/home");
  assert.equal(otpType("email"), "email");
  assert.equal(otpType("bogus"), null);
});

test("codes", () => {
  assert.equal(cleanOtpCode(" 123 456 "), "123456");
  assert.equal(cleanOtpCode("123-456"), "123456");
  assert.equal(cleanOtpCode("12345"), null);
  assert.equal(cleanOtpCode("abcdef"), null);
});
