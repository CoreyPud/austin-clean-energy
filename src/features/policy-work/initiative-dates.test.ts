import { test } from 'node:test';
import assert from 'node:assert/strict';

import { INITIAL_INITIATIVES } from './policy-model';
import {
  compareByStartDate,
  formatInitiativeDate,
  initiativeSprintWindow,
  initiativeStartDate,
} from './initiative-dates';

test('every supplied initiative has a 2027 campaign start date', () => {
  assert.equal(INITIAL_INITIATIVES.length, 17);
  for (const item of INITIAL_INITIATIVES) {
    assert.match(
      initiativeStartDate(item.id) ?? '',
      /^2027-\d{2}-\d{2}$/,
      `initiative ${item.id} needs a 2027 start date`,
    );
  }
});

test('start dates reproduce the supplied campaign windows', () => {
  assert.equal(initiativeStartDate(1), '2027-01-04');
  assert.equal(initiativeStartDate(9), '2027-01-04');
  assert.equal(initiativeStartDate(4), '2027-01-12');
  assert.equal(initiativeStartDate(10), '2027-03-15');
  assert.equal(initiativeStartDate(14), '2027-05-01');
});

test('dates read the way advisors expect and missing dates say so', () => {
  assert.equal(formatInitiativeDate('2027-01-04'), 'Jan 4, 2027');
  assert.equal(formatInitiativeDate('2027-05-01'), 'May 1, 2027');
  assert.equal(formatInitiativeDate(undefined), 'Not supplied');
  assert.equal(formatInitiativeDate('not a date'), 'Not supplied');
});

test('sorting by start date runs earliest first and unsupplied dates last', () => {
  const ids = [14, 1, 9, 999, 4];
  assert.deepEqual([...ids].sort(compareByStartDate), [1, 9, 4, 14, 999]);
});

test('the sprint window behind a start date stays available for hover detail', () => {
  assert.match(initiativeSprintWindow(1) ?? '', /^Sprint 1/);
  assert.equal(initiativeSprintWindow(999), undefined);
});
