import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dcDerived } from './dataCenter';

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