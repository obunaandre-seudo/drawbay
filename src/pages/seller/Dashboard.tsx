import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Empty, money } from '../../ui';
import * as api from '../../services/api';
import { pname, VerifiedCheckmark } from '../../components/common';

function Arrow(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>}

export default function SellerDashboard(){
  const db=api.useDb();
  const [earnings,setEarnings]=useState<any>(null);
  const [error,setError]=useState('');
  const sellerId=db.currentUser?.id;
  const sellerProfile=db.sellers.find(seller=>seller.id===sellerId);
  const applicationStatus=sellerProfile?.applicationStatus||'pending';
  const isApproved=applicationStatus==='approved';
  const mine=db.projects.filter(project=>project.sellerId===sellerId);
  const orders=db.orders.filter(order=>order.sellerId===sellerId);
  const paidOrders=orders.filter(order=>order.status==='paid');
  const grossFallback=paidOrders.reduce((total,order)=>total+order.amount,0);
  const netFallback=paidOrders.reduce((total,order)=>total+order.amount-(order.commission??order.amount*db.settings.commissionRate)-order.amount*db.settings.processingRate,0);
  const published=mine.filter(project=>project.status==='published');
  const inReview=mine.filter(project=>project.status==='in_review'||project.status==='payment_pending').length;
  const recentOrders=[...orders].sort((a,b)=>new Date(b.date).getTime()-new Date(a.date).getTime()).slice(0,5);
  const firstName=db.currentUser?.name?.trim().split(/\s+/)[0]||'there';

  useEffect(()=>{
    if(!isApproved||!sellerId){setEarnings(null);setError('');return}
    let active=true;
    setError('');
    api.getSellerEarnings().then(value=>{if(active)setEarnings(value)}).catch((reason:any)=>{if(active)setError(reason?.message||'Earnings could not be loaded.')});
    return ()=>{active=false};
  },[sellerId,orders.length,isApproved]);

  const week=Array.from({length:7},(_,index)=>{
    const date=new Date();
    date.setHours(0,0,0,0);
    date.setDate(date.getDate()-(6-index));
    const total=paidOrders.filter(order=>new Date(order.date).toDateString()===date.toDateString()).reduce((sum,order)=>sum+order.amount,0);
    return {label:date.toLocaleDateString(undefined,{weekday:'short'}),total,date};
  });
  const maxDay=Math.max(1,...week.map(day=>day.total));
  const publishedPercent=mine.length?Math.round(published.length/mine.length*100):0;

  if(!isApproved){
    const rejected=applicationStatus==='rejected';
    return <section className="dashboard-panel seller-application-status" role="status">
      <span className="dashboard-eyebrow">APPLICATION STATUS</span>
      <h1>{rejected?'Your application needs attention':'Your application is under review'}</h1>
      <p>{rejected?'Your application was not approved. Contact our team for next steps.':'Our team is reviewing your professional application. Selling tools will be available after an administrator approves it.'}</p>
      <Link className="btn ghost" to="/contact">Contact Guaranteed Impressions</Link>
    </section>;
  }

  return <div className="dashboard-overview seller-overview">
    <section className="dashboard-welcome seller-welcome">
      <div className="dashboard-welcome-copy"><span className="dashboard-eyebrow"><i/> YOUR STUDIO, AT A GLANCE</span><h1>Welcome back, {firstName}{isApproved&&<VerifiedCheckmark/>}.</h1><p>See what is selling, keep your project library in shape, and share your next great idea with the marketplace.</p><div className="dashboard-hero-actions"><Link className="dashboard-hero-button" to="/seller/projects/new">Upload a project <Arrow/></Link><Link className="dashboard-hero-secondary" to="/seller/projects">Manage projects</Link></div></div>
      <div className="seller-welcome-art" aria-hidden="true"><span className="seller-art-kicker">STUDIO NOTES&nbsp; / &nbsp;01</span><div className="seller-plan-sheet"><i/><i/><i/><b/><span>PLAN<br/>YOUR NEXT</span></div><b className="seller-art-caption">GOOD WORK<br/>FINDS ITS PEOPLE.</b></div>
      <div className="dashboard-hero-foot"><span>{published.length} LIVE {published.length===1?'PROJECT':'PROJECTS'}</span><i/><span>{orders.length} TOTAL {orders.length===1?'ORDER':'ORDERS'}</span><i/><span>PAYSTACK CHECKOUT</span></div>
    </section>

    {error&&<p className="dashboard-inline-error" role="status">Live earnings are temporarily unavailable. Figures below use your visible order history.</p>}
    <div className="dashboard-metrics seller-metrics">
      <article className="dashboard-metric metric-violet"><span className="dashboard-metric-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M17 6.5c0-1.4-1.9-2.5-4.5-2.5S8 5.1 8 6.5 9.9 9 12.5 9s4.5 1.1 4.5 2.5-1.9 2.5-4.5 2.5S8 12.9 8 11.5"/></svg></span><small>Net earnings</small><strong className="dashboard-money">{money(earnings?.net??netFallback)}</strong><span className="dashboard-metric-note">After marketplace fees</span><Link to="/seller/earnings" aria-label="View earnings"><Arrow/></Link></article>
      <article className="dashboard-metric metric-mint"><span className="dashboard-metric-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5m0 14h17M7 15l4-4 3 2 6-7"/></svg></span><small>Gross sales</small><strong className="dashboard-money">{money(earnings?.gross??grossFallback)}</strong><span className="dashboard-metric-note">{paidOrders.length} completed sales</span><Link to="/seller/sales" aria-label="View sales"><Arrow/></Link></article>
      <article className="dashboard-metric metric-peach"><span className="dashboard-metric-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v15H4zM8 9h8M8 13h8M8 17h5"/></svg></span><small>Published projects</small><strong>{published.length}</strong><span className="dashboard-metric-note">{mine.length} in your library</span><Link to="/seller/projects" aria-label="Manage projects"><Arrow/></Link></article>
      <article className="dashboard-metric metric-blue"><span className="dashboard-metric-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18m7-14H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H5"/></svg></span><small>Payouts in progress</small><strong className="dashboard-money">{money(earnings?.pendingPayouts??0)}</strong><span className="dashboard-metric-note">Payout status and history</span><Link to="/seller/payouts" aria-label="View payouts"><Arrow/></Link></article>
    </div>

    <div className="dashboard-content-grid seller-content-grid">
      <section className="dashboard-panel seller-chart-panel"><header className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">A CLEAR VIEW OF YOUR MOMENTUM</span><h2>Sales this week</h2></div><Link to="/seller/analytics">Open analytics <Arrow/></Link></header>
        <div className="seller-chart-summary"><strong>{money(week.reduce((total,day)=>total+day.total,0))}</strong><span>Paid sales in the last 7 days</span><span className="seller-chart-period">LAST 7 DAYS</span></div>
        <div className="seller-sales-chart" role="img" aria-label={`Seven day paid sales chart. Total ${money(week.reduce((total,day)=>total+day.total,0))}`}>
          {week.map((day,index)=><div className="seller-chart-day" key={day.label+index}><div className="seller-chart-track"><span style={{height:`${Math.max(7,day.total/maxDay*100)}%`}} title={`${day.label}: ${money(day.total)}`}/></div><small>{day.label}</small></div>)}
        </div>
        <div className="seller-chart-foot"><span><i/> Paid orders</span><span>Sales are grouped by payment date</span></div>
      </section>

      <aside className="dashboard-panel seller-progress-panel"><header className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">YOUR COLLECTION</span><h2>Publishing progress</h2></div><span className="seller-progress-ring" style={{'--progress':`${publishedPercent}%`} as React.CSSProperties}><b>{publishedPercent}%</b></span></header>
        <p>{mine.length?`${published.length} of ${mine.length} projects are live in the marketplace.`:'Your studio portfolio starts with one good project.'}</p>
        <div className="seller-progress-track"><span style={{width:`${publishedPercent}%`}}/></div>
        <div className="seller-progress-stats"><span><i className="progress-dot live"/> Published <b>{published.length}</b></span><span><i className="progress-dot review"/> In review <b>{inReview}</b></span></div>
        <Link className="seller-progress-action" to={mine.length?'/seller/projects':'/seller/projects/new'}>{mine.length?'Open your project library':'Add your first project'} <Arrow/></Link>
      </aside>
    </div>

    <div className="dashboard-content-grid seller-lower-grid">
      <section className="dashboard-panel seller-recent-panel"><header className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">LATEST ACTIVITY</span><h2>Recent orders</h2></div><Link to="/seller/orders">All orders <Arrow/></Link></header>
        {recentOrders.length?<div className="seller-order-list">{recentOrders.map(order=><Link className="seller-order-row" to="/seller/orders" key={order.id}><span className="seller-order-mark">GI</span><span className="seller-order-info"><strong>{pname(db,order.projectId)}</strong><small>Order {order.id} <i/> {order.date}</small></span><strong className="seller-order-amount">{money(order.amount)}</strong><Badge s={order.status}/><Arrow/></Link>)}</div>:<Empty text="When a buyer purchases one of your plans, the order will appear here." to="/seller/projects/new" cta="Upload a project"/>}
      </section>
      <aside className="seller-next-panel"><span className="dashboard-eyebrow">MAKE YOUR NEXT MOVE</span><h2>Build your<br/><em>body of work.</em></h2><p>Add a polished plan to your studio and let new buyers discover what you do best.</p><Link to="/seller/projects/new">Share a new project <Arrow/></Link><span className="seller-next-mark" aria-hidden="true">GI</span></aside>
    </div>
  </div>;
}
