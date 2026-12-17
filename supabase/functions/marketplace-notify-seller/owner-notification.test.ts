import assert from 'node:assert/strict';
import test from 'node:test';
import { ownerInstallNotification } from './owner-notification.ts';

const inquiry = {
  id: '7df7d2f0-3ca4-4b4e-b75d-c84a1a4821ef',
  listingTitle: 'Six used panels',
  buyerName: 'Test Buyer',
  buyerEmail: 'buyer@example.com',
  buyerPhone: '512-555-0100',
  message: 'Could you help me install these?',
  wantsInstallHelp: true,
  installNotes: 'One-story metal roof.',
};

test('ordinary private messages do not notify the site owner', () => {
  assert.equal(ownerInstallNotification({ ...inquiry, wantsInstallHelp: false }), null);
});

test('an installation request gives the owner the buyer reply details and a stable deduplication key', () => {
  const notification = ownerInstallNotification(inquiry);
  assert.equal(notification?.replyTo, inquiry.buyerEmail);
  assert.equal(notification?.idempotencyKey, `marketplace-install-help-${inquiry.id}`);
  assert.match(notification?.text ?? '', /Six used panels/);
  assert.match(notification?.text ?? '', /One-story metal roof/);
});

test('the owner request keeps installation separate from the equipment sale', () => {
  assert.match(ownerInstallNotification(inquiry)?.text ?? '', /separate service, from a separate provider, at a separate cost/);
});
