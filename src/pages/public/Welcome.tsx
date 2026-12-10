import { Link } from 'react-router-dom';
import { Img, Card } from '../../ui';
import { useDb } from '../../services/api';

const HERO = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=2000&q=85';

export function Welcome() {
  const db = useDb();
  const featured = db.projects.filter(project => project.status === 'published' && project.featured).slice(0, 3);

  return <main className="home-page">
    <section className="home-hero" aria-labelledby="home-title">
      <Img src={HERO} alt="Contemporary home nestled among mature trees" className="home-hero-image" />
      <div className="home-hero-shade" />
      <div className="home-hero-copy">
        <span className="home-kicker"><i /> Verified people. Plans you can build on.</span>
        <h1 id="home-title">The marketplace for <em>verified building plans and professionals.</em></h1>
        <p className="home-promise">Hire verified architects &amp; artisans in 3 clicks: <span className="home-step-flow"><strong>Search</strong><i aria-hidden="true">›</i><strong>Profile</strong><i aria-hidden="true">›</i><strong>Hire.</strong></span> Pay through DrawBay; we hold your payment.</p>
        <div className="home-actions">
          <Link className="home-button home-button-primary" to="/marketplace">Find a Professional <span aria-hidden="true">↗</span></Link>
          <Link className="home-button home-button-secondary" to="/seller/sign-up">Sell Your Plan <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="home-trust-strip" role="list" aria-label="DrawBay trust features">
          <div className="home-trust-item" role="listitem">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 1.5 3.1.5.5 3.1L20 11l-1.7 2.9-.5 3.1-3.1.5L12 19l-2.7-1.5-3.1-.5-.5-3.1L4 11l1.7-2.9.5-3.1 3.1-.5L12 3Z" /><path d="m9 11 2 2 4-4" /></svg>
            <strong>Verified Badge</strong>
          </div>
          <div className="home-trust-item" role="listitem">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.4-2.8 7.8-7 10-4.2-2.2-7-5.6-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></svg>
            <strong>Escrow Protected</strong>
          </div>
          <div className="home-trust-item" role="listitem">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12v8H4v-8M2 7h20v5H2zM12 7v13" /><path d="M12 7H7.5a2.5 2.5 0 1 1 2.4-3.2L12 7Zm0 0h4.5a2.5 2.5 0 1 0-2.4-3.2L12 7Z" /></svg>
            <strong>Refer &amp; Earn<sup>*</sup></strong>
          </div>
        </div>
      </div>
    </section>
    <section className="home-featured" aria-labelledby="home-featured-title">
      <div className="home-section-heading">
        <div>
          <div className="home-section-tag"><span>A CURATED LOOK</span></div>
          <h2 id="home-featured-title">Plans for what comes next.</h2>
        </div>
        <Link to="/marketplace" className="home-round-link" aria-label="Browse all building plans">↗</Link>
      </div>
      {featured.length
        ? <div className="home-featured-grid">{featured.map(project => <Card key={project.id} p={project} />)}</div>
        : <div className="home-empty"><span className="home-empty-mark" aria-hidden="true">✳</span><div><h3>Fresh plans are on the way.</h3><p>Explore the marketplace for building plans from independent studios.</p></div><Link to="/marketplace">Browse the marketplace <span aria-hidden="true">↗</span></Link></div>}
    </section>
  </main>;
}

export default Welcome;
