import { useEffect, useState } from 'react';
import * as api from '../../services/api';
import type { GoldenAdminSummary } from '../../services/api';

const usd=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(value||0);
const date=(value:string)=>new Date(value).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});

export default function AdminGolden100(){
  const db=api.useDb();
  const [data,setData]=useState<GoldenAdminSummary|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [form,setForm]=useState({seatNo:'',email:'',reason:''});
  const [allocationForm,setAllocationForm]=useState({fromCountry:'',toCountry:'',slots:'1',reason:''});
  const load=()=>{setError('');api.getGoldenAdminSummary().then(setData).catch((e:any)=>setError(e.message||'Could not load Golden 100 administration.'));};
  useEffect(load,[db.session]);
  const reassign=async(event:React.FormEvent)=>{
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{await api.reassignGoldenSeat(Number(form.seatNo),form.email,form.reason);setNotice(`Golden ${String(form.seatNo).padStart(3,'0')} reassigned. Its wallet balance was retained.`);setForm({seatNo:'',email:'',reason:''});load();}
    catch(e:any){setError(e.message||'Could not reassign this seat.');}
    finally{setBusy(false);}
  };
  const approveAllocation=async(event:React.FormEvent)=>{
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{await api.approveGoldenAllocation(allocationForm.fromCountry,allocationForm.toCountry,Number(allocationForm.slots),allocationForm.reason);setNotice(`Founder approval moved ${allocationForm.slots} seat(s) from ${allocationForm.fromCountry} to ${allocationForm.toCountry}.`);setAllocationForm({...allocationForm,reason:''});load();}
    catch(e:any){setError(e.message||'Could not change the country allocation.');}
    finally{setBusy(false);}
  };
  if(!data&&!error)return <main className="golden-page"><p>Loading Golden 100 administration…</p></main>;
  return <main className="golden-page golden-admin">
    <header className="golden-heading"><div><span>HARMONY ADMIN VIEW</span><h1>Golden 100</h1><p>Private market allocation, seat, wallet, and audit controls.</p></div><button className="btn ghost" onClick={load}>Refresh</button></header>
    {error&&<p className="golden-error" role="alert">{error}</p>}{notice&&<p className="golden-success" role="status">{notice}</p>}
    {data&&<>
      <section className="golden-admin-metrics">
        <article><span>Assigned Golden seats</span><strong>{data.filled} / {data.total}</strong><small>Counted from assigned seat records</small></article>
        <article><span>Registered member accounts</span><strong>{data.totalMemberAccounts}</strong><small>Buyer and seller accounts in the site</small></article>
        <article><span>Golden wallets created</span><strong>{data.totalWalletsCreated}</strong><small>Counted from base wallet ledger entries</small></article>
        <article><span>Base wallet credits issued</span><strong>{usd(data.walletValueIssuedUsd)}</strong><small>{usd(1550)} per created wallet</small></article>
        <article><span>Full 100 seat allocation value</span><strong>{usd(data.totalValueUsd)}</strong><small>100 seats × {usd(1550)} each</small></article>
        <article><span>Total 2.5% unlocked</span><strong>{usd(data.totalGolden2_5UnlockedUsd)}</strong><small>Automatically released after verified Paystack payment</small></article>
        <article><span>Total 5% paid</span><strong>{usd(data.totalReferral5PaidUsd)}</strong><small>USD referral credits across members</small></article>
        <article><span>Total in escrow pending</span><strong>{usd(data.escrowPendingUsd)}</strong><small>Referral credits awaiting payment confirmation</small></article>
      </section>
      <p>{data.ngnPerUsd?`Wallet conversion: NGN ${data.ngnPerUsd.toLocaleString()} per USD.`:'Wallet conversion is not configured. Set the NGN per USD rate in Admin Settings before checkout can complete.'}</p>
      <section className="golden-section"><header><div><span>MARKET SHARING</span><h2>Country allocation</h2><p>Assignments stop at each country's market cap.</p></div><strong>{data.filled} / 100 assigned</strong></header>
        <div className="golden-allocation-grid">{data.countries.map(item=><article key={item.country}><div><strong>{item.country}</strong><span>{item.filled} / {item.total}</span></div><progress max={item.total} value={item.filled} aria-label={`${item.country} ${item.filled} of ${item.total}`}/></article>)}</div>
        {data.canApproveAllocation&&<div className="golden-founder-approval"><h3>Founder allocation approval</h3><p>Move unfilled allocation from another country when a market is full. The total remains 100 seats, and this change is recorded in the audit log.</p>
          <form className="golden-form golden-allocation-form" onSubmit={approveAllocation}>
            <label>Move seats from<select required value={allocationForm.fromCountry} onChange={e=>setAllocationForm({...allocationForm,fromCountry:e.target.value})}><option value="">Choose available allocation</option>{data.countries.filter(item=>item.total>item.filled).map(item=><option key={item.country} value={item.country}>{item.country} · {item.total-item.filled} unfilled</option>)}</select></label>
            <label>Move seats to<select required value={allocationForm.toCountry} onChange={e=>setAllocationForm({...allocationForm,toCountry:e.target.value})}><option value="">Choose full country</option>{data.countries.filter(item=>item.filled===item.total).map(item=><option key={item.country} value={item.country}>{item.country} · full at {item.total}</option>)}</select></label>
            <label>Seats to move<input required type="number" min="1" max="100" step="1" value={allocationForm.slots} onChange={e=>setAllocationForm({...allocationForm,slots:e.target.value})}/></label>
            <label>Founder approval reason<textarea required minLength={5} maxLength={500} value={allocationForm.reason} onChange={e=>setAllocationForm({...allocationForm,reason:e.target.value})}/></label>
            <button className="btn" disabled={busy||!data.countries.some(item=>item.total>item.filled)||!data.countries.some(item=>item.filled===item.total)}>{busy?'Saving…':'Approve allocation change'}</button>
          </form>
        </div>}
      </section>
      <section className="golden-section"><header><div><span>SEAT ROSTER</span><h2>Assigned members</h2></div><span>Private to existing admin accounts</span></header>
        {data.seats.length?<div className="golden-table-scroll"><table><thead><tr><th>Seat</th><th>Member</th><th>Country / market</th><th>Status</th><th>Joined</th><th>5% USD</th><th>2.5% USD</th></tr></thead><tbody>{data.seats.map(seat=><tr key={seat.number}><td><strong>Golden {String(seat.number).padStart(3,'0')}</strong></td><td>{seat.name}<small className="golden-cell-sub">{seat.email}</small></td><td>{seat.country}<small className="golden-cell-sub">{seat.market}</small></td><td>{seat.member_status}</td><td>{date(seat.joined_at)}</td><td>{usd(seat.referral5)}</td><td>{usd(seat.golden2_5)}</td></tr>)}</tbody></table></div>:<p className="golden-empty">No seats have been claimed yet.</p>}
      </section>
      <section className="golden-reassign-card"><div><span>WALLET PRESERVING TRANSFER</span><h2>Reassign a Golden seat</h2><p>The seat ledger stays attached to the seat. The new member continues from its existing unlocked balance.</p></div>
        <form className="golden-form golden-reassign-form" onSubmit={reassign}>
          <label>Seat number<select required value={form.seatNo} onChange={e=>setForm({...form,seatNo:e.target.value})}><option value="">Choose seat</option>{data.seats.map(seat=><option key={seat.number} value={seat.number}>Golden {String(seat.number).padStart(3,'0')} · {seat.name}</option>)}</select></label>
          <label>New holder account email<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
          <label>Reason for reassignment<textarea required minLength={5} maxLength={500} value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})}/></label>
          <button className="btn" disabled={busy}>{busy?'Reassigning…':'Reassign seat'}</button>
        </form>
      </section>
    </>}
  </main>;
}
