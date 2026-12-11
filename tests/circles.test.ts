import { test } from "node:test";
import assert from "node:assert/strict";
import { labelCircles, peopleLine } from "../src/lib/circles.ts";

const m = (user_id: string, name: string, role = "member") => ({ user_id, name, role });

test("lists the other people, owner first", () => {
  assert.equal(peopleLine([m("me", "Me", "owner"), m("t", "Tony")], "me"), "with Tony");
  assert.equal(peopleLine([m("me", "Me"), m("t", "Tony"), m("o", "Maria", "owner")], "me"), "with Maria (owner) and Tony");
  assert.equal(peopleLine([m("me", "Me", "owner")], "me"), "just you");
  assert.equal(peopleLine([m("me", "Me"), m("a", "A"), m("b", "B"), m("c", "C"), m("d", "D")], "me"), "with A, B, C and 1 other");
});

test("same-named circles get told apart; unique names stay plain", () => {
  const out = labelCircles(
    [
      { id: "1", name: "REG Photo", created_at: "2026-12-10T01:00:00Z", members: [m("me", "Me", "owner"), m("o", "Otto")] },
      { id: "2", name: "reg photo ", created_at: "2026-12-10T02:00:00Z", members: [m("me", "Me", "owner")] },
      { id: "3", name: "Family", created_at: "2026-12-10T03:00:00Z", members: [m("me", "Me", "owner")] },
    ],
    "me",
  );
  assert.equal(out[0].detail, "with Otto");
  assert.equal(out[1].detail, "just you");
  assert.equal(out[2].detail, "");
  assert.equal(out[2].duplicate, false);
});

test("same name and same people fall back to which came first", () => {
  const out = labelCircles(
    [
      { id: "b", name: "X", created_at: "2026-12-10T02:00:00Z", members: [m("me", "Me", "owner")] },
      { id: "a", name: "X", created_at: "2026-12-10T01:00:00Z", members: [m("me", "Me", "owner")] },
    ],
    "me",
  );
  assert.equal(out[0].detail, "just you · second one started");
  assert.equal(out[1].detail, "just you · first one started");
});
