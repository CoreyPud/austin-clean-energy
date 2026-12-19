import { test } from "node:test";
import assert from "node:assert/strict";
import { campusProbePoints, mergeCampusRoofs } from "./campus-roofs.ts";

const center = { latitude: 30.27, longitude: -97.74 };
const roof = (name: string, north: number, area = 300, energy = 700) => ({ name,
  center: { ...center, latitude: center.latitude + north / 111320 },
  solarPotential: { maxArrayAreaMeters2: area, panelCapacityWatts: 400,
    roofSegmentStats: [{ stats: { areaMeters2: area } }],
    solarPanels: [{ center, segmentIndex: 0, yearlyEnergyDcKwh: energy }] } });

test("includes every discovered large roof within 500 feet without a four-building cap", () => {
  const main = roof("main", 0);
  const result = mergeCampusRoofs(main, [20, 40, 60, 80, 100, 150].map(n => roof(`roof-${n}`, n)), center);
  assert.equal(result.extraBuildings, 6);
  assert.deepEqual(result.solarPotential.solarPanels.map((p: any) => p.segmentIndex), [0, 1, 2, 3, 4, 5, 6]);
  assert.match(result.campusNotice, /ownership are not verified/);
});
test("rejects roofs beyond 500 feet, small roofs, shade and duplicate buildings", () => {
  const main = roof("main", 0), good = roof("good", 100);
  const result = mergeCampusRoofs(main, [main, good, good, roof("far", 153), roof("shed", 50, 100), roof("shade", 75, 300, 50)], center);
  assert.equal(result.extraBuildings, 1);
  assert.equal(result.solarPotential.solarPanels.length, 2);
});
test("probes cover near and outer campus distances inside the 500-foot radius", () => {
  const points = campusProbePoints(center);
  assert.equal(points.length, 28);
  assert.ok(points.some(p => Math.abs((p.latitude - center.latitude) * 111320 - 150) < 0.001));
});