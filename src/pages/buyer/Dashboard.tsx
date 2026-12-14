import { Link } from 'react-router-dom';
import { Badge, Card, Empty, money } from '../../ui';
import { useDb } from '../../services/api';
import { pname } from '../../components/common';

function Arrow(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>}
function DashboardIcon({name}:{name:string}){
  const shapes:Record<string,string>={bag:'M5 8h14l1 13H4L5 8Zm4 1V6a3 3 0 0 1 6 0v3',heart:'M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z',download:'M12 3v12m-5-5 5 5 5-5M4 20h16',cart:'M3 4h2l2 12h11l2-9H6M9 21h.01M17 21h.01'};
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={shapes[name]}/></svg>
}

export default function BuyerDashboard(){
  const db=useDb();
  const buyerId=db.currentUser?.id;
  const purchases=db.orders.filter(order=>order.buyerId===buyerId);
  const paid=purchases.filter(order=>order.status==='paid');
  const recent=[...purchases].sort((a,b)=>new Date(b.date).getTime()-new Date(a.date).getTime()).slice(0,4);
  const saved=db.projects.filter(project=>db.wishlist.includes(project.id)&&project.status==='published').slice(0,2);
  const firstName=db.currentUser?.name?.trim().split(/\s+/)[0]||'there';
  const cartCount=db.cart.reduce((total,item)=>total+item.qty,0);
  const paidTotal=paid.reduce((total,order)=>total+order.amount,0);

  return <div className="dashboard-overview buyer-overview">
    <section className="dashboard-welcome buyer-welcome">
      <div className="dashboard-welcome-copy"><span className="dashboard-eyebrow"><i/> YOUR PROJECT STARTS HERE</span><h1>Welcome back, {firstName}.</h1><p>Pick up where you left off. Find a plan that fits your vision and keep everything you love close at hand.</p><Link className="dashboard-hero-button" to="/marketplace">Explore building plans <Arrow/></Link></div>
      <div className="dashboard-welcome-art" aria-hidden="true"><span className="buyer-art-index">01 <i> / 03</i></span><div className="buyer-art-house"><span/><span/><span/><i/></div><b>MAKE SPACE<br/>FOR WHAT'S NEXT</b></div>
      <div className="dashboard-hero-foot"><span>VERIFIED PROFESSIONALS</span><i/><span>SECURE PAYSTACK CHECKOUT</span><i/><span>DOWNLOAD WHEN READY</span></div>
    </section>

    <div className="dashboard-metrics">
      <article className="dashboard-metric metric-violet"><span className="dashboard-metric-icon"><DashboardIcon name="bag"/></span><small>Purchases</small><strong>{purchases.length}</strong><span className="dashboard-metric-note">{paid.length} ready to download</span><Link to="/buyer/purchases" aria-label="View purchases"><Arrow/></Link></article>
      <article className="dashboard-metric metric-mint"><span className="dashboard-metric-icon"><DashboardIcon name="heart"/></span><small>Saved plans</small><strong>{db.wishlist.length}</strong><span className="dashboard-metric-note">Ideas worth keeping</span><Link to="/wishlist" aria-label="View saved plans"><Arrow/></Link></article>
      <article className="dashboard-metric metric-peach"><span className="dashboard-metric-icon"><DashboardIcon name="cart"/></span><small>In your bag</small><strong>{cartCount}</strong><span className="dashboard-metric-note">Plans ready for checkout</span><Link to="/cart" aria-label="View shopping bag"><Arrow/></Link></article>
      <article className="dashboard-metric metric-blue"><span className="dashboard-metric-icon"><DashboardIcon name="download"/></span><small>Total invested</small><strong className="dashboard-money">{money(paidTotal)}</strong><span className="dashboard-metric-note">Across verified purchases</span><Link to="/buyer/downloads" aria-label="View downloads"><Arrow/></Link></article>
    </div>

    <div className="dashboard-content-grid buyer-content-grid">
      <section className="dashboard-panel buyer-orders-panel">
        <header className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">YOUR ACTIVITY</span><h2>Recent purchases</h2></div><Link to="/buyer/purchases">All purchases <Arrow/></Link></header>
        {recent.length?<div className="buyer-order-list">{recent.map(order=>{
          const project=db.projects.find(item=>item.id===order.projectId);
          return <Link className="buyer-order-row" to={`/buyer/purchases/${order.id}`} key={order.id}>
            <span className="buyer-order-thumb">{project?.img?<img src={project.img} alt="" loading="lazy"/>:<span aria-hidden="true">GI</span>}</span>
            <span className="buyer-order-info"><strong>{pname(db,order.projectId)}</strong><small>Order {order.id} <i/> {order.date}</small></span>
            <span className="buyer-order-total"><strong>{money(order.amount)}</strong><Badge s={order.status}/></span><Arrow/>
          </Link>
        })}</div>:<Empty text="Your purchases will appear here when you find a plan you love." to="/marketplace" cta="Explore the marketplace"/>}
        <div className="buyer-payment-note"><span className="payment-shield" aria-hidden="true">✓</span><span><strong>Checkout with confidence</strong><small>Payments are processed securely by Paystack. Your purchased files unlock after payment is verified.</small></span><span className="paystack-wordmark">Paystack</span></div>
      </section>

      <aside className="dashboard-panel buyer-shortcuts-panel"><header className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">QUICK LINKS</span><h2>Keep moving</h2></div><span className="buyer-shortcut-spark" aria-hidden="true">✳</span></header>
        <Link className="buyer-shortcut" to="/marketplace"><span className="shortcut-index">01</span><span><strong>Browse the collection</strong><small>Discover plans for your next build</small></span><Arrow/></Link>
        <Link className="buyer-shortcut" to="/buyer/downloads"><span className="shortcut-index">02</span><span><strong>Your project files</strong><small>Get links to your purchased plans</small></span><Arrow/></Link>
        <Link className="buyer-shortcut" to="/buyer/referrals"><span className="shortcut-index">03</span><span><strong>Refer &amp; earn</strong><small>Share Guaranteed Impressions with your network</small></span><Arrow/></Link>
        <div className="buyer-shortcut-footer"><span>BUILT FOR YOUR NEXT CHAPTER</span><i>GI</i></div>
      </aside>
    </div>

    <section className="dashboard-saved-section"><header className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">A GOOD IDEA IS WORTH SAVING</span><h2>Your shortlist</h2></div><Link to="/wishlist">Open wishlist <Arrow/></Link></header>
      {saved.length?<div className="dashboard-saved-grid">{saved.map(project=><Card key={project.id} p={project}/>)}</div>:<div className="dashboard-saved-empty"><span className="saved-empty-mark"><DashboardIcon name="heart"/></span><div><strong>Your next favorite plan is out there.</strong><p>Save plans while you browse and they will be waiting here when you return.</p></div><Link className="btn ghost" to="/marketplace">Find inspiration</Link></div>}
    </section>
  </div>;
}
