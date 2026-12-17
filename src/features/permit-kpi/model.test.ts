import { test } from "node:test";
import assert from "node:assert/strict";
import { KPI_SECTIONS, KPI_COLUMNS, KPI_STATUSES, filterSortKpiRows, kpiTableRows, groupComments, validateComment } from "./model.ts";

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

test("statuses use exactly the five working group choices without inferring initial values", () => {
  assert.deepEqual(KPI_STATUSES, ["In discussion", "Needs data source", "Needs data cleaning", "Archive", "Operational"]);
  assert.ok(kpiTableRows([]).every(row => row.status === ""));
});

test("a saved status follows its KPI and clearing it restores unassigned without changing other rows", () => {
  for (const status of KPI_STATUSES) {
    const rows = kpiTableRows([], { "row-6": status });
    assert.equal(rows.find(row => row.id === "row-6")!.status, status);
    assert.ok(rows.filter(row => row.id !== "row-6").every(row => row.status === ""));
  }
  assert.equal(kpiTableRows([]).find(row => row.id === "row-6")!.status, "");
});

test("each column filters its own text including hidden discussion authors and notes", () => {
  const rows = kpiTableRows([{ id: "test", itemId: "row-6", authorName: "Jane", body: "Clean the dates", createdAt: "2026-12-17" }], { "row-6": "Needs data cleaning" });
  for (const [column, query] of [["kpi", "apply to issued"], ["source", "ASD"], ["status", "data cleaning"], ["comments", "jane"], ["comments", "clean the dates"]] as const) {
    const found = filterSortKpiRows(rows, { [column]: query }, null, "asc");
    assert.ok(found.some(row => row.id === "row-6"));
    assert.ok(found.every(row => (column === "comments" ? row.commentsText : row[column]).toLowerCase().includes(query.toLowerCase())));
  }
  assert.ok(filterSortKpiRows(rows, { who: "Megan" }, null, "asc").every(row => row.who.includes("Megan")));
  assert.equal(filterSortKpiRows(rows, { comments: "not a real phrase" }, null, "asc").length, 0);
});

test("all five columns sort in either direction and combined filters narrow rows", () => {
  const rows = kpiTableRows([], { "row-6": "Operational", "row-7": "Archive" });
  for (const column of KPI_COLUMNS) {
    const value = (row: typeof rows[number]) => column === "comments" ? row.commentsText : row[column];
    for (const direction of ["asc", "desc"] as const) {
      const sorted = filterSortKpiRows(rows, {}, column, direction);
      for (let i = 1; i < sorted.length; i++) assert.ok(value(sorted[i - 1]).localeCompare(value(sorted[i]), undefined, { numeric: true, sensitivity: "base" }) * (direction === "asc" ? 1 : -1) <= 0);
    }
  }
  assert.deepEqual(filterSortKpiRows(rows, { kpi: "issued to completed", who: "Megan" }, null, "asc").map(r => r.id), ["row-7"]);
});
