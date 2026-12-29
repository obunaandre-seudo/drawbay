export const REFERRAL_RATE = 0.05;

export const normalizeReferralCode = value => String(value ?? '').trim().toUpperCase();
export const isReferralCode = value => /^[A-F0-9]{12}$/.test(value);

export function calculateReferralCommission(amount) {
  const saleCents = Math.round(Number(amount) * 100);
  if (!Number.isSafeInteger(saleCents) || saleCents < 0) {
    throw new TypeError('Sale amount must be a non-negative currency amount');
  }
  return Math.round(saleCents * REFERRAL_RATE) / 100;
}
