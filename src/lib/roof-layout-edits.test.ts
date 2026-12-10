import { test } from "node:test";
import assert from "node:assert/strict";
import { activeRoofPanelCounts, orderedLayoutPanels, roofToggleSystemKw, filterBlockedPanels, mergeAddedRoof, togglePanelEdit, panelKey, NO_PANEL_EDITS, type BlockedArea, type PanelEdits } from "./roof-layout-edits";
import type { SolarPanel } from "./solar-filters";

const makePanel = (lat: number, lon: number, segmentIndex = 0): SolarPanel => ({
  lat,
  lon,
  orientation: "PORTRAIT",
  yearlyEnergyDcKwh: 700,
  segmentIndex,
});

test("deselecting an active array reduces DC size by its selected panel capacity, not the entire possible roof", () => {
  const ordered = orderedLayoutPanels([makePanel(30.3, -97.7, 0), makePanel(30.29999, -97.7, 0), makePanel(30.29, -97.7, 1)]);
  const counts = activeRoofPanelCounts(ordered, 0.8, 400);
  assert.deepEqual(counts, { 0: 2 });
  assert.equal(roofToggleSystemKw(0.8, counts[0], 3, 400), 0);
});

test("including a possible but inactive array adds its panel capacity to DC size", () => {
  assert.equal(roofToggleSystemKw(8, 0, 10, 400), 12);
});

test("blue available panels are not included in active roof counts", () => {
  const ordered = orderedLayoutPanels([makePanel(30.3, -97.7, 0), makePanel(30.29999, -97.7, 0), makePanel(30.29, -97.7, 1)]);
  assert.deepEqual(activeRoofPanelCounts(ordered, 0.4, 400), { 0: 1 });
  assert.deepEqual(activeRoofPanelCounts(ordered, 0, 400), {});
});

test("adding a blue roof selects that roof rather than increasing panels on unrelated roofs", () => {
  const panels = [makePanel(30.3, -97.7, 0), makePanel(30.29999, -97.7, 0), makePanel(30.29, -97.7, 1)];
  const ordered = orderedLayoutPanels(panels, [1]);
  assert.deepEqual(activeRoofPanelCounts(ordered, 0.4, 400), { 1: 1 });
});

test("filterBlockedPanels removes panels inside any blocked box and keeps panels outside", () => {
  const panels = [makePanel(30.2501, -97.7501, 0), makePanel(30.2515, -97.7515, 1)];
  const boxes: BlockedArea[] = [{ minLat: 30.251, maxLat: 30.252, minLon: -97.752, maxLon: -97.751 }];
  const kept = filterBlockedPanels(panels, boxes);
  assert.deepEqual(kept.map((p) => p.segmentIndex), [0]);
});

test("mergeAddedRoof offsets segment indices and skips duplicate panels from already-loaded roofs", () => {
  const existing = [makePanel(30.2501, -97.7501, 0), makePanel(30.2502, -97.7502, 2)];
  const merged = mergeAddedRoof(
    existing,
    { 0: 180, 2: 90 },
    { 0: 5, 2: 10 },
    { 0: 300, 2: 250 },
    {
      panels: [
        makePanel(30.250101, -97.750101, 0), // duplicate of existing panel 0
        makePanel(30.2509, -97.7509, 0),     // new roof panel
      ],
      roofSegments: [{ segmentIndex: 0, azimuthDeg: 270, pitchDeg: 8, areaM2: 400 }],
    },
  );
  assert.equal(merged.addedCount, 1);
  assert.equal(merged.panels.length, 3);
  assert.equal(merged.panels[2].segmentIndex, 3);
  assert.equal(merged.azimuths[3], 270);
  assert.equal(merged.pitches[3], 8);
  assert.equal(merged.segmentAreas[3], 400);
});
// A 3 x 3 block of equally sunny panels, ~1 m apart.
const grid = () => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => makePanel(30.3 - r * 0.00001, -97.7 + c * 0.00001)));
const activeKeys = (panels: SolarPanel[], count: number, edits: PanelEdits) =>
  orderedLayoutPanels(panels, [], edits).slice(0, count).map(panelKey).sort();

test("removing one panel takes out exactly that panel and keeps every other included panel", () => {
  const panels = grid();
  const before = activeKeys(panels, 5, NO_PANEL_EDITS);
  const target = before[2];
  const { edits, delta } = togglePanelEdit(panels, [], 5, NO_PANEL_EDITS, target);
  assert.equal(delta, -1);
  assert.deepEqual(activeKeys(panels, 4, edits), before.filter(k => k !== target));
});

test("adding one available panel includes exactly that panel and keeps every other included panel", () => {
  const panels = grid();
  const before = activeKeys(panels, 4, NO_PANEL_EDITS);
  const target = panelKey(orderedLayoutPanels(panels)[8]); // last in the automatic order
  const { edits, delta } = togglePanelEdit(panels, [], 4, NO_PANEL_EDITS, target);
  assert.equal(delta, 1);
  assert.deepEqual(activeKeys(panels, 5, edits), [...before, target].sort());
});

test("a removed panel can be put back, restoring the original layout", () => {
  const panels = grid();
  const before = activeKeys(panels, 5, NO_PANEL_EDITS);
  const removed = togglePanelEdit(panels, [], 5, NO_PANEL_EDITS, before[0]);
  const restored = togglePanelEdit(panels, [], 4, removed.edits, before[0]);
  assert.equal(restored.delta, 1);
  assert.deepEqual(activeKeys(panels, 5, restored.edits), before);
});

test("a hand-removed panel stays out when the system is sized up to the whole roof", () => {
  const panels = grid();
  const target = panelKey(panels[4]);
  const { edits } = togglePanelEdit(panels, [], 9, NO_PANEL_EDITS, target);
  const all = orderedLayoutPanels(panels, [], edits);
  assert.equal(all.length, 8);
  assert.ok(!all.some(p => panelKey(p) === target));
});

test("a hand-added panel that is removed again leaves the layout as it was", () => {
  const panels = grid();
  const before = activeKeys(panels, 4, NO_PANEL_EDITS);
  const target = panelKey(orderedLayoutPanels(panels)[8]);
  const added = togglePanelEdit(panels, [], 4, NO_PANEL_EDITS, target);
  const undone = togglePanelEdit(panels, [], 5, added.edits, target);
  assert.equal(undone.delta, -1);
  assert.deepEqual(activeKeys(panels, 4, undone.edits), before);
});
