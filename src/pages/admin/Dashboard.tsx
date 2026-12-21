import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Table, money } from '../../ui';
import * as api from '../../services/api';
import type { AdminDashboardStats } from '../../services/api';
import { pname } from '../../components/common';

export default function AdminDashboard(){
  const db=api.useDb();const [stats,setStats]=useState<AdminDashboardStats|null>(null);const [error,setError]=useState('');
  const loadStats=()=>{setError('');api.getAdminDashboardStats().then(setStats).catch((e:any)=>setError(e.message));};
  useEffect(loadStats,[db.orders.length,db.projects.length,db.buyers.length,db.sellers.length]);
  const orders=db.orders.map(o=>({...o,project:pname(db,o.projectId)}));
  const recentMonths=Array.from({length:6},(_,index)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-(5-index));const key=d.toISOString().slice(0,7);return {label:d.toLocaleDateString(undefined,{month:'short'}),value:orders.filter(o=>o.status==='paid'&&o.date?.startsWith(key)).reduce((sum,o)=>sum+o.amount,0)}});
  const max=Math.max(1,...recentMonths.map(x=>x.value));
  const statRows:Array<[string,string|number]>=stats?[
    ['Users',stats.users],['Buyers',stats.buyers],['Sellers',stats.sellers],
    ['Pending seller applications',stats.pendingSellerApplications],['Published projects',stats.published],
    ['Awaiting review',stats.pending],['Sales',money(stats.sales)],['Listing fees',money(stats.uploadRevenue)],
    ['Commission',money(stats.commissions)],['Payouts in progress',money(stats.pendingPayouts)]
  ]:[];
  const fallbackStats:Array<[string,string|number,string]> = [
    ['Users',stats?.users ?? db.buyers.length+db.sellers.length,'users'],
    ['Buyers',stats?.buyers ?? db.buyers.length,'buyers'],
    ['Sellers',stats?.sellers ?? db.sellers.length,'sellers'],
    ['Published listings',stats?.published ?? db.projects.filter(p=>p.status==='published').length,'projects'],
    ['Awaiting review',stats?.pending ?? db.projects.filter(p=>p.status==='in_review').length,'review'],
    ['Pending applications',stats?.pendingSellerApplications ?? 0,'applications']
  ];
  return <div className="admin-dashboard">
    <header className="admin-dashboard-heading">
      <div><span className="admin-dashboard-kicker">PLATFORM OVERVIEW</span><h1>Admin dashboard</h1><p>Monitor marketplace activity and keep the platform moving.</p></div>
      <button className="admin-refresh" type="button" onClick={loadStats}>Refresh data</button>
    </header>
    {error&&<div className="admin-data-error" role="alert"><div><strong>Live data is temporarily unavailable</strong><span>{error}</span></div><button type="button" onClick={loadStats}>Try again</button></div>}
    {stats || !error ? <div className="admin-kpi-grid">{fallbackStats.map(([label,value,kind])=>
      <article className={`admin-kpi admin-kpi-${kind}`} key={label}><span className="admin-kpi-icon" aria-hidden="true">{kind==='sales'?'₦':'•'}</span><small>{label}</small><strong>{value}</strong><span className="admin-kpi-trend">Live platform metric</span></article>
    )}</div>:<div className="admin-kpi-grid">{fallbackStats.map(([label])=><div className="admin-kpi-skeleton" key={label}/>)}</div>}
    {stats&&<div className="admin-finance-grid">
      <article><small>Verified sales</small><strong>{money(stats.sales)}</strong><span>Paid orders</span></article>
      <article><small>Listing revenue</small><strong>{money(stats.uploadRevenue)}</strong><span>Upload fees</span></article>
      <article><small>Commission</small><strong>{money(stats.commissions)}</strong><span>Marketplace earnings</span></article>
      <article><small>Payouts in progress</small><strong>{money(stats.pendingPayouts)}</strong><span>Awaiting completion</span></article>
    </div>}
    <div className="admin-analytics-grid">
      <section className="admin-chart-card"><div className="admin-card-heading"><div><span>SALES PERFORMANCE</span><h2>Last six months</h2></div><strong>{money(recentMonths.reduce((sum,item)=>sum+item.value,0))}</strong></div>
        <svg viewBox="0 0 420 150" className="chart" role="img" aria-label="Verified paid sales over the last six months">{recentMonths.map((item,i)=><g key={item.label}><rect className="admin-chart-bar" x={25+i*65} y={120-(item.value/max)*95} width="38" height={(item.value/max)*95} rx="6"/><text x={23+i*65} y="140" fontSize="10">{item.label}</text></g>)}</svg>
      </section>
      <section className="admin-actions-card"><span>QUICK ACTIONS</span><h2>Review workspace</h2><Link to="/admin/reviews">Review listings <b>{stats?.pending ?? 0}</b></Link><Link to="/admin/sellers">Seller applications <b>{stats?.pendingSellerApplications ?? 0}</b></Link><Link to="/admin/orders">All orders <b>{db.orders.length}</b></Link><Link to="/admin/payouts">Payout queue <b>{stats?.pendingPayouts?1:0}</b></Link></section>
    </div>
    <section className="admin-recent-card"><div className="admin-card-heading"><div><span>RECENT ACTIVITY</span><h2>Latest orders</h2></div><Link to="/admin/orders">View all</Link></div>
      <Table search={false} size={6} rows={orders} cols={[
        ['id','Order',r=><Link to={`/admin/orders/${r.id}`}>{r.id}</Link>],['project','Project'],['date','Date'],['amount','Amount',r=>money(r.amount)],['status','Status',r=><Badge s={r.status}/>]
      ]}/>
    </section>
  </div>;
}
