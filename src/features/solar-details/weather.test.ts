import { test } from "node:test";
import assert from "node:assert/strict";
import { AUSTIN_WEATHER, DEFAULT_SETTINGS, migrateLegacyWeather, usesAustinMonthlyWeather } from "./pvwatts-settings-data";
import { runRoofModel } from "./google-roof";

test("weather baseline is derived from the verified 8760-hour Camp Mabry TMY3 file", () => {
  assert.equal(AUSTIN_WEATHER.stationId, "722544");
  assert.equal(AUSTIN_WEATHER.hoursPerMonth.reduce((a, b) => a + b, 0), 8760);
  assert.equal(DEFAULT_SETTINGS.ghiMonthly[0], 3.015935);
  assert.equal(DEFAULT_SETTINGS.tempMonthly[6], 28.857527);
  assert.equal(AUSTIN_WEATHER.sourceSha256, "e3ac62dc47b66574f5e415ef299d6c7a8e472fecd73c6c1872356324ee4781af");
});

test("unchanged saved placeholders migrate to the verified monthly baseline without changing other inputs", () => {
  const old = { ...DEFAULT_SETTINGS, systemCapacityKw: 55,
    ghiMonthly: [3.1, 4.0, 5.0, 5.7, 6.1, 6.6, 6.5, 6.2, 5.2, 4.3, 3.4, 2.9],
    tempMonthly: [10.6, 12.8, 16.7, 21.1, 25.0, 28.3, 30.0, 30.0, 26.7, 21.7, 15.6, 11.1] };
  const migrated = migrateLegacyWeather(old);
  assert.deepEqual(migrated.ghiMonthly, DEFAULT_SETTINGS.ghiMonthly);
  assert.deepEqual(migrated.tempMonthly, DEFAULT_SETTINGS.tempMonthly);
  assert.equal(migrated.systemCapacityKw, 55);
  assert.ok(usesAustinMonthlyWeather(migrated));
});

test("custom weather stays intact and is not labeled the unedited TMY3 baseline", () => {
  const custom = { ...DEFAULT_SETTINGS, ghiMonthly: Array(12).fill(4.2), tempMonthly: Array(12).fill(22) };
  assert.deepEqual(migrateLegacyWeather(custom), custom);
  assert.equal(usesAustinMonthlyWeather(custom), false);
});

test("Detailed Solar annual AC output equals the sum of its twelve monthly outputs", () => {
  const r = runRoofModel(DEFAULT_SETTINGS, [
    { segmentIndex: 0, panels: 100, tiltDeg: 20, azimuthDeg: 180, googleSunHours: 1700 },
    { segmentIndex: 1, panels: 50, tiltDeg: 10, azimuthDeg: 90, googleSunHours: 1500 },
  ], { panelWatts: 400 });
  assert.equal(r.acMonthly.length, 12);
  assert.ok(r.acMonthly.every(n => n > 0));
  assert.equal(r.acAnnual, r.acMonthly.reduce((a, b) => a + b, 0));
  assert.ok(Math.abs(r.googleSunKwh - 98000) < 1e-3);
});
