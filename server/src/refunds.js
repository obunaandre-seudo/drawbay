export async function processOrderRefund(client,orderId){
  const order=(await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE',[orderId])).rows[0];
  if(!order||order.status==='refunded')return order||null;
  await client.query("UPDATE orders SET status='refunded' WHERE id=$1",[orderId]);
  await client.query("UPDATE referral_commissions SET status='reversed' WHERE order_id=$1 AND status='earned'",[orderId]);
  await client.query("UPDATE golden_wallet_entries SET status='reversed' WHERE order_id=$1 AND entry_type IN ('referral_5','golden_2_5') AND status IN ('pending','available')",[orderId]);
  await client.query("UPDATE member_wallet_entries SET status='reversed' WHERE order_id=$1 AND entry_type='referral_5' AND status IN ('pending','available')",[orderId]);
  if(Number(order.golden_wallet_spend_usd)>0&&order.wallet_spend_seat_no)await client.query(`INSERT INTO golden_wallet_entries(seat_no,order_id,entry_type,amount,currency,status,memo,unlocked_at)
    VALUES($1,$2,'refund',$3,'USD','available','Design refund restored Golden wallet spend',now())
    ON CONFLICT(order_id,entry_type) WHERE order_id IS NOT NULL DO NOTHING`,[order.wallet_spend_seat_no,order.id,order.golden_wallet_spend_usd]);
  if(Number(order.account_wallet_spend_usd)>0)await client.query(`INSERT INTO member_wallet_entries(user_id,order_id,entry_type,amount,currency,status,memo,unlocked_at)
    VALUES($1,$2,'refund',$3,'USD','available','Design refund restored account wallet spend',now())
    ON CONFLICT(order_id,entry_type) WHERE order_id IS NOT NULL DO NOTHING`,[order.buyer_id,order.id,order.account_wallet_spend_usd]);
  return order;
}
