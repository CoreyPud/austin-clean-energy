import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterByPlaylist,
  normalizePlaylistName,
  playlistCounts,
  playlistNameFromFilename,
  savedPropertyMetrics,
  selectSavedProperties,
  withSavedLowIncome,
} from "./saved-property-table";

const row = (address: string, property_type = "commercial") => ({ address, property_type, updated_at: "2026-10-27", calculator_state: { billingMode: "sso", maxFit: true, costPerW: 2 }, results: { solarInsights: { maxPanels: 500, panelCapacityWatts: 400, sunshineHours: 1800 } } });
test("saved low-income adds ten percentage points to commercial ITC and preserves other inputs", () => {
  const original = row("100 Main St");
  const state = { ...original.calculator_state, federalOptions: { eligible: true, domesticContent: true } };
  const updated = { ...original, calculator_state: withSavedLowIncome(state, true) };
  assert.equal(savedPropertyMetrics({ ...original, calculator_state: state }).creditUsd, 160000);
  assert.equal(savedPropertyMetrics(updated).creditUsd, 200000);
  assert.equal(updated.calculator_state.costPerW, 2);
  assert.equal(updated.calculator_state.federalOptions.domesticContent, true);
});
test("saved residential properties never receive a low-income ITC", () => {
  const residential = row("100 Home St", "single-family");
  const metrics = savedPropertyMetrics({ ...residential, calculator_state: withSavedLowIncome(residential.calculator_state, true) });
  assert.equal(metrics.canSetLowIncome, false);
  assert.equal(metrics.creditUsd, null);
  assert.equal(metrics.ssoKw, null);
});
test("Standard Offer size uses maximum roof fit even when saved VoS size is smaller", () => {
  const property = row("100 Main St");
  const metrics = savedPropertyMetrics({ ...property, calculator_state: { billingMode: "vos", systemKw: 50 } });
  assert.equal(metrics.systemKw, 50);
  assert.equal(metrics.ssoKw, 200);
});
test("address search, property-type filtering, and ascending/descending sorting work together", () => {
  const rows = [row("200 Main St"), row("100 Main St"), row("50 Main St", "single-family"), row("300 Other St")];
  assert.deepEqual(selectSavedProperties(rows, " MAIN ", "Commercial", "address", true).map(r => r.address), ["100 Main St", "200 Main St"]);
  assert.deepEqual(selectSavedProperties(rows, "main", "Commercial", "address", false).map(r => r.address), ["200 Main St", "100 Main St"]);
});
test("filterByPlaylist returns only properties in the selected playlist and all rows when none is selected", () => {
  const rows = [
    { id: "a", ...row("100 School Rd") },
    { id: "b", ...row("200 Office Blvd") },
    { id: "c", ...row("300 School Ln") },
  ];
  const items = [
    { playlist_id: "schools", assessment_id: "a" },
    { playlist_id: "schools", assessment_id: "c" },
    { playlist_id: "offices", assessment_id: "b" },
  ];
  assert.deepEqual(filterByPlaylist(rows, null, items).map(r => r.id), ["a", "b", "c"]);
  assert.deepEqual(filterByPlaylist(rows, "schools", items).map(r => r.id), ["a", "c"]);
  assert.deepEqual(filterByPlaylist(rows, "empty", items).map(r => r.id), []);
});
test("playlistCounts counts only saved rows present in the list", () => {
  const playlists = [
    { id: "p1", name: "Austin Schools", created_at: "2026-11-30", updated_at: "2026-11-30" },
    { id: "p2", name: "Empty", created_at: "2026-11-30", updated_at: "2026-11-30" },
  ];
  const items = [
    { playlist_id: "p1", assessment_id: "a" },
    { playlist_id: "p1", assessment_id: "deleted-row" },
  ];
  const counts = playlistCounts(playlists, items, new Set(["a", "b"]));
  assert.equal(counts.get("p1"), 1);
  assert.equal(counts.get("p2"), 0);
});
test("playlist name normalization and filename fallback clean up whitespace and extensions", () => {
  assert.equal(normalizePlaylistName("  Austin   Schools  "), "Austin Schools");
  assert.equal(playlistNameFromFilename("austin_schools-2026.csv"), "austin schools 2026");
});