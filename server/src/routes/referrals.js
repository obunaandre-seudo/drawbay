import { query } from '../lib.js';
import { wrap, need } from '../middleware.js';
import { REFERRAL_RATE } from '../referrals.js';

export default function referralRoutes(app) {
  app.get('/api/referrals',need('buyer','seller'),wrap(async(req,res)=>{
    const [invitees,totals,commissions,wallet]=await Promise.all([
      query('SELECT count(*)::int AS count FROM users WHERE referred_by_id=$1',[req.user.id]),
      query(`SELECT
        COALESCE(sum(amount) FILTER(WHERE entry_type='referral_5' AND status='available'),0) AS earned,
        COALESCE(sum(amount) FILTER(WHERE entry_type='referral_5' AND status='reversed'),0) AS reversed
        FROM (
          SELECT entry_type,amount,status FROM member_wallet_entries WHERE user_id=$1 AND currency='USD'
          UNION ALL SELECT e.entry_type,e.amount,e.status FROM golden_wallet_entries e JOIN golden_seats s ON s.seat_no=e.seat_no WHERE s.current_user_id=$1 AND e.currency='USD'
        ) wallet_entries`,[req.user.id]),
      query(`SELECT COALESCE(p.title,'Removed plan') AS project,c.amount,to_char(c.created_at,'YYYY-MM-DD') AS date,c.status FROM (
          SELECT order_id,amount,status,created_at FROM member_wallet_entries WHERE user_id=$1 AND entry_type='referral_5' AND currency='USD'
          UNION ALL SELECT e.order_id,e.amount,e.status,e.created_at FROM golden_wallet_entries e JOIN golden_seats s ON s.seat_no=e.seat_no WHERE s.current_user_id=$1 AND e.entry_type='referral_5' AND e.currency='USD'
        ) c LEFT JOIN orders o ON o.id=c.order_id LEFT JOIN projects p ON p.id=o.project_id ORDER BY c.created_at DESC LIMIT 100`,[req.user.id]),
      query(`SELECT
        (SELECT COALESCE(sum(amount) FILTER(WHERE status='available' AND entry_type IN ('referral_5','refund','adjustment')),0)
          - COALESCE(sum(amount) FILTER(WHERE status IN ('pending','available') AND entry_type='spend'),0) FROM member_wallet_entries WHERE user_id=$1 AND currency='USD') AS account_available,
        (SELECT COALESCE(sum(amount) FILTER(WHERE status='available' AND entry_type IN ('base','referral_5','golden_2_5','refund','adjustment')),0)
          - COALESCE(sum(amount) FILTER(WHERE status IN ('pending','available') AND entry_type='spend'),0)
          FROM golden_wallet_entries e JOIN golden_seats s ON s.seat_no=e.seat_no WHERE s.current_user_id=$1 AND e.currency='USD') AS golden_available`,[req.user.id])
    ]);
    res.set('Cache-Control','private, no-store');
    res.json({code:req.user.referral_code,rate:REFERRAL_RATE,invitedUsers:invitees.rows[0].count,
      earned:Number(totals.rows[0].earned),reversed:Number(totals.rows[0].reversed),walletBalanceUsd:Math.max(0,Number(wallet.rows[0].account_available||0))+Math.max(0,Number(wallet.rows[0].golden_available||0)),
      commissions:commissions.rows.map(row=>({...row,amount:Number(row.amount)}))});
  }));
}
