import assert from 'node:assert/strict';
import test from 'node:test';
import { allowedMarketplacePhotoPaths } from './photo-access.ts';

const seller = '88fc6fe9-c9f8-41be-88bd-8165fbd4cfec';
const otherSeller = '29d2b5dd-f133-4030-9bc4-e8132333c11f';
const visiblePhoto = `${otherSeller}/visible.jpg`;
const hiddenPhoto = `${otherSeller}/hidden.jpg`;
const ownDraftPhoto = `${seller}/draft.jpg`;

test('only requested photos attached to visible listings are publicly allowed', () => {
  assert.deepEqual(
    allowedMarketplacePhotoPaths([visiblePhoto, hiddenPhoto], [{ photos: [visiblePhoto] }]),
    [visiblePhoto],
  );
});

test('a hidden or removed listing does not make its photos public', () => {
  assert.deepEqual(allowedMarketplacePhotoPaths([hiddenPhoto], []), []);
});

test('a verified seller can still access an unpublished upload of their own', () => {
  assert.deepEqual(allowedMarketplacePhotoPaths([ownDraftPhoto], [], seller), [ownDraftPhoto]);
});

test('a signed-in seller cannot access another seller’s unpublished upload', () => {
  assert.deepEqual(allowedMarketplacePhotoPaths([hiddenPhoto], [], seller), []);
});
