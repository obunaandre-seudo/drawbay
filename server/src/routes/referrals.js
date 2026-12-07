import { query } from '../lib.js';
import { wrap, need } from '../middleware.js';
import { REFERRAL_RATE } from '../referrals.js';

export default function referralRoutes(app) {
  app.get('/api/referrals', need('buyer', 'seller'), wrap(async (req, res) => {
    const [invitees, totals, commissions] = await Promise.all([
      query('SELECT count(*)::int AS count FROM users WHERE referred_by_id=$1', [req.user.id]),
      query("SELECT COALESCE(sum(amount) FILTER (WHERE status='earned'),0) AS earned, COALESCE(sum(amount) FILTER (WHERE status='reversed'),0) AS reversed FROM referral_commissions WHERE referrer_id=$1", [req.user.id]),
      query("SELECT COALESCE(p.title,'Removed plan') AS project, c.amount, to_char(c.created_at,'YYYY-MM-DD') AS date, c.status FROM referral_commissions c LEFT JOIN orders o ON o.id=c.order_id LEFT JOIN projects p ON p.id=o.project_id WHERE c.referrer_id=$1 ORDER BY c.created_at DESC LIMIT 100", [req.user.id])
    ]);
    res.json({
      code: req.user.referral_code,
      rate: REFERRAL_RATE,
      invitedUsers: invitees.rows[0].count,
      earned: Number(totals.rows[0].earned),
      reversed: Number(totals.rows[0].reversed),
      commissions: commissions.rows.map(row => ({ ...row, amount: Number(row.amount) }))
    });
  }));
}