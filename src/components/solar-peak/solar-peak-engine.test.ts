import test from "node:test";
import assert from "node:assert/strict";
import { installed, series } from "./solar-peak-engine";
import { DEFAULT_LOW } from "./solar-peak-data";

test("each buildout reaches its stated 2035 local solar capacity", () => {
  assert.equal(installed("goal", 2035), 405);
  assert.equal(installed("stretch", 2035), 600);
  assert.equal(installed("roofs", 2035), 2400);
});

test("the default spring day has extra solar only on the every-roof stress test", () => {
  assert.equal(series("goal", "spring", 2035, DEFAULT_LOW).pow, 0);
  assert.equal(series("stretch", "spring", 2035, DEFAULT_LOW).pow, 0);
  assert.ok(series("roofs", "spring", 2035, DEFAULT_LOW).pow > 0);
});

test("the 2035 goal does not exceed demand on the hottest summer day", () => {
  const result = series("goal", "summer", 2035, DEFAULT_LOW);
  assert.equal(result.pow, 0);
  assert.equal(result.mwh, 0);
});
