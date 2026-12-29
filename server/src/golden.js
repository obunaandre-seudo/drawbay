export const GOLDEN_BASE_VALUE_USD = 1550;
export const GOLDEN_REFERRAL_RATE = 0.05;
export const GOLDEN_AUTO_UNLOCK_RATE = 0.025;

export const GOLDEN_COUNTRY_ALLOCATIONS = Object.freeze([
  ['Nigeria',25],['Ghana',10],['Kenya',10],['South Africa',8],['USA',10],['UK',7],
  ['Canada',5],['India',8],['Philippines',5],['Cameroon',4],['Uganda',3],['Brazil',5]
].map(([country,total]) => Object.freeze({country,total})));

export const goldenSeatLabel = number => `Golden ${String(number).padStart(3,'0')}`;

export function calculateGoldenRewards(amount) {
  const cents = Math.round(Number(amount) * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new TypeError('Paid task amount must be positive');
  return {
    referral5: Math.round(cents * GOLDEN_REFERRAL_RATE) / 100,
    golden2_5: Math.round(cents * GOLDEN_AUTO_UNLOCK_RATE) / 100
  };
}

export function calculateWalletRedemption(usdAmount,ngnPerUsd,totalNgnMinor) {
  const usdCents=Math.round(Number(usdAmount)*100);
  const rate=Number(ngnPerUsd);
  const totalMinor=Number(totalNgnMinor);
  if(!Number.isSafeInteger(usdCents)||usdCents<0||!Number.isFinite(rate)||rate<=0||!Number.isSafeInteger(totalMinor)||totalMinor<0)
    throw new TypeError('Wallet amount, exchange rate, and purchase total must be valid');
  const discountMinor=Math.round(usdCents*rate);
  if(!Number.isSafeInteger(discountMinor))throw new TypeError('Wallet conversion is outside the supported range');
  if(discountMinor>totalMinor)throw new RangeError('Wallet spend cannot exceed the design purchase total');
  return {usdCents,discountMinor,cashMinor:totalMinor-discountMinor};
}
