import { test } from "node:test";
import assert from "node:assert/strict";
import { ASSESSMENT_CACHE_DAYS, readAssessmentCache, writeAssessmentCache } from "./assessment-cache";

function memoryStore(maxChars = Infinity) {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    removeItem: (k: string) => { m.delete(k); },
    setItem: (k: string, v: string) => {
      const others = [...m].filter(([x]) => x !== k).reduce((a, [, x]) => a + x.length, 0);
      if (others + v.length > maxChars) throw new Error("QuotaExceededError");
      m.set(k, v);
    },
  };
}
const key = { address: "1520 Rutherford Ln, Austin, TX", propertyType: "commercial", location: { lat: 30.33787, lng: -97.680983 } };

test("a finished lookup is reused for the same address, type and map point only", () => {
  const s = memoryStore();
  writeAssessmentCache(s, key, { kw: 1 }, 0);
  assert.deepEqual(readAssessmentCache(s, { ...key, address: " 1520 rutherford ln,  Austin, TX " }, 1), { kw: 1 });
  assert.equal(readAssessmentCache(s, { ...key, location: null }, 1), null);
  assert.equal(readAssessmentCache(s, { ...key, location: { lat: 30.3371, lng: -97.6795 } }, 1), null);
  assert.equal(readAssessmentCache(s, { ...key, propertyType: "nonprofit" }, 1), null);
});

test("a saved lookup expires after 30 days", () => {
  const s = memoryStore();
  writeAssessmentCache(s, key, { kw: 1 }, 0);
  assert.equal(ASSESSMENT_CACHE_DAYS, 30);
  assert.deepEqual(readAssessmentCache(s, key, 30 * 86400000), { kw: 1 });
  assert.equal(readAssessmentCache(s, key, 30 * 86400000 + 1), null);
});

test("when storage is full the oldest saved lookup is dropped first", () => {
  const s = memoryStore(150);
  const big = "x".repeat(40);
  assert.ok(writeAssessmentCache(s, { address: "1 A St", propertyType: "commercial" }, big, 1));
  assert.ok(writeAssessmentCache(s, { address: "2 B St", propertyType: "commercial" }, big, 2));
  assert.ok(writeAssessmentCache(s, { address: "3 C St", propertyType: "commercial" }, big, 3));
  assert.equal(readAssessmentCache(s, { address: "1 A St", propertyType: "commercial" }, 4), null);
  assert.equal(readAssessmentCache(s, { address: "3 C St", propertyType: "commercial" }, 4), big);
});
