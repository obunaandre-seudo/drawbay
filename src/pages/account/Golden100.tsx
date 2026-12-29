import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import * as api from '../../services/api';
import type { GoldenMemberSummary } from '../../services/api';

const COUNTRIES = [['Nigeria',25],['Ghana',10],['Kenya',10],['South Africa',8],['USA',10],['UK',7],['Canada',5],['India',8],['Philippines',5],['Cameroon',4],['Uganda',3],['Brazil',5]] as const;
const money = (amount:number,currency:'USD'|'NGN') => new Intl.NumberFormat(currency==='USD'?'en-US':'en-NG',{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(amount||0);
const date = (value:string|null|undefined) => value ? new Date(value).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}) : '—';
const label = (type:string) => type==='base'?'Base wallet value':type==='referral_5'?'5% referral earnings':type==='golden_2_5'?'2.5% Golden auto-unlocked':type==='spend'?'Design purchase':type==='refund'?'Wallet refund':'Wallet entry';
const FIRST_RUN_COUNTRY_TO_GOLDEN:Record<string,string>={NG:'Nigeria',GH:'Ghana',KE:'Kenya',ZA:'South Africa',US:'USA',GB:'UK',CA:'Canada',IN:'India',PH:'Philippines',CM:'Cameroon',UG:'Uganda',BR:'Brazil'};
function savedGoldenLocation(){
  try{const saved=JSON.parse(localStorage.getItem('gi:country-region')||'null');return {country:FIRST_RUN_COUNTRY_TO_GOLDEN[String(saved?.country||'').toUpperCase()]||'',market:String(saved?.region||'').trim()};}
  catch{return {country:'',market:''};}
}

