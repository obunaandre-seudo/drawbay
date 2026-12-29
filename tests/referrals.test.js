import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateReferralCommission, isReferralCode, normalizeReferralCode, REFERRAL_RATE } from '../server/src/referrals.js';
import { calculateGoldenRewards, calculateWalletRedemption, GOLDEN_AUTO_UNLOCK_RATE, GOLDEN_BASE_VALUE_USD, GOLDEN_COUNTRY_ALLOCATIONS } from '../server/src/golden.js';

test('normalizes and validates generated referral codes', () => {
  assert.equal(normalizeReferralCode('  a1bc23de45f6 '), 'A1BC23DE45F6');
  assert.equal(isReferralCode('A1BC23DE45F6'), true);
  assert.equal(isReferralCode('not-a-code'), false);
  assert.equal(isReferralCode('A1BC23DE45F'), false);
});

test('calculates ordinary referral rewards at five percent rounded to cents', () => {
  assert.equal(REFERRAL_RATE, 0.05);
  assert.equal(calculateReferralCommission(12000), 600);
  assert.equal(calculateReferralCommission(1250.5), 62.53);
  assert.equal(calculateReferralCommission(9.99), 0.5);
});

test('Golden 100 unlocks 2.5% with the 5% reward and allocates exactly 100 seats', () => {
  assert.equal(GOLDEN_BASE_VALUE_USD, 1550);
  assert.equal(GOLDEN_AUTO_UNLOCK_RATE, 0.025);
  assert.deepEqual(calculateGoldenRewards(12000), {referral5:600,golden2_5:300});
  assert.equal(GOLDEN_COUNTRY_ALLOCATIONS.reduce((sum,item)=>sum+item.total,0),100);
});

test('rejects invalid sale amounts', () => {
  assert.throws(() => calculateReferralCommission(-1), TypeError);
  assert.throws(() => calculateReferralCommission(Number.NaN), TypeError);
});

test('converts USD wallet spend to NGN at the saved checkout rate',()=>{
  assert.deepEqual(calculateWalletRedemption(10,1500,2_000_000),{usdCents:1000,discountMinor:1_500_000,cashMinor:500_000});
  assert.throws(()=>calculateWalletRedemption(10.01,1500,1_500_000),RangeError);
  assert.throws(()=>calculateWalletRedemption(1,0,100_000),TypeError);
});
