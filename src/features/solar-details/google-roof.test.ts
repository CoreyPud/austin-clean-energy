import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "./pvwatts-settings-data";
import { buildableRoofPanels, decodePanels, roofPlanes, runRoofModel, type RoofPlane } from "./google-roof";

const south: RoofPlane = { segmentIndex: 0, panels: 100, tiltDeg: 20, azimuthDeg: 180, googleSunHours: 1700 };
const run = (planes: RoofPlane[], s = DEFAULT_SETTINGS) => runRoofModel(s, planes, { panelWatts: 400 });
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} is not close to ${b}`);

test("starts from Google's measured sun for each roof plane", () => {
  const r = run([south, { ...south, segmentIndex: 1, panels: 50, azimuthDeg: 90, googleSunHours: 1500 }]);
  near(r.kwDc, 60);
  near(r.googleSunKwh, 40 * 1700 + 20 * 1500, 1e-3);
});

test("loss steps add up to the AC output", () => {
  const r = run([south]);
  near(r.waterfall.slice(0, -1).reduce((p, c) => p + c.kwh, 0), r.acAnnual, 1e-3);
  assert.ok(r.acAnnual < r.googleSunKwh);
});

test("does not count shade twice: the shading loss line has no effect", () => {
  const heavy = { ...DEFAULT_SETTINGS, losses: { ...DEFAULT_SETTINGS.losses, shading: 25 } };
  near(run([south], heavy).acAnnual, run([south]).acAnnual);
});

test("a shadier plane produces proportionally less before clipping", () => {
  const sunny = run([south]).planes[0]!;
  const shady = run([{ ...south, googleSunHours: 850 }]).planes[0]!;
  near(shady.acBeforeClipKwh / sunny.acBeforeClipKwh, 0.5);
  near(shady.sunFactor, sunny.sunFactor / 2);
});

test("clips the combined output at the inverter rating", () => {
  const r = run([south], { ...DEFAULT_SETTINGS, dcAcRatio: 2 });
  near(r.acRatingKw, 20);
  assert.ok(Math.max(...r.dayProfileKw.flat()) <= 20 + 1e-9);
  assert.ok(r.clippedKwh > 0);
});

test("keeps only panels that pass the 80% sun rule and groups them by roof plane", () => {
  const segs = [{ segmentIndex: 0, azimuthDeg: 170, pitchDeg: 18 }, { segmentIndex: 1 }];
  const panels = decodePanels({ lat: 30.27, lon: -97.74 }, [[0, 0, 0, 700, 0], [10, 10, 0, 720, 0], [20, 20, 1, 400, 1]]);
  const kept = buildableRoofPanels(panels, segs, "residential");
  assert.deepEqual(kept.map(p => p.yearlyEnergyDcKwh), [720, 700]);
  assert.deepEqual(roofPlanes(kept, segs), [{ segmentIndex: 0, panels: 2, tiltDeg: 18, azimuthDeg: 170, googleSunHours: 1775 }]);
});