export default function Golden100(){
  const db=api.useDb();
  const location=useLocation();
  const [summary,setSummary]=useState<GoldenMemberSummary|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [photoBusy,setPhotoBusy]=useState(false);
  const [autoClaiming,setAutoClaiming]=useState(false);
  const [autoAttempted,setAutoAttempted]=useState(false);
  const [copied,setCopied]=useState(false);
  const [form,setForm]=useState(()=>({...savedGoldenLocation(),phone:'',status:'active' as 'young'|'learning'|'active',guardianName:'',guardianContact:''}));
  const load=()=>{setError('');api.getGoldenMember().then(setSummary).catch((e:any)=>setError(e.message||'Golden 100 is unavailable right now.'));};
  useEffect(load,[db.currentUser?.id]);
  useEffect(()=>{
    if(!summary||summary.seat||autoAttempted||!db.currentUser?.id)return;
    const saved=savedGoldenLocation();
    if(!saved.country||saved.market.length<2)return;
    setAutoAttempted(true);setAutoClaiming(true);
    api.claimGoldenSeat({country:saved.country,market:saved.market,phone:'',status:'active',guardianName:'',guardianContact:''})
      .then(()=>api.getGoldenMember()).then(setSummary)
      .catch((e:any)=>setError(e.message||'Could not assign the Golden seat for your saved country.'))
      .finally(()=>setAutoClaiming(false));
  },[summary,autoAttempted,db.currentUser?.id]);
  const totals=useMemo(()=>{
    const result={usd5:0,usd25:0,pendingUsd:0};
    for(const item of summary?.totals||[]){
      if(item.status==='pending'&&item.type!=='spend')result.pendingUsd+=item.amount;
      if(item.status==='available'&&item.type==='referral_5')result.usd5+=item.amount;
      if(item.status==='available'&&item.type==='golden_2_5')result.usd25+=item.amount;
    }
    return result;
  },[summary]);
  const submit=async(event:React.FormEvent)=>{
    event.preventDefault();setBusy(true);setError('');
    try{await api.claimGoldenSeat(form);load();}
    catch(e:any){setError(e.message||'Could not claim a Golden seat.');}
    finally{setBusy(false);}
  };
  const copy=async()=>{
    if(!summary?.seat)return;
    try{await navigator.clipboard.writeText(summary.seat.referralCode);setCopied(true);window.setTimeout(()=>setCopied(false),1800);}
    catch{setError('Clipboard access is unavailable. Select and copy your referral code.');}
  };
  const changePhoto=async(event:React.ChangeEvent<HTMLInputElement>)=>{
    const file=event.currentTarget.files?.[0];
    if(!file)return;
    setPhotoBusy(true);setError('');
    try{await api.uploadGoldenPhoto(file);setSummary(await api.getGoldenMember());}
    catch(e:any){setError(e.message||'Could not update your member photo.');}
    finally{setPhotoBusy(false);event.currentTarget.value='';}
  };

  if(!summary&&!error)return <main className="golden-page"><p>Loading Harmony Dashboard…</p></main>;
  return <main className="golden-page">
    <header className="golden-heading"><div><span>HARMONY DASHBOARD</span><h1>Golden 100</h1><p>A private seat, wallet, and referral activity view for Golden 100 members.</p></div>{summary?.seat&&<div className="golden-seat-pill">{summary.seat.label}</div>}</header>
    {error&&<p className="golden-error" role="alert">{error}</p>}
    {(location.state as any)?.goldenSeat?.status==='assigned'&&<p className="golden-success" role="status">Your free {(location.state as any).goldenSeat.label} seat was assigned during signup. The $1,550 USD design wallet is ready.</p>}
    {(location.state as any)?.goldenSeat?.status==='full'&&<p className="golden-error" role="status">Your account was created, but the {(location.state as any).goldenSeat.country} allocation was full. You can check another available market below.</p>}
    {autoClaiming&&<p className="golden-success" role="status">Assigning a Golden seat from your saved country and adding the $1,550 USD design wallet…</p>}
    {!summary?.seat?<section className="golden-claim-card"><div className="golden-claim-intro"><span className="golden-kicker">FIRST COME, FIRST SERVED</span><h2>Claim one Golden seat</h2><p>Golden seats are free. Choose your country and market. Each verified account can hold one seat. Your $1,550 USD base wallet is created with your seat.</p><p>Country allocations are reserved across all 12 markets. A full country cannot accept another seat unless the Founder approves a market allocation change.</p></div>
      <p>Select the country where you will collect your Golden seat, then choose your local market.</p><form onSubmit={submit} className="golden-form">
        <label>Country<select value={form.country} onChange={e=>setForm({...form,country:e.target.value})}><option value="">Choose country</option>{COUNTRIES.map(([country,total])=><option key={country} value={country}>{country} · {total} seats</option>)}</select></label>
        <label>Country market, city, or region<input required minLength={2} maxLength={120} value={form.market} onChange={e=>setForm({...form,market:e.target.value})} placeholder="e.g. Lagos mainland"/></label>
        <label>Phone<input maxLength={40} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="Phone number"/></label>
        <label>Member status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value as typeof form.status})}><option value="active">Active</option><option value="learning">Learning</option><option value="young">Young</option></select></label>
        {form.status==='young'&&<><label>Guardian name<input required maxLength={120} value={form.guardianName} onChange={e=>setForm({...form,guardianName:e.target.value})}/></label><label>Guardian phone or email<input required maxLength={160} value={form.guardianContact} onChange={e=>setForm({...form,guardianContact:e.target.value})}/></label></>}
        <button className="btn" disabled={busy||autoClaiming||!form.country}>{autoClaiming?'Assigning…':busy?'Claiming…':'Claim Golden seat'}</button>
      </form>
    </section>:<>
      <section className="golden-profile-card">
        <div className="golden-avatar-wrap">{summary.seat.photoUrl?<img className="golden-member-photo" src={api.apiAsset('/golden/photo')} alt={`${summary.seat.name} profile`}/>:<div className="golden-member-avatar" aria-hidden="true">{summary.seat.name.trim().slice(0,1).toUpperCase()}</div>}<label className="golden-photo-upload">{photoBusy?'Saving…':'Change photo'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={changePhoto} disabled={photoBusy}/></label></div>
        <div className="golden-member-identity"><span>GOLDEN MEMBER</span><h2>{summary.seat.name}</h2><p>{summary.seat.country} · {summary.seat.market}</p><small>{summary.seat.email}{summary.seat.phone?` · ${summary.seat.phone}`:''}</small></div>
        <dl><div><dt>Seat number</dt><dd>{summary.seat.label}</dd></div><div><dt>Status</dt><dd className="golden-status">{summary.seat.status}</dd></div><div><dt>Date joined</dt><dd>{date(summary.seat.joinedAt)}</dd></div>{summary.seat.status==='young'&&<div><dt>Guardian</dt><dd>{summary.seat.guardianName} · {summary.seat.guardianContact}</dd></div>}</dl>
      </section>
      <section className="golden-referral-card"><div><span>YOUR REFERRAL CODE</span><strong>{summary.seat.referralCode}</strong><small>When escrow confirms a referred paid task, your 5% and Golden 2.5% are released together.</small></div><button className="btn" onClick={()=>void copy()}>{copied?'Copied':'Copy code'}</button></section>
      <section className="golden-wallet-grid" aria-label="Golden wallet">
        <article><span>Base wallet credit</span><strong>{money(summary.baseValue.amount,'USD')}</strong><small>Added immediately when your Golden seat is created</small></article>
        <article><span>5% referral earnings</span><strong>{money(totals.usd5,'USD')}</strong><small>USD wallet credit after verified payment</small></article>
        <article><span>2.5% Golden auto-unlocked</span><strong>{money(totals.usd25,'USD')}</strong><small>Released automatically with the 5%</small></article>
        <article><span>Total in escrow pending</span><strong>{money(totals.pendingUsd,'USD')}</strong><small>Rewards await verified Paystack payment</small></article>
        <article className="golden-wallet-available"><span>Available to spend on designs</span><strong>{money(summary.wallet.availableUsd,'USD')}</strong><small>USD credit is spend-only and cannot be withdrawn</small></article>
      </section>
      <section className="golden-section"><header><div><span>REFERRAL ACTIVITY</span><h2>Paid tasks through your code</h2></div></header>
        {summary.activities.length?<div className="golden-table-scroll"><table><thead><tr><th>Member</th><th>Task</th><th>Paid amount</th><th>5% USD</th><th>2.5% USD</th><th>Escrow</th></tr></thead><tbody>{summary.activities.map(item=><tr key={item.order_id}><td>{item.referred_member}</td><td>{item.task}</td><td>{money(item.task_amount,'NGN')}</td><td>{money(item.referral_5,'USD')}</td><td>{money(item.golden_2_5,'USD')}</td><td><span className={`golden-state ${item.escrow_status}`}>{item.escrow_status==='confirmed'?'Confirmed':'Pending'}</span></td></tr>)}</tbody></table></div>:<p className="golden-empty">Referral activity will appear here after a paid task uses your code.</p>}
      </section>
      <section className="golden-section"><header><div><span>WALLET HISTORY</span><h2>Wallet entries</h2></div></header>
        {summary.history.length?<div className="golden-table-scroll"><table><thead><tr><th>Date</th><th>Entry</th><th>Amount</th><th>Escrow confirmation</th></tr></thead><tbody>{summary.history.map(item=><tr key={item.id}><td>{date(item.created_at)}</td><td>{label(item.entry_type)}</td><td>{money(item.entry_type==='spend'?-item.amount:item.amount,item.currency)}</td><td>{item.status==='reversed'?'Reversed':item.status==='pending'?'Pending':item.unlocked_at?date(item.unlocked_at):'Available'}</td></tr>)}</tbody></table></div>:<p className="golden-empty">Your wallet history is empty.</p>}
      </section>
    </>}
  </main>;
}
