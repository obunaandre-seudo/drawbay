import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Img, Card, slug } from '../../ui';
import { useDb } from '../../services/api';
import AccountGuide from '../../components/AccountGuide';

const HERO = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=2200&q=90';
const CLOSING_IMAGE = 'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=2200&q=85';
const BUILDING_STORIES = [
  {
    number: '01',
    label: 'EXPLORE THE COLLECTION',
    image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
    alt: 'Modern home framed by a landscaped garden'
  },
  {
    number: '02',
    label: 'FIND YOUR STARTING POINT',
    image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85',
    alt: 'Thoughtfully designed contemporary interior'
  },
  {
    number: '03',
    label: 'DESIGNED FOR WHAT’S NEXT',
    image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85',
    alt: 'Warm, open living space with natural materials'
  }
];

const STEPS = [
  ['01', 'Search', 'Explore building plans and find a professional who fits your project.'],
  ['02', 'View profiles', 'See each professional’s work, experience, and verification badge.'],
  ['03', 'Hire with confidence', 'Connect directly and take the next step on your build.']
];

const FALLBACK_CATEGORIES = ['Homes', 'Cabins', 'Extensions'];
const MARQUEE_ITEMS = ['VERIFIED ARCHITECTS & ARTISANS', 'BUILDING PLANS THAT INSPIRE', 'PAY SECURELY THROUGH PAYSTACK', 'YOUR NEXT SPACE STARTS HERE'];

