import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAP_ROWS, capEstimates, dcDerived, rateRows, solarWorkforce } from './dataCenter';

test('construction-to-permanent comparison uses individual site peaks, not concurrent employment', () => {
  assert.equal(dcDerived().constructionPerPermanent, 598000 / 74000);
});

test('Texas construction comparison uses the concurrent early-2028 peak', () => {
  assert.equal(dcDerived().concurrentShareOfTexasConstruction, 418000 / 924000);
});

test('hosting-industry comparison uses the supplied 2024 employment baseline', () => {
  assert.equal(dcDerived().permanentVsHosting2024, 74000 / 48000);
});

test('workers from farther away subtract the reported local job count', () => {
  assert.equal(dcDerived().nonLocalConstruction, 403000);
});

test('employment drop compares combined employment at peak and late 2032', () => {
  assert.equal(dcDerived().dropAfterPeak, 366000);
});

test('capacity estimates multiply planned megawatts by the supplied EPA factors', () => {
  const solar = capEstimates(CAP_ROWS[0]);
  const wind = capEstimates(CAP_ROWS[1]);
  assert.equal(solar.construction, 167888);
  assert.equal(solar.operations, 4546);
  assert.equal(wind.construction, 64740);
  assert.equal(wind.operations, 1383);
});

test('battery estimate uses the supplied NREL substitute and has no operations factor', () => {
  const battery = capEstimates(CAP_ROWS[2]);
  assert.equal(battery.construction, 309880);
  assert.equal(battery.operations, null);
  assert.equal(capEstimates(CAP_ROWS[5]).construction, null);
});

test('build rates use the four- and six-year windows and 2025 comparison paces', () => {
  const [solar, wind, battery] = rateRows();
  assert.equal(solar.long, 2.65);
  assert.equal(solar.short, 3.975);
  assert.equal(Math.round(solar.longPct! * 100), 24);
  assert.equal(Math.round(solar.shortPct! * 100), 36);
  assert.equal(wind.now, null);
  assert.equal(wind.longPct, null);
  assert.equal(Math.round(battery.longPct! * 100), 141);
  assert.equal(Math.round(battery.shortPct! * 100), 212);
});

test('solar workforce comparison uses the observed Texas rate and exposes the EPA mismatch', () => {
  const result = solarWorkforce();
  assert.equal(Math.round(result.perGW), 1165);
  assert.equal(Math.round(result.extraLong), 3088);
  assert.equal(Math.round(result.extraShort), 4633);
  assert.equal(Math.round(result.totalObserved), 18531);
  assert.equal(Math.round(result.epaAtToday), 116149);
  assert.equal(Math.round(result.epaRatio), 9);
  assert.equal(Math.round(result.withPpaPct * 100), 32);
});