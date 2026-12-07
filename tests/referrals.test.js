import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateReferralCommission, isReferralCode, normalizeReferralCode, REFERRAL_RATE } from '../server/src/referrals.js';

test('normalizes and validates generated referral codes', () => {
  assert.equal(normalizeReferralCode('  a1bc23de45f6 '), 'A1BC23DE45F6');
  assert.equal(isReferralCode('A1BC23DE45F6'), true);
  assert.equal(isReferralCode('not-a-code'), false);
  assert.equal(isReferralCode('A1BC23DE45F'), false);
});

test('calculates referral rewards at two percent rounded to cents', () => {
  assert.equal(REFERRAL_RATE, 0.02);
  assert.equal(calculateReferralCommission(12000), 240);
  assert.equal(calculateReferralCommission(1250.5), 25.01);
  assert.equal(calculateReferralCommission(9.99), 0.2);
});

test('rejects invalid sale amounts', () => {
  assert.throws(() => calculateReferralCommission(-1), TypeError);
  assert.throws(() => calculateReferralCommission(Number.NaN), TypeError);
});