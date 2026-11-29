import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INITIATIVE_CONTEXT, formatGhg } from './initiative-context';
import { METRIC_HELP_DEFINITIONS } from './MetricHelp';

const sourceRows = [
  [9, 12, 18, 12.956625], [1, 13, 6.5, 5.1699375],
  [10, 14, 5.5, 3.7389], [3, 15, 3.2, 2.2568],
  [2, 16, 8.5, 4.72971875], [4, 17, 1.1, 0.9452025],
  [11, 18, 1.8, 1.55952], [7, 19, 6.8, 4.764675],
  [5, 20, 1.4, 0.70875], [12, 21, 1.2, 0.8586],
  [13, 22, 0.65, 0.54834], [15, 23, 0.45, 0.1828125],
  [14, 24, 4.2, 2.3205], [8, 25, 2.6, 1.94701],
  [6, 26, 0.55, 0.33985875],
];
for (const [id, row, midpoint, adjusted] of sourceRows) {
  test(`initiative ${id} retains exact GHG estimates from workbook R${row}:S${row}`, () => {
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
});

test('metric tooltips do not reference spreadsheet column letters', () => {
  for (const [key, [name, description]] of Object.entries(METRIC_HELP_DEFINITIONS)) {
    assert.doesNotMatch(
      `${name} ${description}`,
      /\bcolumn\s+[A-Z]\b|\b[A-Z]\d+:[A-Z]\d+\b/i,
      `Tooltip "${key}" should not reference spreadsheet column letters`
    );
  }
});

test('missing emissions remain missing, never an invented zero', () => {
  assert.equal(formatGhg(INITIATIVE_CONTEXT[16]?.ghgMid), 'Not supplied');
  assert.equal(formatGhg(0), '0.00');
});