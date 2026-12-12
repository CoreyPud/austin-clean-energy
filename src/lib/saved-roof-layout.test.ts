import { test } from "node:test";
import assert from "node:assert/strict";
import { restoreRoofLayout, saveRoofLayout } from "./saved-roof-layout";
import { orderedLayoutPanels, panelKey, togglePanelEdit } from "./roof-layout-edits";
import type { RoofLayoutChoices } from "./saved-roof-layout";
import type { SolarPanel } from "./solar-filters";

const panels: SolarPanel[] = Array.from({ length: 6 }, (_, i) => ({
  lat: 30.3 - i * .00002, lon: -97.7, orientation: "PORTRAIT",
  yearlyEnergyDcKwh: 700, segmentIndex: i < 3 ? 0 : 1,
}));
const empty = (): RoofLayoutChoices => restoreRoofLayout(undefined);
const roundTrip = (choices: RoofLayoutChoices) => restoreRoofLayout(JSON.parse(JSON.stringify(saveRoofLayout(choices))));

test("saving and reopening retains exactly the same individually added and removed panels", () => {
  const removed = togglePanelEdit(panels, [], 3, empty().panelEdits, panelKey(panels[0]));
  const added = togglePanelEdit(panels, [], 2, removed.edits, panelKey(panels[5]));
  const choices = { ...empty(), panelEdits: added.edits };
  const before = orderedLayoutPanels(panels, [], choices.panelEdits).slice(0, 3).map(panelKey);
  const reopened = roundTrip(choices);
  assert.deepEqual(reopened.panelEdits, choices.panelEdits);
  assert.deepEqual(orderedLayoutPanels(panels, [], reopened.panelEdits).slice(0, 3).map(panelKey), before);
  assert.ok(before.includes(panelKey(panels[5])));
  assert.ok(!before.includes(panelKey(panels[0])));
});

test("saving preserves roof choices, added roof source geometry, and blocked areas", () => {
  const choices = { ...empty(), excludedSegments: new Set([0]), preferredSegments: [1],
    addedRoofs: [{ panels, roofSegments: [{ segmentIndex: 0, azimuthDeg: 180, pitchDeg: 5, areaM2: 500 }] }],
    blockedAreas: [{ minLat: 30.2, maxLat: 30.21, minLon: -97.7, maxLon: -97.69 }],
  };
  assert.deepEqual(roundTrip(choices), choices);
});

test("old saves and invalid layouts reopen with clean choices instead of another property's edits", () => {
  for (const value of [undefined, null, {}, { version: 2 }, { version: 1, panelEdits: null }]) {
    assert.deepEqual(restoreRoofLayout(value), empty());
  }
  const first = empty();
  first.excludedSegments.add(3);
  first.panelEdits.removed.push(panelKey(panels[0]));
  assert.equal(empty().excludedSegments.size, 0);
  assert.deepEqual(empty().panelEdits.removed, []);
});