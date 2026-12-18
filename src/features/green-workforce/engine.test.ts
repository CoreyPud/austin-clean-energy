import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gateHourly, gateStatus, plannerScore, reliabilityScore, sheetPasses, sceneScore, findJobs } from './engine';
import { POSTINGS } from './data';

test('Austin pay check preserves the supplied annual-to-hourly conversion and unknown pay', () => {
  assert.equal(gateHourly('Austin'), 86588 / 12 / 352);
  assert.equal(gateStatus({ ...POSTINGS[0], hr: null }, 20), 'Unknown pay');
  assert.equal(gateStatus({ ...POSTINGS[0], hr: 20 }, 20), 'Pass');
});

test('job filters keep only the requested metro and career above the pay and confidence gates', () => {
  const sample = { ...POSTINGS[0], metro: 'Austin' as const, career: 'solar' as const, hr: 30, conf: 0.7 };
  const rows = findJobs({ metro: 'Austin', career: 'solar', passOnly: true, minConf: 0.7 }, [
    sample, { ...sample, hr: null }, { ...sample, hr: 10 }, { ...sample, metro: 'Houston' }, { ...sample, career: 'elec' }, { ...sample, conf: 0.5 },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].hr, 30);
});

test('morning practice retains the supplied ten-minute buffer rule', () => {
  assert.deepEqual(plannerScore(270), { score: 100, buffer: 10, note: 'You arrive on time with 10 minutes to spare.' });
});

test('reliability requires three visits and permits five minutes of lateness', () => {
  assert.equal(reliabilityScore([{ planned: 420, arrived: 425 }]), null);
  assert.equal(reliabilityScore([{ planned: 420, arrived: 425 }, { planned: 420, arrived: 426 }, { planned: 420, arrived: 420 }]), 67);
});

test('practice spreadsheet accepts cell-based totals but not typed answers or code', () => {
  assert.equal(sheetPasses('=SUM(B1:B4)', { B1: 8, B2: 7.5, B3: 6, B4: 8 }, 29.5).ok, true);
  assert.equal(sheetPasses('=29.5', {}, 29.5).ok, false);
  assert.equal(sheetPasses('=alert(1)', {}, 1).ok, false);
});

test('reading practice keeps the supplied forty-sixty weighting', () => {
  assert.equal(sceneScore([], [{ plausible: true }], null), null);
  assert.equal(sceneScore([], [{ plausible: true }], 3), 60);
  assert.equal(sceneScore([0], [{ plausible: true }], 3), 100);
});