export function Welcome() {
  const db = useDb();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const featured = db.projects.filter(project => project.status === 'published' && project.featured).slice(0, 3);
  const availableCategories = (db.categories.length ? db.categories : FALLBACK_CATEGORIES).slice(0, BUILDING_STORIES.length);
  const referralPath = db.session === 'seller' ? '/seller/referrals' : '/buyer/referrals';
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/marketplace');
  };

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-home-reveal]'));
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      sections.forEach(section => section.classList.add('home-reveal-visible'));
      return;
    }

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('home-reveal-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });

    sections.forEach(section => {
      section.classList.add('home-reveal-pending');
      observer.observe(section);
    });

    return () => observer.disconnect();
  }, []);

  return <main className="home-page">
    <section className="home-hero" aria-labelledby="home-title">
      <Img src={HERO} alt="Contemporary home nestled among mature trees" className="home-hero-image" />
      <div className="home-hero-shade" />
      <div className="home-hero-copy">
        <span className="home-kicker"><i /> Verified people. Plans you can build on.</span>
        <h1 id="home-title">Hire Verified <em>Architects &amp; Artisans</em></h1>
        <p className="home-promise">Verified Building Plans and Professionals. Pay Through Us, We Hold It.</p>
        <div className="home-actions">
          <Link className="home-button home-button-primary" to="/professionals">Find a Professional <span aria-hidden="true">↗</span></Link>
          <Link className="home-button home-button-secondary" to="/seller/sign-up">Sell Your Plan <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="home-trust-strip" role="list" aria-label="Guaranteed Impressions trust features">
          <Link className="home-trust-item" to="/professionals" role="listitem" aria-label="Find verified building professionals">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 1.5 3.1.5.5 3.1L20 11l-1.7 2.9-.5 3.1-3.1.5L12 19l-2.7-1.5-3.1-.5-.5-3.1L4 11l1.7-2.9.5-3.1 3.1-.5L12 3Z" /><path d="m9 11 2 2 4-4" /></svg>
            <strong>Verified Badge</strong>
          </Link>
          <Link className="home-trust-item" to="/faq" role="listitem" aria-label="Read about Guaranteed Impressions payment protection">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.4-2.8 7.8-7 10-4.2-2.2-7-5.6-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></svg>
            <strong>Escrow Protected</strong>
          </Link>
          <Link className="home-trust-item" to={referralPath} role="listitem" aria-label="Open referral rewards">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12v8H4v-8M2 7h20v5H2zM12 7v13" /><path d="M12 7H7.5a2.5 2.5 0 1 1 2.4-3.2L12 7Zm0 0h4.5a2.5 2.5 0 1 0-2.4-3.2L12 7Z" /></svg>
            <strong>Refer &amp; Earn 2%</strong>
          </Link>
        </div>
      </div>
      <a className="home-scroll-cue" href="#home-stories" aria-label="Scroll to discover building inspiration"><span />Discover what’s possible</a>
      <span className="home-hero-caption" aria-hidden="true">A better place begins with a plan</span>
    </section>

    <div className="home-marquee" aria-label="Verified architects, building plans, and secure Paystack checkout">
      <div className="home-marquee-track" aria-hidden="true">{[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, index) => <span key={`${item}-${index}`}>{item}<i>✳</i></span>)}</div>
    </div>

    <section className="home-stories" id="home-stories" aria-labelledby="home-stories-title">
      <div className="home-stories-heading" data-home-reveal>
        <span className="home-section-tag">GOOD SPACES START SOMEWHERE</span>
        <div>
          <h2 id="home-stories-title">Find the shape of <em>what’s next.</em></h2>
          <p>Explore building plans and the people who can help bring your ideas to life.</p>
        </div>
      </div>
      <form className="home-gallery-search" role="search" onSubmit={submitSearch} data-home-reveal>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
        <input aria-label="Search building plans" placeholder="Search plans, styles, or spaces" value={search} onChange={event => setSearch(event.target.value)} />
        <button type="submit">Explore plans <span aria-hidden="true">↗</span></button>
      </form>
      <div className={`home-building-gallery home-building-gallery-${availableCategories.length}`}>
        {BUILDING_STORIES.slice(0, availableCategories.length).map((story, index) => <Link
          className={`home-building-card home-building-card-${index + 1}`}
          to={`/categories/${slug(availableCategories[index])}`}
          key={story.number}
          data-home-reveal
          style={{ transitionDelay: `${index * 90}ms` }}
        >
          <Img src={story.image} alt={story.alt} className="home-building-image" />
          <span className="home-building-shade" />
          <span className="home-building-number">{story.number}</span>
          <span className="home-building-caption"><span><small>{story.label}</small><strong>{availableCategories[index]}</strong></span><i aria-hidden="true">↗</i></span>
        </Link>)}
      </div>
      <div className="home-gallery-footer"><span>DESIGNED FOR THE WAY YOU WANT TO LIVE</span><Link to="/marketplace">Browse all building plans <span aria-hidden="true">↗</span></Link></div>
    </section>

    <section className="home-featured" aria-labelledby="home-featured-title">
      <div className="home-section-heading" data-home-reveal>
        <div>
          <div className="home-section-tag"><span>SELECTED FOR YOU</span></div>
          <h2 id="home-featured-title">Plans for what comes next.</h2>
        </div>
        <Link to="/marketplace" className="home-round-link" aria-label="Browse all building plans">↗</Link>
      </div>
      {featured.length
        ? <div className="home-featured-grid">{featured.map((project, index) => <div data-home-reveal key={project.id} style={{ transitionDelay: `${index * 80}ms` }}><Card p={project} /></div>)}</div>
        : <div className="home-empty" data-home-reveal><span className="home-empty-mark" aria-hidden="true">✳</span><div><h3>Fresh plans are on the way.</h3><p>Explore the marketplace for building plans from independent studios.</p></div><Link to="/marketplace">Browse the marketplace <span aria-hidden="true">↗</span></Link></div>}
    </section>

    <section className="home-platform" aria-labelledby="home-platform-title">
      <div className="home-platform-heading" data-home-reveal>
        <span>MORE THAN A PLAN LIBRARY</span>
        <div><h2 id="home-platform-title">A clearer path from <em>idea to next step.</em></h2><p>Guaranteed Impressions brings building plans, independent studios and secure online checkout together, so you can explore your options and move forward with confidence.</p></div>
      </div>
      <div className="home-platform-cards">
        <Link className="home-platform-card" to="/marketplace" data-home-reveal>
          <span>01 / EXPLORE</span>
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 5h24v22H4zM4 15h11v12M15 5v10h13M20 15v6h8M8 9h3m5 12h3"/></svg>
          <h3>Find a plan that fits</h3><p>Browse plans by type, style and project details. Compare what is available and save the designs you want to revisit.</p><i aria-hidden="true">↗</i>
        </Link>
        <Link className="home-platform-card" to="/professionals" data-home-reveal>
          <span>02 / GET TO KNOW THE STUDIO</span>
          <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="11" cy="10" r="5"/><path d="M2.5 27a8.5 8.5 0 0 1 17 0M21 6h8v14h-8zM23.5 10h3m-3 4h3m-5.5 13H29"/></svg>
          <h3>Meet the people behind it</h3><p>Visit professional profiles to see their work, learn about their experience and check verification details.</p><i aria-hidden="true">↗</i>
        </Link>
        <Link className="home-platform-card" to="/buyer/sign-in" data-home-reveal>
          <span>03 / CHECK OUT SECURELY</span>
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 13h22v15H5zM9 13V9a7 7 0 0 1 14 0v4m-7 6v4m-3-4h6"/></svg>
          <h3>Pay securely with Paystack</h3><p>Complete checkout through Paystack. Once payment is verified, your purchased files are ready in your account.</p><i aria-hidden="true">↗</i>
        </Link>
      </div>
      <div className="home-platform-footer" data-home-reveal><p>Are you an architect, artisan or plan creator? Put your work in front of people planning their next build.</p><Link to="/seller/sign-up">Create your professional account <span aria-hidden="true">↗</span></Link></div>
    </section>

    <section className="home-journey" aria-labelledby="home-journey-title">
      <div className="home-journey-heading" data-home-reveal>
        <span className="home-section-tag">YOUR NEXT CHAPTER</span>
        <h2 id="home-journey-title">Three steps. <em>One big idea.</em></h2>
        <p>From first search to the right person by your side.</p>
      </div>
      <div className="home-journey-grid">
        {STEPS.map(([number, title, description]) => <article className="home-journey-step" data-home-reveal key={number}>
          <span className="home-journey-number">{number}</span>
          <span className="home-journey-line" aria-hidden="true" />
          <h3>{title}</h3>
          <p>{description}</p>
        </article>)}
      </div>
    </section>

    <section className="home-guide-band" aria-label="Interactive Guaranteed Impressions account guide" data-home-reveal>
      <div><span className="home-section-tag">YOUR FIELD GUIDE</span><h2>First time here?</h2><p>Take a quick tour of the buyer and professional journeys.</p></div>
      <AccountGuide />
      <span className="home-guide-mark" aria-hidden="true">D</span>
    </section>

    <section className="home-community" aria-labelledby="home-community-title">
      <div className="home-community-inner" data-home-reveal>
        <div>
          <span className="home-section-tag">COMMUNITY REFERRALS</span>
          <h2 id="home-community-title">Refer an Architect / Homeowner / Artisan and earn 2%</h2>
          <p>Share your referral code with someone planning a project or looking for a professional. When their building-plan purchase is confirmed, you earn 2% of the plan price. A processed refund reverses the reward.</p>
        </div>
        <Link className="home-community-button" to={referralPath}>Start Referring <span aria-hidden="true">↗</span></Link>
      </div>
    </section>

    <section className="home-opportunities" aria-labelledby="home-opportunities-title">
      <div className="home-opportunities-heading" data-home-reveal>
        <span className="home-section-tag">GROW YOUR NEXT STEP</span>
        <h2 id="home-opportunities-title">Skills Academy / Employment</h2>
        <p>Professional development, practical training and employment opportunities for architects and artisans.</p>
        <p className="home-opportunities-note">Training details and job listings are not published here yet. Contact Guaranteed Impressions to register your interest.</p>
      </div>
      <div className="home-opportunity-grid">
        <article className="home-opportunity-card" data-home-reveal>
          <span>01 / TRAINING</span>
          <h3>Skills Academy</h3>
          <p>Ask the Guaranteed Impressions team about professional development and practical training.</p>
          <Link to="/contact">Ask about training <span aria-hidden="true">↗</span></Link>
        </article>
        <article className="home-opportunity-card" data-home-reveal>
          <span>02 / EMPLOYMENT</span>
          <h3>Work opportunities</h3>
          <p>Tell us what kind of project work or professional opportunities you are looking for.</p>
          <Link to="/contact">Ask about opportunities <span aria-hidden="true">↗</span></Link>
        </article>
      </div>
    </section>

    <section className="home-closing" aria-labelledby="home-closing-title">
      <Img src={CLOSING_IMAGE} alt="Modern home in the evening, glowing warmly beneath the trees" className="home-closing-image" />
      <div className="home-closing-shade" />
      <div className="home-closing-copy" data-home-reveal>
        <span>THOUGHTFUL PLANS. TRUSTED PEOPLE.</span>
        <h2 id="home-closing-title">Make room for <em>what’s next.</em></h2>
        <Link to="/marketplace">Explore building plans <span aria-hidden="true">↗</span></Link>
      </div>
      <span className="home-closing-index" aria-hidden="true">GUARANTEED IMPRESSIONS · BUILD YOUR NEXT</span>
    </section>
  </main>;
}

export default Welcome;
