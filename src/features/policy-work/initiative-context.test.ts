import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INITIATIVE_CONTEXT, formatGhg } from './initiative-context';
import source from './initiatives-v2.6.json';
import { INITIAL_INITIATIVES, scoreInitiative, directGhgTotal } from './policy-model';

const sourceRows = [
  [9, 12, 18, 12.956625], [1, 13, 6.5, 5.1699375],
  [10, 14, 5.5, 3.7389], [3, 15, 3.2, 2.2568],
  [2, 16, 8.5, 4.72971875], [16, 17, 6, 3.51],
  [17, 18, 8.5, 6.09875], [4, 19, 1.1, 0.9452025],
  [11, 20, 1.8, 1.55952], [7, 21, 6.8, 4.764675],
  [5, 22, 1.4, 0.70875], [12, 23, 1.2, 0.8586],
  [13, 24, 0.65, 0.54834], [15, 25, 0.45, 0.1828125],
  [14, 26, 4.2, 2.3205], [8, 27, 2.6, 1.94701],
  [6, 28, 0.55, 0.33985875],
];
for (const [id, row, midpoint, adjusted] of sourceRows) {
  test(`initiative ${id} retains exact v2.6 GHG estimates from source row ${row}`, () => {
    const context = INITIATIVE_CONTEXT[id];
    assert.equal(context.sourceRow, row);
    assert.equal(context.ghgMid, midpoint);
    assert.equal(context.ghgRiskAdjusted, adjusted);
    assert.ok(context.keyStakeholders.includes('Executive Lead:'));
  });
}

test('key stakeholders match workbook entries for representative initiatives', () => {
  assert.ok(INITIATIVE_CONTEXT[9].keyStakeholders.includes('Senate Nominations Committee'));
  assert.ok(INITIATIVE_CONTEXT[2].keyStakeholders.includes('Sen. Charles Schwertner'));
  assert.ok(INITIATIVE_CONTEXT[8].keyStakeholders.includes('Land Commissioner-elect Benjamin Flores'));
  assert.ok(INITIATIVE_CONTEXT[6].keyStakeholders.includes('watch TDU utility pushback'));
  assert.ok(INITIATIVE_CONTEXT[17].keyStakeholders.includes('PUCT Commissioners & ERCOT (RIWG)'));
});

test('v2.6 includes exactly 17 unique initiatives', () => {
  assert.equal(INITIAL_INITIATIVES.length, 17);
  assert.equal(new Set(INITIAL_INITIATIVES.map((item) => item.id)).size, 17);
});

test('annual gross impact matches the v2.6 portfolio', () => {
  assert.equal(INITIAL_INITIATIVES.reduce((sum, item) => sum + item.impactM, 0), 19322.5);
});

test('capture-adjusted EV matches the v2.6 portfolio', () => {
  const total = INITIAL_INITIATIVES.reduce((sum, item) => sum + scoreInitiative(item).evM, 0);
  assert.ok(Math.abs(total - 13090.4288125) < 0.00001);
});

test('direct GHG excludes the overlapping 18 MMT appointments umbrella', () => {
  assert.equal(directGhgTotal(INITIAL_INITIATIVES), 58.95);
  assert.equal(directGhgTotal(INITIAL_INITIATIVES.filter((item) => item.id === 9)), 0);
  assert.equal(directGhgTotal(INITIAL_INITIATIVES.filter((item) => item.id === 17)), 8.5);
});

test('generation interconnection uses 82% base, 25% risk, and 0.5 penalty', () => {
  const item = INITIAL_INITIATIVES.find((item) => item.id === 17);
  assert.ok(item);
  const result = scoreInitiative(item);
  assert.ok(Math.abs(result.pWin - 0.82) < 1e-12);
  assert.ok(Math.abs(result.adjustedPWin - 0.7175) < 1e-12);
  assert.ok(Math.abs(result.evM - 1004.5) < 1e-9);
  assert.ok(Math.abs(result.roe - 287) < 1e-9);
});

for (const record of source) {
  test(`initiative ${record.id} scoring matches v2.6 cached formulas`, () => {
    const result = scoreInitiative(record);
    assert.ok(Math.abs(result.pWin - record.baselinePWin) < 1e-9);
    assert.ok(Math.abs(result.adjustedPWin - record.baselineAdjustedPWin) < 1e-9);
    assert.ok(Math.abs(result.evM - record.baselineEvM) < 1e-6);
    assert.ok(Math.abs(result.roe - record.baselineRoe) < 1e-6);
  });
}

test('zero capture penalty preserves base probability and zero weights return zero EV', () => {
  const item = INITIAL_INITIATIVES[0];
  assert.equal(scoreInitiative(item, undefined, 0).adjustedPWin, scoreInitiative(item).pWin);
  assert.equal(scoreInitiative(item, { L: 0, D: 0, F: 0, R: 0 }).evM, 0);
});

test('missing emissions remain missing, never an invented zero', () => {
  assert.equal(formatGhg(INITIATIVE_CONTEXT[999]?.ghgMid), 'Not supplied');
  assert.equal(formatGhg(0), '0.00');
});