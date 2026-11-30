import { test } from 'node:test';
import assert from 'node:assert/strict';

import { INITIAL_INITIATIVES } from './policy-model';
import { filterInitiativesByQuery, initiativeSearchText } from './initiative-search';

const ids = (query: string) =>
  filterInitiativesByQuery(INITIAL_INITIATIVES, query).map((item) => item.id);

test('a blank or whitespace-only search keeps all 17 supplied initiatives', () => {
  assert.equal(INITIAL_INITIATIVES.length, 17);
  assert.deepEqual(ids(''), INITIAL_INITIATIVES.map((item) => item.id));
  assert.deepEqual(ids('   '), INITIAL_INITIATIVES.map((item) => item.id));
});

test('agency abbreviations find the initiatives that name them', () => {
  const puct = ids('PUCT');
  assert.ok(puct.includes(9), 'agency appointments run through the PUCT');
  assert.ok(puct.includes(1), 'the grid-affordability directive names the PUCT');
  assert.equal(puct.length, 8);

  assert.deepEqual(ids('GLO'), [8], 'only the GLO-led initiative matches GLO');
  assert.deepEqual(ids('SECO'), [4, 11]);
});

test('search is case-insensitive and ignores stray spaces', () => {
  assert.deepEqual(ids('  tceq  '), ids('TCEQ'));
});

test('multiple terms must all match the same initiative', () => {
  assert.deepEqual(ids('TCEQ Chair'), [9]);
  assert.deepEqual(ids('TCEQ battery'), [], 'no initiative is both TCEQ and battery');
});

test('a query nothing can match returns nothing rather than the full list', () => {
  assert.deepEqual(ids('zzzqqq'), []);
});

test('searchable text covers the fields advisors ask about', () => {
  const nine = INITIAL_INITIATIVES.find((item) => item.id === 9);
  assert.ok(nine);
  const text = initiativeSearchText(nine);
  assert.ok(text.includes('tceq'), 'venue/agency is searchable');
  assert.ok(text.includes('governor'), 'the responsible office is searchable');
  assert.ok(text.includes(nine.policyArea.toLowerCase()), 'policy area is searchable');
});
