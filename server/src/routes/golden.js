import { query as defaultQuery, transaction as defaultTransaction, log } from '../lib.js';
import { wrap, need, bad } from '../middleware.js';
import { GOLDEN_BASE_VALUE_USD } from '../golden.js';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getObjectStorage, getStorageBucket, portfolioStorageUnavailable } from '../object-storage.js';
import crypto from 'node:crypto';

const validStatus = value => ['young','learning','active'].includes(value);
const cleanText = (value, max = 120) => String(value ?? '').trim().slice(0,max);
const memberSeatQuery = `SELECT s.seat_no,s.country,s.market,s.phone,s.photo_object_key,s.member_status,s.guardian_name,s.guardian_contact,
  s.joined_at,s.updated_at,u.id AS user_id,u.name,u.email,u.referral_code
  FROM golden_seats s JOIN users u ON u.id=s.current_user_id WHERE s.current_user_id=$1`;

export default function goldenRoutes(app, overrides = {}) {
  const query = overrides.query || defaultQuery;
  const transaction = overrides.transaction || defaultTransaction;
  const founderEmail=String(process.env.GOLDEN_FOUNDER_EMAIL||'').trim().toLowerCase();
  const adminGuard = overrides.adminGuard || need('admin');
  const memberGuard = overrides.memberGuard || need('buyer','seller');

  app.get('/api/golden/me', memberGuard, wrap(async (req,res) => {
    res.set('Cache-Control','private, no-store');
    const seatResult = await query(memberSeatQuery,[req.user.id]);
    if (!seatResult.rows[0]) return res.json({seat:null});
    const seat = seatResult.rows[0];
    const [totals,history,activities,wallet] = await Promise.all([
      query(`SELECT entry_type,currency,status,COALESCE(sum(amount),0) AS amount FROM (
          SELECT entry_type,currency,status,amount FROM golden_wallet_entries WHERE seat_no=$1 AND currency='USD'
          UNION ALL SELECT entry_type,currency,status,amount FROM member_wallet_entries WHERE user_id=$2
        ) wallet_entries GROUP BY entry_type,currency,status`,[seat.seat_no,req.user.id]),
      query(`SELECT id,entry_type,amount,currency,status,memo,created_at,unlocked_at,order_id FROM (
          SELECT id,entry_type,amount,currency,status,memo,created_at,unlocked_at,order_id FROM golden_wallet_entries WHERE seat_no=$1 AND currency='USD'
          UNION ALL SELECT id,entry_type,amount,currency,status,memo,created_at,unlocked_at,order_id FROM member_wallet_entries WHERE user_id=$2
        ) wallet_history ORDER BY created_at DESC LIMIT 200`,[seat.seat_no,req.user.id]),
      query(`SELECT o.id AS order_id,COALESCE(p.title,'Removed plan') AS task,buyer.name AS referred_member,
          o.amount AS task_amount,o.created_at,
          COALESCE(sum(e.amount) FILTER (WHERE e.entry_type='referral_5'),0) AS referral_5,
          COALESCE(sum(e.amount) FILTER (WHERE e.entry_type='golden_2_5'),0) AS golden_2_5,
          CASE WHEN bool_or(e.status='pending') THEN 'pending' ELSE 'confirmed' END AS escrow_status
        FROM golden_wallet_entries e JOIN orders o ON o.id=e.order_id
        JOIN users buyer ON buyer.id=o.buyer_id LEFT JOIN projects p ON p.id=o.project_id
        WHERE e.seat_no=$1 AND e.entry_type IN ('referral_5','golden_2_5') AND e.currency='USD'
        GROUP BY o.id,p.title,buyer.name,o.amount,o.created_at ORDER BY o.created_at DESC LIMIT 100`,[seat.seat_no]),
      query(`SELECT
        (SELECT COALESCE(sum(amount) FILTER(WHERE status='available' AND entry_type IN ('referral_5','refund','adjustment')),0)
          - COALESCE(sum(amount) FILTER(WHERE status IN ('pending','available') AND entry_type='spend'),0) FROM member_wallet_entries WHERE user_id=$2) AS account_usd,
        (SELECT COALESCE(sum(amount) FILTER(WHERE status='available' AND entry_type IN ('base','referral_5','golden_2_5','refund','adjustment')),0)
          - COALESCE(sum(amount) FILTER(WHERE status IN ('pending','available') AND entry_type='spend'),0) FROM golden_wallet_entries WHERE seat_no=$1 AND currency='USD') AS golden_usd`,[seat.seat_no,req.user.id])
    ]);
    res.json({
      seat:{number:seat.seat_no,label:`Golden ${String(seat.seat_no).padStart(3,'0')}`,country:seat.country,market:seat.market,
        phone:seat.phone,status:seat.member_status,guardianName:seat.guardian_name,guardianContact:seat.guardian_contact,
        joinedAt:seat.joined_at,name:seat.name,email:seat.email,referralCode:seat.referral_code,
        photoUrl:seat.photo_object_key?'/api/golden/photo':null},
      baseValue:{amount:GOLDEN_BASE_VALUE_USD,currency:'USD'},
      wallet:{accountUsd:Math.max(0,Number(wallet.rows[0]?.account_usd||0)),goldenUsd:Math.max(0,Number(wallet.rows[0]?.golden_usd||0)),availableUsd:Math.max(0,Number(wallet.rows[0]?.account_usd||0))+Math.max(0,Number(wallet.rows[0]?.golden_usd||0))},
      totals:totals.rows.map(row=>({type:row.entry_type,currency:row.currency,status:row.status,amount:Number(row.amount)})),
      history:history.rows.map(row=>({...row,amount:Number(row.amount)})),
      activities:activities.rows.map(row=>({...row,taskAmount:Number(row.task_amount),referral5:Number(row.referral_5),golden2_5:Number(row.golden_2_5)}))
    });
  }));

  app.post('/api/golden/photo/presign', memberGuard, wrap(async (req,res) => {
    const contentType=String(req.body?.contentType||'');
    const size=Number(req.body?.size);
    if(!['image/jpeg','image/png','image/webp'].includes(contentType)||!Number.isSafeInteger(size)||size<1||size>5*1024*1024)return bad(res,'Choose a JPG, PNG, or WebP photo no larger than 5 MB');
    const seat=await query('SELECT seat_no FROM golden_seats WHERE current_user_id=$1',[req.user.id]);
    if(!seat.rows[0])return res.status(403).json({error:'A Golden seat is required to upload a member photo'});
    const key=`golden/avatars/${seat.rows[0].seat_no}/${crypto.randomUUID()}`;
    const bucket=getStorageBucket();
    if(!bucket)return res.status(503).json({error:'Member photo storage is not configured'});
    try{
      const url=await getSignedUrl(getObjectStorage(),new PutObjectCommand({Bucket:bucket,Key:key,ContentType:contentType,ContentLength:size}),{expiresIn:300});
      res.json({url,key,headers:{'Content-Type':contentType}});
    }catch(error){throw portfolioStorageUnavailable(error,bucket);}
  }));

  app.post('/api/golden/photo/complete', memberGuard, wrap(async (req,res) => {
    const key=String(req.body?.key||'');
    const contentType=String(req.body?.contentType||'');
    const seat=await query('SELECT seat_no FROM golden_seats WHERE current_user_id=$1',[req.user.id]);
    if(!seat.rows[0])return res.status(403).json({error:'A Golden seat is required to update a member photo'});
    if(!key.startsWith(`golden/avatars/${seat.rows[0].seat_no}/`)||key.length>500)return bad(res,'Member photo key is invalid');
    if(!['image/jpeg','image/png','image/webp'].includes(contentType))return bad(res,'Member photo type is invalid');
    const bucket=getStorageBucket();
    if(!bucket)return res.status(503).json({error:'Member photo storage is not configured'});
    let head;
    try{head=await getObjectStorage().send(new HeadObjectCommand({Bucket:bucket,Key:key}));}
    catch{return res.status(400).json({error:'Uploaded member photo could not be found'});}
    if(head.ContentType!==contentType||!head.ContentLength||head.ContentLength>5*1024*1024)return bad(res,'Uploaded member photo did not pass validation');
    await query('UPDATE golden_seats SET photo_object_key=$1,updated_at=now() WHERE current_user_id=$2',[key,req.user.id]);
    await log(req.user.email,`Updated Golden ${String(seat.rows[0].seat_no).padStart(3,'0')} member photo`);
    res.json({photoUrl:'/api/golden/photo'});
  }));

  app.get('/api/golden/photo', memberGuard, wrap(async (req,res) => {
    const seat=await query('SELECT photo_object_key FROM golden_seats WHERE current_user_id=$1',[req.user.id]);
    if(!seat.rows[0]?.photo_object_key)return res.sendStatus(404);
    const bucket=getStorageBucket();
    if(!bucket)return res.status(503).json({error:'Member photo storage is not configured'});
    try{
      const object=await getObjectStorage().send(new GetObjectCommand({Bucket:bucket,Key:seat.rows[0].photo_object_key}));
      res.set({'Content-Type':object.ContentType||'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
      object.Body.pipe(res);
    }catch(error){throw portfolioStorageUnavailable(error,bucket);}
  }));

  app.post('/api/golden/claim', memberGuard, wrap(async (req,res) => {
    const country = cleanText(req.body?.country,80);
    const market = cleanText(req.body?.market,120);
    const phone = cleanText(req.body?.phone,40);
    const status = cleanText(req.body?.status,20).toLowerCase() || 'active';
    const guardianName = cleanText(req.body?.guardianName,120);
    const guardianContact = cleanText(req.body?.guardianContact,160);
    if (market.length < 2) return bad(res,'Enter your country market or city');
    if (!validStatus(status)) return bad(res,'Choose Young, Learning, or Active for your member status');
    if (status==='young' && (!guardianName || !guardianContact)) return bad(res,'Guardian name and contact are required for a Young member');
    const result = await transaction(async client => {
      await client.query('SELECT pg_advisory_xact_lock(73001229)');
      const user = await client.query("SELECT id,name,role,verified FROM users WHERE id=$1 FOR UPDATE",[req.user.id]);
      if (!user.rows[0] || !['buyer','seller'].includes(user.rows[0].role)) return {error:'Member account not found',status:404};
      if (!user.rows[0].verified) return {error:'Verify your account email before claiming a Golden seat',status:403};
      const existing = await client.query('SELECT seat_no FROM golden_seats WHERE current_user_id=$1',[req.user.id]);
      if (existing.rows[0]) return {error:'This account already has one Golden seat',status:409};
      const allocation = await client.query('SELECT total FROM golden_country_allocations WHERE country=$1 FOR UPDATE',[country]);
      if (!allocation.rows[0]) return {error:'Choose one of the supported Golden 100 countries',status:400};
      const filled = await client.query('SELECT count(*)::int AS count FROM golden_seats WHERE country=$1',[country]);
      if (filled.rows[0].count >= allocation.rows[0].total) return {error:`${country} allocation is full`,status:409};
      const last = await client.query('SELECT COALESCE(max(seat_no),0)::int AS last FROM golden_seats');
      const seatNo = Number(last.rows[0].last)+1;
      if (seatNo > 100) return {error:'All 100 Golden seats are assigned',status:409};
      const created = await client.query(`INSERT INTO golden_seats(seat_no,current_user_id,country,market,phone,member_status,guardian_name,guardian_contact)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,[seatNo,req.user.id,country,market,phone,status,guardianName,guardianContact]);
      await client.query(`INSERT INTO golden_wallet_entries(seat_no,entry_type,amount,currency,status,memo,unlocked_at)
        VALUES($1,'base',$2,'USD','available','Golden 100 base wallet value',now())`,[seatNo,GOLDEN_BASE_VALUE_USD]);
      await log(req.user.email,`Claimed Golden ${String(seatNo).padStart(3,'0')} in ${country} / ${market}`,client);
      return {seat:created.rows[0],name:user.rows[0].name};
    });
    if (result.error) return res.status(result.status).json({error:result.error});
    res.status(201).json({seat:{number:result.seat.seat_no,label:`Golden ${String(result.seat.seat_no).padStart(3,'0')}`,country:result.seat.country,market:result.seat.market,name:result.name}});
  }));

  app.get('/api/admin/golden-100', adminGuard, wrap(async (req,res) => {
    const [allocations,seats,totals,settings] = await Promise.all([
      query(`SELECT a.country,a.total,count(s.seat_no)::int AS filled FROM golden_country_allocations a
        LEFT JOIN golden_seats s ON s.country=a.country GROUP BY a.country,a.total
        ORDER BY CASE a.country WHEN 'Nigeria' THEN 1 WHEN 'Ghana' THEN 2 WHEN 'Kenya' THEN 3 WHEN 'South Africa' THEN 4 WHEN 'USA' THEN 5 WHEN 'UK' THEN 6 WHEN 'Canada' THEN 7 WHEN 'India' THEN 8 WHEN 'Philippines' THEN 9 WHEN 'Cameroon' THEN 10 WHEN 'Uganda' THEN 11 WHEN 'Brazil' THEN 12 ELSE 13 END`),
      query(`SELECT s.seat_no,s.country,s.market,s.phone,s.member_status,s.guardian_name,s.guardian_contact,s.joined_at,
          u.id AS user_id,u.name,u.email,u.referral_code,
          COALESCE(sum(e.amount) FILTER(WHERE e.entry_type='referral_5' AND e.status='available' AND e.currency='USD'),0) AS referral_5,
          COALESCE(sum(e.amount) FILTER(WHERE e.entry_type='golden_2_5' AND e.status='available' AND e.currency='USD'),0) AS golden_2_5
        FROM golden_seats s JOIN users u ON u.id=s.current_user_id
        LEFT JOIN golden_wallet_entries e ON e.seat_no=s.seat_no
        GROUP BY s.seat_no,u.id ORDER BY s.seat_no`),
      query(`SELECT
        (SELECT COALESCE(sum(amount),0) FROM golden_wallet_entries WHERE entry_type='referral_5' AND status='available' AND currency='USD')+
        (SELECT COALESCE(sum(amount),0) FROM member_wallet_entries WHERE entry_type='referral_5' AND status='available') AS referral_5_paid,
        (SELECT COALESCE(sum(amount),0) FROM golden_wallet_entries WHERE entry_type='golden_2_5' AND status='available' AND currency='USD') AS golden_2_5_unlocked,
        (SELECT COALESCE(sum(amount),0) FROM golden_wallet_entries WHERE status='pending' AND entry_type IN ('referral_5','golden_2_5') AND currency='USD')+
        (SELECT COALESCE(sum(amount),0) FROM member_wallet_entries WHERE status='pending' AND entry_type='referral_5') AS escrow_pending`),
      query('SELECT ngn_per_usd FROM settings WHERE id=true')
    ]);
    const filled = seats.rows.length;
    res.set('Cache-Control','private, no-store');
    res.json({
      total:100,filled,totalWalletsCreated:filled,totalValueUsd:100*GOLDEN_BASE_VALUE_USD,
      totalReferral5PaidUsd:Number(totals.rows[0]?.referral_5_paid||0),
      totalGolden2_5UnlockedUsd:Number(totals.rows[0]?.golden_2_5_unlocked||0),
      escrowPendingUsd:Number(totals.rows[0]?.escrow_pending||0),
      ngnPerUsd:settings.rows[0]?.ngn_per_usd===null||settings.rows[0]?.ngn_per_usd===undefined?null:Number(settings.rows[0].ngn_per_usd),
      canApproveAllocation:!!founderEmail&&String(req.user?.email||'').toLowerCase()===founderEmail,
      countries:allocations.rows.map(row=>({country:row.country,total:Number(row.total),filled:Number(row.filled)})),
      seats:seats.rows.map(row=>({...row,number:Number(row.seat_no),referral5:Number(row.referral_5),golden2_5:Number(row.golden_2_5)}))
    });
  }));

  app.patch('/api/admin/golden-100/allocation', adminGuard, wrap(async (req,res) => {
    if(!founderEmail)return res.status(503).json({error:'Golden 100 Founder approval is not configured'});
    if(String(req.user?.email||'').toLowerCase()!==founderEmail)return res.status(403).json({error:'Only the configured Founder may approve an allocation change'});
    const fromCountry=cleanText(req.body?.fromCountry,80);
    const toCountry=cleanText(req.body?.toCountry,80);
    const slots=Number(req.body?.slots);
    const reason=cleanText(req.body?.reason,500);
    if(!Number.isInteger(slots)||slots<1||slots>100)return bad(res,'Choose a positive whole number of seats to move');
    if(!fromCountry||!toCountry||fromCountry===toCountry)return bad(res,'Choose two different countries');
    if(reason.length<5)return bad(res,'Add the Founder approval reason for this change');
    const outcome=await transaction(async client=>{
      const allocations=await client.query('SELECT country,total FROM golden_country_allocations WHERE country=ANY($1::text[]) ORDER BY country FOR UPDATE',[[fromCountry,toCountry]]);
      if(allocations.rows.length!==2)return {error:'Choose countries in the Golden 100 allocation',status:400};
      const from=allocations.rows.find(row=>row.country===fromCountry);
      const to=allocations.rows.find(row=>row.country===toCountry);
      const filled=await client.query('SELECT country,count(*)::int AS filled FROM golden_seats WHERE country=ANY($1::text[]) GROUP BY country',[[fromCountry,toCountry]]);
      const countFor=country=>Number(filled.rows.find(row=>row.country===country)?.filled||0);
      if(countFor(toCountry)<Number(to.total))return {error:`${toCountry} still has available allocated seats`,status:409};
      if(Number(from.total)-slots<countFor(fromCountry))return {error:`${fromCountry} cannot give up ${slots} unfilled seat(s)`,status:409};
      await client.query('UPDATE golden_country_allocations SET total=CASE country WHEN $1 THEN total-$3 WHEN $2 THEN total+$3 END WHERE country=ANY($4::text[])',[fromCountry,toCountry,slots,[fromCountry,toCountry]]);
      await log(req.user.email,`Founder-approved Golden allocation change: ${slots} seat(s) moved from ${fromCountry} to ${toCountry}. Reason: ${reason}`,client);
      return {fromCountry,toCountry,slots};
    });
    if(outcome.error)return res.status(outcome.status).json({error:outcome.error});
    res.json(outcome);
  }));

  app.patch('/api/admin/golden-100/:seatNo/reassign', adminGuard, wrap(async (req,res) => {
    const seatNo = Number(req.params.seatNo);
    const email = cleanText(req.body?.email,320).toLowerCase();
    const reason = cleanText(req.body?.reason,500);
    if (!Number.isInteger(seatNo) || seatNo < 1 || seatNo > 100) return bad(res,'Seat number is invalid');
    if (!email.includes('@')) return bad(res,'Enter the new holder account email');
    if (reason.length < 5) return bad(res,'Add a reassignment reason for the audit log');
    const outcome = await transaction(async client => {
      const seatResult = await client.query('SELECT * FROM golden_seats WHERE seat_no=$1 FOR UPDATE',[seatNo]);
      const seat = seatResult.rows[0];
      if (!seat) return {error:'Golden seat not found',status:404};
      const pendingCheckout=await client.query("SELECT 1 FROM golden_wallet_entries WHERE seat_no=$1 AND entry_type='spend' AND status='pending' LIMIT 1",[seatNo]);
      if(pendingCheckout.rows[0])return {error:'This seat has a checkout in progress. Finish or cancel it before reassignment.',status:409};
      const targetResult = await client.query("SELECT id,name,email,role,verified FROM users WHERE lower(email)=lower($1) FOR UPDATE",[email]);
      const target = targetResult.rows[0];
      if (!target || !['buyer','seller'].includes(target.role) || !target.verified) return {error:'A verified buyer or seller account with that email was not found',status:404};
      const existing = await client.query('SELECT seat_no FROM golden_seats WHERE current_user_id=$1',[target.id]);
      if (existing.rows[0] && Number(existing.rows[0].seat_no)!==seatNo) return {error:'That member already holds a Golden seat',status:409};
      const oldHolder = seat.current_user_id;
      if (oldHolder===target.id) return {error:'That member already holds this seat',status:409};
      const updated = await client.query(`UPDATE golden_seats SET current_user_id=$1,phone='',member_status='active',guardian_name='',guardian_contact='',
        photo_object_key=NULL,joined_at=now(),updated_at=now() WHERE seat_no=$2 RETURNING *`,[target.id,seatNo]);
      await log(req.user.email,`Reassigned Golden ${String(seatNo).padStart(3,'0')} from ${oldHolder||'unassigned'} to ${target.email}; prior unlocked balance retained. Reason: ${reason}`,client);
      await client.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)',[target.id,`Golden ${String(seatNo).padStart(3,'0')} was assigned to you. The seat wallet carries its prior unlocked balance.`]);
      return {seat:updated.rows[0],name:target.name,email:target.email};
    });
    if (outcome.error) return res.status(outcome.status).json({error:outcome.error});
    res.json({seat:{number:Number(outcome.seat.seat_no),label:`Golden ${String(seatNo).padStart(3,'0')}`,name:outcome.name,email:outcome.email,country:outcome.seat.country,market:outcome.seat.market}});
  }));
}
