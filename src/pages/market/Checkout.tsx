import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, money } from '../../ui';
import { getWallet, startCheckout, useDb } from '../../services/api';
import type { WalletSummary } from '../../services/api';

const usd=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}).format(value||0);

export function Checkout(){
  const db=useDb();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [wallet,setWallet]=useState<WalletSummary|null>(null);
  const [walletSpend,setWalletSpend]=useState('0');
  useEffect(()=>{
    if(db.session==='buyer')getWallet().then(setWallet).catch((reason:any)=>setError(reason.message||'Could not load your wallet balance.'));
  },[db.session]);
  const items=db.cart.flatMap(cartItem=>{
    const project=db.projects.find(item=>item.id===cartItem.id&&item.status==='published');
    return project?[{projectId:project.id,qty:cartItem.qty,project}]:[];
  });
  const total=items.reduce((sum,item)=>sum+item.project.price*item.qty,0);
  if(!items.length)return <main className="wrap"><Empty text="Your cart is empty." to="/marketplace" cta="Browse marketplace"/></main>;
  const fx=wallet?.ngnPerUsd||null;
  const maxWalletSpend=fx?Math.min(wallet?.availableUsd||0,Math.floor((total/fx)*100)/100):0;
  const spend=Number(walletSpend)||0;
  const checkout=async()=>{
    setBusy(true);setError('');
    try{await startCheckout(items.map(({projectId,qty})=>({projectId,qty})),spend);}
    catch(reason:any){setError(reason.message||'Checkout could not be started.');setBusy(false);}
  };
  return <main className="wrap narrow">
    <h1>Secure checkout</h1>
    <p>Review your architectural plans and choose any USD wallet credit to spend on this purchase.</p>
    <div className="card pad">{items.map(item=><div className="row between line" key={item.projectId}><span>{item.project.title} × {item.qty}</span><strong>{money(item.project.price*item.qty)}</strong></div>)}<h2>Total {money(total)}</h2></div>
    {db.session==='buyer'&&<section className="card pad" style={{marginTop:'1rem'}}>
      <h2>Spend wallet credit</h2>
      <p>Available balance: <strong>{usd(wallet?.availableUsd||0)}</strong>. Wallet credits can only be spent on designs and cannot be withdrawn.</p>
      {fx?<><label>USD wallet amount to use<input type="number" min="0" max={maxWalletSpend} step="0.01" value={walletSpend} onChange={event=>setWalletSpend(event.target.value)}/></label>
        <small>Conversion: NGN {fx.toLocaleString()} per USD. The rate is saved with this checkout.</small>
        {spend>0&&<p>Wallet discount: {money(spend*fx)}. Paystack balance: {money(Math.max(0,total-spend*fx))}.</p>}
      </>:<p role="status">Wallet checkout is waiting for an administrator to configure the NGN per USD rate.</p>}
    </section>}
    {!db.session&&<p className="note">Sign in or create a buyer account to continue. Your cart will be kept while you sign in.</p>}
    {error&&<p role="alert" className="err">{error}</p>}
    <div className="row"><button className="btn" onClick={checkout} disabled={busy||(db.session==='buyer'&&!fx)}>{busy?'Starting checkout…':db.session?'Continue to checkout':'Sign in to continue'}</button><Link to="/cart">Edit cart</Link></div>
    <small>Payments are verified by Paystack before designs or referral credits are released.</small>
  </main>;
}
export default Checkout;
