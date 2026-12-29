import { useEffect, useState } from 'react';
import { Field, Skeleton, Table, toast } from '../../ui';
import * as api from '../../services/api';
import type { ReferralSummary } from '../../services/api';
import { Stat } from '../../components/common';

const formatAmount = (value:number) => new Intl.NumberFormat('en-US', { style:'currency', currency:'USD', minimumFractionDigits:2, maximumFractionDigits:2 }).format(value || 0);

export default function Referrals() {
  const [summary, setSummary] = useState<ReferralSummary | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api.getReferrals().then(setSummary).catch((reason:any) => setError(reason.message || 'Could not load referral rewards.')); }, []);

  const copy = async (value:string, message:string) => {
    try { await navigator.clipboard.writeText(value); toast(message); }
    catch { setError('Clipboard access is unavailable. Select and copy the referral link manually.'); }
  };

  if (error && !summary) return <div><h1>Referrals</h1><p className="err" role="alert">{error}</p></div>;
  if (!summary) return <div><h1>Referrals</h1><Skeleton/></div>;

  const inviteLink = (role:'buyer'|'seller') => `${window.location.origin}/${role}/sign-up?ref=${encodeURIComponent(summary.code)}`;
  const rows = summary.commissions.map(item => ({ ...item, amount:formatAmount(item.amount), result:item.status==='earned'?'Earned':'Reversed' }));
  return <div>
    <h1>Referral rewards</h1>
    <p>Share your code. When someone you refer buys a plan and their payment is confirmed, you earn 5% of that plan’s USD value. Credits are added after verified Paystack payment, can only be spent on designs, and cannot be withdrawn. A processed refund reverses the reward.</p>
    {error&&<p className="err" role="alert">{error}</p>}
    <section className="narrow" aria-label="Your referral code">
      <Field label="Your referral code" value={summary.code} readOnly/>
      <div className="row">
        <button className="btn ghost" type="button" onClick={()=>void copy(summary.code,'Referral code copied')}>Copy code</button>
        <button className="btn" type="button" onClick={()=>void copy(inviteLink('buyer'),'Buyer signup link copied')}>Copy buyer invite link</button>
        <button className="btn ghost" type="button" onClick={()=>void copy(inviteLink('seller'),'Seller signup link copied')}>Copy seller invite link</button>
      </div>
    </section>
    <div className="stats">
      <Stat l="People referred" v={summary.invitedUsers}/>
      <Stat l="Earned rewards" v={formatAmount(summary.earned)}/>
      <Stat l="Reversed rewards" v={formatAmount(summary.reversed)}/>
      <Stat l="Available to spend" v={formatAmount(summary.walletBalanceUsd)}/>
    </div>
    <h2>Reward history</h2>
    <p>Reward history is shown in USD.</p>
    <Table rows={rows} cols={[
      ['project','Plan'],['date','Date'],['amount','Reward'],['result','Status']
    ]}/>
  </div>;
}
