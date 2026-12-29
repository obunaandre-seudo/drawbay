import crypto from 'node:crypto';
import { query, transaction, log } from '../lib.js';
import { REFERRAL_RATE } from '../referrals.js';
import { GOLDEN_AUTO_UNLOCK_RATE, calculateWalletRedemption } from '../golden.js';
import { processOrderRefund } from '../refunds.js';
import { wrap, need, approvedSeller, bad } from '../middleware.js';

const paystackKey = () => process.env.PAYSTACK_SECRET_KEY;
const newReference = () => `drawbay_${crypto.randomUUID().replaceAll('-', '')}`;
const nairaToMinor = value => Math.round(Number(value) * 100);
const money = value => Number((Math.round(Number(value) * 100) / 100).toFixed(2));

async function paystack(path, options = {}) {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_COMMERCE !== 'true') throw Object.assign(new Error('Checkout has not been enabled for this deployment'), { status: 503 });
  if (!paystackKey()) throw Object.assign(new Error('Card payments are not configured'), { status: 503 });
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${paystackKey()}`, 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const body = await response.json();
  if (!response.ok || !body.status) throw Object.assign(new Error('Payment provider could not process this request'), { status: 502 });
  return body.data;
}

async function initializePayment({ user, purpose, amount, projectId = null, metadata = {} }) {
  const reference = newReference();
  const amountMinor = nairaToMinor(amount);
  const root = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
  const callback = purpose === 'upload_fee'
    ? `${root}/seller/upload-payment/success?project=${encodeURIComponent(projectId)}`
    : `${root}/checkout/success`;
  await query('INSERT INTO payments (reference,user_id,purpose,project_id,amount_minor,metadata) VALUES ($1,$2,$3,$4,$5,$6)',
    [reference, user.id, purpose, projectId, amountMinor, metadata]);
  try {
    const result = await paystack('/transaction/initialize', { method: 'POST', body: JSON.stringify({
      email: user.email, amount: amountMinor, currency: 'NGN', reference, callback_url: callback,
      metadata: { drawbayPaymentId: reference, purpose }
    }) });
    await query('UPDATE payments SET checkout_url=$1 WHERE reference=$2', [result.authorization_url, reference]);
    return { reference, authorizationUrl: result.authorization_url, accessCode: result.access_code };
  } catch (error) {
    await query("UPDATE payments SET status='failed' WHERE reference=$1", [reference]);
    throw error;
  }
}

const allocateCents = (total, weights) => {
  if (!weights.length) return [];
  const denominator = weights.reduce((sum,weight)=>sum+weight,0);
  if (denominator <= 0) return weights.map((_,index)=>index===weights.length-1?total:0);
  let assigned=0;
  return weights.map((weight,index)=>{
    if(index===weights.length-1)return total-assigned;
    const value=Math.floor(total*weight/denominator);
    assigned+=value;
    return value;
  });
};

async function walletBalances(client, userId) {
  const { rows } = await client.query(`SELECT
    (SELECT COALESCE(sum(amount) FILTER (WHERE status='available' AND entry_type IN ('referral_5','refund','adjustment') AND currency='USD'),0)
      - COALESCE(sum(amount) FILTER (WHERE status IN ('pending','available') AND entry_type='spend'),0)
     FROM member_wallet_entries WHERE user_id=$1) AS account_usd,
    (SELECT COALESCE(sum(amount) FILTER (WHERE status='available' AND entry_type IN ('base','referral_5','golden_2_5','refund','adjustment') AND currency='USD'),0)
      - COALESCE(sum(amount) FILTER (WHERE status IN ('pending','available') AND entry_type='spend'),0)
     FROM golden_wallet_entries WHERE seat_no=(SELECT seat_no FROM golden_seats WHERE current_user_id=$1) AND currency='USD') AS golden_usd,
    (SELECT seat_no FROM golden_seats WHERE current_user_id=$1) AS seat_no`, [userId]);
  return { accountUsd:Math.max(0,Number(rows[0]?.account_usd||0)),goldenUsd:Math.max(0,Number(rows[0]?.golden_usd||0)),seatNo:rows[0]?.seat_no===null?null:Number(rows[0]?.seat_no) };
}

async function insertSpend(client, paymentId, userId, source, amountCents, status) {
  if (!amountCents) return;
  const values=[paymentId,amountCents/100];
  if(source.type==='golden'){
    await client.query(`INSERT INTO golden_wallet_entries(seat_no,payment_id,entry_type,amount,currency,status,memo)
      VALUES($1,$2,'spend',$3,'USD',$4,'Design purchase wallet redemption')`,[source.seatNo,paymentId,values[1],status]);
  }else{
    await client.query(`INSERT INTO member_wallet_entries(user_id,payment_id,entry_type,amount,currency,status,memo)
      VALUES($1,$2,'spend',$3,'USD',$4,'Design purchase wallet redemption')`,[userId,paymentId,values[1],status]);
  }
}

async function completeCheckout(client, current, paymentRow=current) {
  const items = Array.isArray(current.metadata?.items) ? current.metadata.items : [];
  const fx=Number(current.metadata?.fxNgnPerUsd);
  for (const item of items) {
    await client.query(`INSERT INTO orders (payment_id,buyer_id,project_id,seller_id,amount,commission,
        wallet_spend_usd,golden_wallet_spend_usd,account_wallet_spend_usd,wallet_spend_seat_no,cash_amount_minor)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (payment_id,project_id) DO NOTHING`,
    [current.id,current.user_id,item.projectId,item.sellerId,item.unitPrice*item.qty,
      item.unitPrice*item.qty*Number(current.metadata?.commissionRate??0.15),
      item.walletSpendUsd||0,item.goldenWalletSpendUsd||0,item.accountWalletSpendUsd||0,item.walletSpendSeatNo||null,item.cashAmountMinor||0]);
  }
  if(Number(current.amount_minor)>0){
    const rewards=await client.query(`INSERT INTO referral_commissions(order_id,referrer_id,referred_user_id,amount,rate,currency,wallet_amount_usd)
      SELECT o.id,u.referred_by_id,o.buyer_id,ROUND(o.amount * $3::numeric,2),$3::numeric,'NGN',
        ROUND((o.amount / $2::numeric) * $3::numeric,2)
      FROM orders o JOIN users u ON u.id=o.buyer_id
      WHERE o.payment_id=$1 AND u.referred_by_id IS NOT NULL AND ROUND((o.amount / $2::numeric) * $3::numeric,2)>0
      ON CONFLICT(order_id) DO NOTHING RETURNING order_id,referrer_id,wallet_amount_usd`,[current.id,fx,REFERRAL_RATE]);
    await client.query(`INSERT INTO member_wallet_entries(user_id,order_id,entry_type,amount,currency,status,memo,unlocked_at)
      SELECT c.referrer_id,c.order_id,'referral_5',c.wallet_amount_usd,'USD','available','5% referral reward after verified Paystack payment',now()
      FROM referral_commissions c JOIN orders o ON o.id=c.order_id
      WHERE o.payment_id=$1 AND c.status='earned' AND c.wallet_amount_usd>0
        AND NOT EXISTS(SELECT 1 FROM golden_seats gs WHERE gs.current_user_id=c.referrer_id)
      ON CONFLICT(order_id,entry_type) WHERE order_id IS NOT NULL DO NOTHING`,[current.id]);
    for(const reward of rewards.rows)await client.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[reward.referrer_id,`You earned $${Number(reward.wallet_amount_usd).toFixed(2)} USD in referral wallet credit. It can be spent on designs.`]);
    await client.query(`INSERT INTO golden_wallet_entries(seat_no,order_id,entry_type,amount,currency,status,memo,unlocked_at)
      SELECT gs.seat_no,c.order_id,'referral_5',c.wallet_amount_usd,'USD','available','5% referral reward after verified Paystack payment',now()
      FROM referral_commissions c JOIN orders o ON o.id=c.order_id JOIN golden_seats gs ON gs.current_user_id=c.referrer_id
      WHERE o.payment_id=$1 AND c.status='earned' AND c.wallet_amount_usd>0
      ON CONFLICT(order_id,entry_type) WHERE order_id IS NOT NULL DO NOTHING`,[current.id]);
    await client.query(`INSERT INTO golden_wallet_entries(seat_no,order_id,entry_type,amount,currency,status,memo,unlocked_at)
      SELECT gs.seat_no,o.id,'golden_2_5',ROUND((o.amount / $2::numeric) * $3::numeric,2),'USD','available',
        'Automatic 2.5% Golden reward released with the 5% after verified Paystack payment',now()
      FROM orders o JOIN users buyer ON buyer.id=o.buyer_id JOIN golden_seats gs ON gs.current_user_id=buyer.referred_by_id
      WHERE o.payment_id=$1 AND ROUND((o.amount / $2::numeric) * $3::numeric,2)>0
      ON CONFLICT(order_id,entry_type) WHERE order_id IS NOT NULL DO NOTHING`,[current.id,fx,GOLDEN_AUTO_UNLOCK_RATE]);
  }
  await client.query("UPDATE golden_wallet_entries SET status='available',unlocked_at=now() WHERE payment_id=$1 AND entry_type='spend' AND status='pending'",[current.id]);
  await client.query("UPDATE member_wallet_entries SET status='available',unlocked_at=now() WHERE payment_id=$1 AND entry_type='spend' AND status='pending'",[current.id]);
  await client.query('DELETE FROM cart_items WHERE buyer_id=$1 AND project_id=ANY($2::uuid[])',[current.user_id,items.map(item=>item.projectId)]);
  await client.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[current.user_id,'Your project purchase is confirmed. Download your files from Purchases.']);
  for(const sellerId of new Set(items.map(item=>item.sellerId)))await client.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[sellerId,'You made a sale on Guaranteed Impressions. View your seller dashboard for details.']);
  await log(current.user_id,`Verified order payment ${current.reference}`,client);
  return {payment:paymentRow,orders:(await client.query('SELECT * FROM orders WHERE payment_id=$1 ORDER BY created_at',[current.id])).rows};
}

async function failPayment(reference) {
  await transaction(async client=>{
    const {rows}=await client.query("UPDATE payments SET status='failed' WHERE reference=$1 AND status='pending' RETURNING id",[reference]);
    if(!rows[0])return;
    await client.query("UPDATE golden_wallet_entries SET status='reversed' WHERE payment_id=$1 AND entry_type='spend' AND status='pending'",[rows[0].id]);
    await client.query("UPDATE member_wallet_entries SET status='reversed' WHERE payment_id=$1 AND entry_type='spend' AND status='pending'",[rows[0].id]);
  });
}

async function fulfill(reference) {
  const existing=await query('SELECT * FROM payments WHERE reference=$1',[reference]);
  const payment=existing.rows[0];
  if(!payment)return {error:'Payment reference not found',status:404};
  if(payment.status==='success')return {payment,orders:(await query('SELECT * FROM orders WHERE payment_id=$1 ORDER BY created_at',[payment.id])).rows};
  if(payment.status==='failed')return {error:'This payment is no longer active. Start checkout again.',status:409};
  const verified=await paystack(`/transaction/verify/${encodeURIComponent(reference)}`,{method:'GET'});
  if(verified.reference!==reference||verified.currency!==payment.currency||Number(verified.amount)!==Number(payment.amount_minor))return {error:'Payment details did not match the order',status:400};
  if(verified.status!=='success'){
    if(['failed','abandoned'].includes(String(verified.status).toLowerCase()))await failPayment(reference);
    return {error:'Payment has not completed',status:409};
  }
  return transaction(async client=>{
    const locked=await client.query('SELECT * FROM payments WHERE id=$1 FOR UPDATE',[payment.id]);
    const current=locked.rows[0];
    if(current.status==='success')return {payment:current,orders:(await client.query('SELECT * FROM orders WHERE payment_id=$1 ORDER BY created_at',[current.id])).rows};
    if(current.status!=='pending')return {error:'This payment is no longer active. Start checkout again.',status:409};
    const updated=(await client.query("UPDATE payments SET status='success',paid_at=now() WHERE id=$1 RETURNING *",[current.id])).rows[0];
    if(current.purpose==='upload_fee'){
      await client.query("UPDATE projects SET fee_paid=true,status='awaiting_fee' WHERE id=$1 AND seller_id=$2",[current.project_id,current.user_id]);
      await log(current.user_id,`Paid upload fee for project ${current.project_id}`,client);
      return {payment:updated,orders:[]};
    }
    return completeCheckout(client,current,updated);
  });
}

export default function paymentRoutes(app) {
  app.get('/api/wallet',need('buyer','seller'),wrap(async(req,res)=>{
    const balances=await walletBalances({query},req.user.id);
    const settings=(await query('SELECT ngn_per_usd FROM settings WHERE id=true')).rows[0];
    res.set('Cache-Control','private, no-store');
    res.json({accountUsd:balances.accountUsd,goldenUsd:balances.goldenUsd,availableUsd:money(balances.accountUsd+balances.goldenUsd),ngnPerUsd:settings?.ngn_per_usd===null||settings?.ngn_per_usd===undefined?null:Number(settings.ngn_per_usd)});
  }));

  app.post('/api/payments/checkout',need('buyer'),wrap(async(req,res)=>{
    if(process.env.NODE_ENV==='production'&&process.env.ENABLE_COMMERCE!=='true')return res.status(503).json({error:'Checkout has not been enabled for this deployment'});
    const input=req.body?.items;
    if(!Array.isArray(input)||input.length<1||input.length>50)return bad(res,'Choose at least one project');
    const quantities=new Map();
    for(const item of input){
      const projectId=String(item?.projectId||item?.id||'');
      const qty=Number(item?.qty||1);
      if(!/^[0-9a-f-]{36}$/i.test(projectId)||!Number.isInteger(qty)||qty<1||qty>99)return bad(res,'Cart contains an invalid item');
      quantities.set(projectId,(quantities.get(projectId)||0)+qty);
    }
    const products=await query("SELECT id,seller_id,price FROM projects WHERE status='published' AND slug NOT LIKE 'drawbay-test-plan-%' AND id=ANY($1::uuid[])",[[...quantities.keys()]]);
    if(products.rows.length!==quantities.size)return res.status(409).json({error:'A project in your cart is no longer available'});
    const settings=(await query('SELECT commission_rate,ngn_per_usd FROM settings WHERE id=true')).rows[0];
    const fx=Number(settings?.ngn_per_usd);
    if(!(fx>0))return res.status(503).json({error:'Wallet conversion is not configured. An administrator must set the NGN per USD rate before checkout.'});
    const requested=Number(req.body?.walletSpendUsd||0);
    if(!Number.isFinite(requested)||requested<0||requested>1_000_000_000)return bad(res,'Enter a valid USD wallet amount');
    const items=products.rows.map(product=>({projectId:product.id,sellerId:product.seller_id,unitPrice:Number(product.price),qty:quantities.get(product.id)}));
    const grossCents=items.map(item=>nairaToMinor(item.unitPrice*item.qty));
    const totalMinor=grossCents.reduce((sum,value)=>sum+value,0);
    let redemption;
    try{redemption=calculateWalletRedemption(requested,fx,totalMinor);}
    catch(error){return bad(res,error instanceof RangeError?error.message:'Enter a valid USD wallet amount and exchange rate');}
    const {usdCents:requestedCents,discountMinor,cashMinor}=redemption;
    const sourceAllocations=await transaction(async client=>{
      await client.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[req.user.id]);
      const balances=await walletBalances(client,req.user.id);
      if(requestedCents>Math.round((balances.accountUsd+balances.goldenUsd)*100))return {error:'Your available USD wallet balance is too low',status:409};
      let remaining=requestedCents;
      const sources=[];
      const goldenCents=Math.min(remaining,Math.round(balances.goldenUsd*100));
      if(goldenCents){sources.push({type:'golden',seatNo:balances.seatNo,cents:goldenCents});remaining-=goldenCents;}
      const accountCents=Math.min(remaining,Math.round(balances.accountUsd*100));
      if(accountCents){sources.push({type:'account',cents:accountCents});remaining-=accountCents;}
      if(remaining)return {error:'Your available USD wallet balance changed. Refresh checkout and try again.',status:409};
      const discountParts=allocateCents(discountMinor,grossCents);
      const goldenParts=allocateCents(goldenCents,grossCents);
      const accountParts=allocateCents(accountCents,grossCents);
      const orderItems=items.map((item,index)=>({...item,cashAmountMinor:grossCents[index]-discountParts[index],
        goldenWalletSpendUsd:goldenParts[index]/100,accountWalletSpendUsd:accountParts[index]/100,
        walletSpendUsd:(goldenParts[index]+accountParts[index])/100,walletSpendSeatNo:goldenParts[index]?balances.seatNo:null}));
      const reference=newReference();
      const metadata={items:orderItems,commissionRate:Number(settings.commission_rate),fxNgnPerUsd:fx,
        walletSpendUsd:requestedCents/100,walletSources:sources.map(source=>({type:source.type,seatNo:source.seatNo||null,amountUsd:source.cents/100}))};
      const payment=(await client.query(`INSERT INTO payments(reference,user_id,purpose,amount_minor,status,metadata,paid_at)
        VALUES($1,$2,'checkout',$3,$4,$5,CASE WHEN $4=0 THEN now() ELSE NULL END) RETURNING *`,
        [reference,req.user.id,cashMinor,cashMinor===0?'success':'pending',metadata])).rows[0];
      for(const source of sources)await insertSpend(client,payment.id,req.user.id,source,source.cents,cashMinor===0?'available':'pending');
      if(cashMinor===0){
        const completion=await completeCheckout(client,payment,payment);
        return {payment,completion,walletOnly:true};
      }
      return {payment,walletOnly:false};
    });
    if(sourceAllocations.error)return res.status(sourceAllocations.status).json({error:sourceAllocations.error});
    const payment=sourceAllocations.payment;
    if(sourceAllocations.walletOnly)return res.status(201).json({reference:payment.reference,authorizationUrl:null,walletOnly:true});
    try{
      const root=(process.env.APP_URL||'http://localhost:5173').replace(/\/$/,'');
      const result=await paystack('/transaction/initialize',{method:'POST',body:JSON.stringify({email:req.user.email,amount:Number(payment.amount_minor),currency:'NGN',reference:payment.reference,callback_url:`${root}/checkout/success`,metadata:{drawbayPaymentId:payment.reference,purpose:'checkout'}})});
      await query('UPDATE payments SET checkout_url=$1 WHERE id=$2',[result.authorization_url,payment.id]);
      res.status(201).json({reference:payment.reference,authorizationUrl:result.authorization_url,accessCode:result.access_code});
    }catch(error){await failPayment(payment.reference);throw error;}
  }));

  app.post('/api/seller/projects/:id/upload-fee/checkout',need('seller'),approvedSeller,wrap(async(req,res)=>{
    const {rows}=await query("SELECT id,title,status,fee_paid FROM projects WHERE id=$1 AND seller_id=$2",[req.params.id,req.user.id]);
    const project=rows[0];
    if(!project)return res.status(404).json({error:'Project not found'});
    if(project.fee_paid)return res.status(409).json({error:'Upload fee has already been paid'});
    if(!['awaiting_fee','payment_pending'].includes(project.status))return res.status(409).json({error:'Project is not ready for upload-fee payment'});
    const setting=(await query('SELECT upload_fee FROM settings WHERE id=true')).rows[0];
    const payment=await initializePayment({user:req.user,purpose:'upload_fee',amount:setting.upload_fee,projectId:project.id,metadata:{projectId:project.id}});
    res.status(201).json(payment);
  }));

  app.get('/api/payments/verify/:reference',need('buyer','seller'),(req,res,next)=>req.user.role==='seller'?approvedSeller(req,res,next):next(),wrap(async(req,res)=>{
    const {rows}=await query('SELECT id,user_id FROM payments WHERE reference=$1',[req.params.reference]);
    const payment=rows[0];
    if(!payment||payment.user_id!==req.user.id)return res.status(404).json({error:'Payment not found'});
    const result=await fulfill(req.params.reference);
    if(result.error)return res.status(result.status).json({error:result.error});
    res.json({status:result.payment.status,purpose:result.payment.purpose,orders:result.orders});
  }));

  app.post('/api/payments/paystack/webhook',wrap(async(req,res)=>{
    const secret=paystackKey();
    if(!secret||!Buffer.isBuffer(req.body))return res.sendStatus(400);
    const signature=String(req.headers['x-paystack-signature']||'');
    const expected=crypto.createHmac('sha512',secret).update(req.body).digest();
    let supplied;
    try{supplied=Buffer.from(signature,'hex');}catch{return res.sendStatus(401);}
    if(supplied.length!==expected.length||!crypto.timingSafeEqual(supplied,expected))return res.sendStatus(401);
    const event=JSON.parse(req.body.toString('utf8'));
    if(event.event==='charge.success'&&event.data?.reference){
      const checked=await fulfill(String(event.data.reference));
      if(checked.error&&checked.status!==404)return res.status(500).json({error:'Payment verification will be retried'});
    }
    if(event.event==='charge.failed'&&event.data?.reference)await failPayment(String(event.data.reference));
    if(['transfer.success','transfer.failed','transfer.reversed'].includes(event.event)&&event.data?.reference){
      const status=event.event==='transfer.success'?'completed':'failed';
      await transaction(async client=>{
        const allowed=event.event==='transfer.reversed'?"status IN ('processing','completed')":"status='processing'";
        const {rows}=await client.query(`UPDATE payouts SET status=$1,failure_reason=$2 WHERE transfer_reference=$3 AND ${allowed} RETURNING seller_id,id`,[status,status==='failed'?String(event.data.reason||event.event).slice(0,500):null,String(event.data.reference)]);
        if(rows[0]){
          await client.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[rows[0].seller_id,status==='completed'?'Your seller payout has been sent.':'Your seller payout did not complete. Contact Guaranteed Impressions support.']);
          await client.query('INSERT INTO audit(who,what) VALUES($1,$2)',['Paystack webhook',`Payout ${rows[0].id} ${status}`]);
        }
      });
    }
    const refundStatuses={'refund.pending':'pending','refund.processing':'processing','refund.needs-attention':'needs-attention','refund.failed':'failed','refund.processed':'processed'};
    if(refundStatuses[event.event]&&event.data?.id){
      const status=refundStatuses[event.event];
      await transaction(async client=>{
        const {rows}=await client.query(`UPDATE refunds SET status=$1,updated_at=now() WHERE provider_id=$2 RETURNING order_id,payment_id`,[status,String(event.data.id)]);
        if(rows[0]&&status==='processed'){
          await processOrderRefund(client,rows[0].order_id);
          await client.query('INSERT INTO audit(who,what) VALUES($1,$2)',['Paystack webhook',`Refund processed for order ${rows[0].order_id}`]);
        }
      });
    }
    res.sendStatus(200);
  }));
}
