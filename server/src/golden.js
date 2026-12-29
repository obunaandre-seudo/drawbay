export const GOLDEN_BASE_VALUE_USD = 1550;
export const GOLDEN_REFERRAL_RATE = 0.05;
export const GOLDEN_AUTO_UNLOCK_RATE = 0.025;

export const GOLDEN_COUNTRY_ALLOCATIONS = Object.freeze([
  ['Nigeria',25],['Ghana',10],['Kenya',10],['South Africa',8],['USA',10],['UK',7],
  ['Canada',5],['India',8],['Philippines',5],['Cameroon',4],['Uganda',3],['Brazil',5]
].map(([country,total]) => Object.freeze({country,total})));

export const goldenSeatLabel = number => `Golden ${String(number).padStart(3,'0')}`;

export async function claimGoldenSeat(client, { userId, country, market, phone = '', status = 'active', guardianName = '', guardianContact = '' }) {
  await client.query('SELECT pg_advisory_xact_lock(73001229)');
  const existing = await client.query('SELECT seat_no FROM golden_seats WHERE current_user_id=$1', [userId]);
  if (existing.rows[0]) return { error: 'This account already has one Golden seat', status: 409 };
  const allocation = await client.query('SELECT total FROM golden_country_allocations WHERE country=$1 FOR UPDATE', [country]);
  if (!allocation.rows[0]) return { error: 'Choose one of the supported Golden 100 countries', status: 400 };
  const filled = await client.query('SELECT count(*)::int AS count FROM golden_seats WHERE country=$1', [country]);
  if (Number(filled.rows[0]?.count || 0) >= Number(allocation.rows[0].total)) {
    return { error: `${country} allocation is full`, status: 409, full: true };
  }
  const last = await client.query('SELECT COALESCE(max(seat_no),0)::int AS last FROM golden_seats');
  const seatNo = Number(last.rows[0]?.last || 0) + 1;
  if (seatNo > 100) return { error: 'All 100 Golden seats are assigned', status: 409, full: true };
  const created = await client.query(`INSERT INTO golden_seats(seat_no,current_user_id,country,market,phone,member_status,guardian_name,guardian_contact)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`, [seatNo,userId,country,market,phone,status,guardianName,guardianContact]);
  await client.query(`INSERT INTO golden_wallet_entries(seat_no,entry_type,amount,currency,status,memo,unlocked_at)
    VALUES($1,'base',$2,'USD','available','Golden 100 base wallet value',now())`, [seatNo,GOLDEN_BASE_VALUE_USD]);
  return { seat: created.rows[0] };
}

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
