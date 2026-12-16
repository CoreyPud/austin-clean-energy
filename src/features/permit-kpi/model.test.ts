import { test } from "node:test";
import assert from "node:assert/strict";
import { KPI_SECTIONS, groupComments, validateComment } from "./model.ts";

test("a name is required before a comment can be posted", () => {
  assert.deepEqual(validateComment("", "I agree"), { ok: false, error: "Please enter your name before commenting" });
  assert.deepEqual(validateComment("  Megan ", " We track this. "), { ok: true, authorName: "Megan", body: "We track this." });
});

test("an empty comment is rejected", () => {
  assert.equal(validateComment("Megan", "   ").ok, false);
});

test("each line item keeps its own conversation, oldest first", () => {
  const c = (id: string, itemId: string, createdAt: string) => ({ id, itemId, authorName: "A", body: "b", createdAt });
  const map = groupComments([c("2", "row-6", "2026-12-02T00:00:00Z"), c("3", "row-7", "2026-12-01T00:00:00Z"), c("1", "row-6", "2026-12-01T00:00:00Z")]);
  assert.deepEqual(map.get("row-6")!.map((x) => x.id), ["1", "2"]);
  assert.deepEqual(map.get("row-7")!.map((x) => x.id), ["3"]);
});

test("every line item from the first spreadsheet tab is present with a unique id", () => {
  const ids = KPI_SECTIONS.flatMap((s) => s.items.map((i) => i.id));
  assert.equal(ids.length, 32);
  assert.equal(new Set(ids).size, 32);
});
