import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './account-guide.css';
import './account-guide-purple.css';

type Role = 'buyer' | 'seller';
type Screen = 'choose' | 'buyer-form' | 'buyer-ready' | 'buyer-market' | 'buyer-wishlist' | 'buyer-project' | 'buyer-checkout' | 'buyer-downloads' | 'seller-personal' | 'seller-professional' | 'seller-portfolio' | 'seller-security' | 'seller-review' | 'seller-dashboard' | 'seller-upload' | 'seller-sales';
type Slide = {
  kicker: string;
  title: string;
  copy: string;
  note: string;
  screen: Screen;
  route: string;
  annotation: string;
  target: [number, number];
};

const buyerSlides: Slide[] = [
  {
    kicker: '01 / MAKE YOUR ACCOUNT',
    title: 'A few details, then you are in.',
    copy: 'Add your name and email, enter a referral code if you have one, and choose a password of at least 12 characters.',
    note: 'Submit once. Your account signs in automatically and opens your dashboard.',
    screen: 'buyer-form', route: '/buyer/sign-up', annotation: 'Add your details and create your account.', target: [50, 82]
  },
  {
    kicker: '02 / YOUR DASHBOARD',
    title: 'Your account is ready to explore.',
    copy: 'After signup, Guaranteed Impressions takes you straight to your dashboard. Your referral code appears in a welcome notice. Open referral details to copy and share it.',
    note: 'Come back to your dashboard any time to find your account tools.',
    screen: 'buyer-ready', route: '/buyer/dashboard', annotation: 'Your new referral code is waiting in your dashboard.', target: [77, 57]
  },
  {
    kicker: '03 / FIND YOUR PLAN',
    title: 'Explore plans from independent designers.',
    copy: 'Browse architectural plans and design files. Use categories to narrow your search, then open projects that catch your eye.',
    note: 'Each project page shows its description, details, price, and included files.',
    screen: 'buyer-market', route: '/marketplace', annotation: 'Browse plans and open a project that interests you.', target: [66, 56]
  },
  {
    kicker: '04 / SAVE YOUR FAVORITES',
    title: 'Keep good ideas close by.',
    copy: 'Tap the heart on a project to save it to your wishlist. Revisit your saved projects while you compare options.',
    note: 'Your wishlist is available from the main navigation.',
    screen: 'buyer-wishlist', route: '/wishlist', annotation: 'Saved projects stay together in your wishlist.', target: [75, 66]
  },
  {
    kicker: '05 / CHECK THE DETAILS',
    title: 'See what comes with each project.',
    copy: 'Review project specifications and deliverables, then add the plan to your cart when you are ready.',
    note: 'Read the project notes before buying. Free concept samples are labeled.',
    screen: 'buyer-project', route: '/projects/sample-home', annotation: 'Review the project before adding it to your cart.', target: [78, 81]
  },
  {
    kicker: '06 / CHECKOUT',
    title: 'Review your cart before you pay.',
    copy: 'Check the items and total in your cart, then follow the checkout steps to complete your order.',
    note: 'After payment is confirmed, your project files appear in Downloads.',
    screen: 'buyer-checkout', route: '/checkout', annotation: 'Review the order total and continue through checkout.', target: [74, 80]
  },
  {
    kicker: '07 / YOUR DOWNLOADS',
    title: 'Find your purchased files again.',
    copy: 'Guaranteed Impressions keeps files from confirmed orders in your account Downloads area, ready when you need them.',
    note: 'Sign in and return to Downloads to open your files.',
    screen: 'buyer-downloads', route: '/buyer/downloads', annotation: 'Open purchased files from Downloads.', target: [67, 67]
  }
];

const sellerSlides: Slide[] = [
  {
    kicker: '01 / A WARM INTRODUCTION',
    title: 'First, the person behind the practice.',
    copy: 'Add your name, contact details, country, and city so the Guaranteed Impressions team knows who to reach.',
    note: 'Your progress is saved in this browser as you go.',
    screen: 'seller-personal', route: '/seller/sign-up/personal', annotation: 'Start with your personal details.', target: [54, 58]
  },
  {
    kicker: '02 / YOUR PRACTICE',
    title: 'Let your experience take shape.',
    copy: 'Share your professional title, studio, years of experience, and the specialties that describe your work.',
    note: 'Registration details are optional; choose at least one specialty.',
    screen: 'seller-professional', route: '/seller/sign-up/professional', annotation: 'Choose the specialties that fit.', target: [55, 76]
  },
  {
    kicker: '03 / A CLOSER LOOK',
    title: 'Show the thinking behind your work.',
    copy: 'Write a professional biography of at least 80 characters. You can also add your website, LinkedIn, or a PDF portfolio.',
    note: 'The portfolio PDF is optional and can be up to 10 MB.',
    screen: 'seller-portfolio', route: '/seller/sign-up/portfolio', annotation: 'Tell us about your practice and work.', target: [52, 74]
  },
  {
    kicker: '04 / YOUR SIGN-IN',
    title: 'Make this space yours.',
    copy: 'Create a password with at least 12 characters and enter it again to confirm.',
    note: 'Your password is not saved with your application draft.',
    screen: 'seller-security', route: '/seller/sign-up/security', annotation: 'Set a strong password.', target: [50, 65]
  },
  {
    kicker: '05 / ONE FINAL LOOK',
    title: 'Review your details, then send it off.',
    copy: 'Check the information you entered, confirm the professional declarations, accept the terms, and submit your application.',
    note: 'You can go back and edit a section before submitting.',
    screen: 'seller-review', route: '/seller/sign-up/review', annotation: 'Review, confirm, and submit.', target: [76, 81]
  },
  {
    kicker: '06 / YOUR SELLER DASHBOARD',
    title: 'Track your application from your dashboard.',
    copy: 'After you submit, you can sign in and follow your application status from your seller dashboard. Your referral code is there too.',
    note: 'Project uploads open after your seller profile is approved.',
    screen: 'seller-dashboard', route: '/seller/dashboard', annotation: 'Your referral code is ready while your application is reviewed.', target: [74, 66]
  },
  {
    kicker: '07 / ADD A PROJECT',
    title: 'Prepare a listing for your design.',
    copy: 'After approval, start a project listing with its title, description, category, price, and files for buyers.',
    note: 'Check the listing details and files before you submit it for review.',
    screen: 'seller-upload', route: '/seller/projects/new', annotation: 'Build a clear listing with the project details and files.', target: [68, 72]
  },
  {
    kicker: '08 / FOLLOW YOUR SALES',
    title: 'Keep an eye on orders and earnings.',
    copy: 'The Sales and orders page brings your project orders, payment status, commission, and estimated net together.',
    note: 'Your seller area also includes tools for projects, payouts, and account settings.',
    screen: 'seller-sales', route: '/seller/sales', annotation: 'See order status and estimated net for each sale.', target: [70, 68]
  }
];

function MockField({ label, value = 'Your details', compact = false }: { label: string; value?: string; compact?: boolean }) {
  return <div className={`guide-mock-field ${compact ? 'is-compact' : ''}`}><span>{label}</span><i>{value}</i></div>;
}

function ScreenContent({ screen }: { screen: Screen }) {
  if (screen === 'choose') return <div className="guide-screen-choice">
    <div className="guide-mock-eyebrow">YOUR NEXT CHAPTER STARTS HERE</div>
    <h3>What brings you to Guaranteed Impressions?</h3>
    <p>Choose the path that feels like you.</p>
    <div className="guide-choice-cards">
      <div className="guide-choice-card"><span className="guide-choice-art guide-choice-home"><i/><i/><i/></span><b>I’m a buyer</b><small>Find a plan for your next project</small><span className="guide-mock-button">Explore as a buyer <b>↗</b></span></div>
      <div className="guide-choice-card"><span className="guide-choice-art guide-choice-studio"><i/><i/><i/></span><b>I’m a seller</b><small>Share your design work</small><span className="guide-mock-button guide-mock-button-dark">Start selling <b>↗</b></span></div>
    </div>
  </div>;

  if (screen === 'buyer-form') return <div className="guide-screen-form guide-buyer-form">
    <div className="guide-mock-eyebrow">BUYER ACCOUNT</div><h3>Create account</h3><p>Start finding a plan for your next project.</p>
    <MockField label="Full name" value="Your name" compact/><MockField label="Referral code (optional)" value="Enter a code if you have one" compact/>
    <MockField label="Email" value="you@example.com" compact/><MockField label="Password" value="At least 12 characters" compact/><MockField label="Confirm password" value="Enter it once more" compact/>
    <span className="guide-mock-button guide-mock-button-dark guide-mock-wide">Create account <b>-&gt;</b></span>
  </div>;

  if (screen === 'buyer-ready') return <div className="guide-screen-dashboard">
    <aside className="guide-dash-sidebar"><b>GUARANTEED IMPRESSIONS</b><small>BUYER AREA</small><span className="active">Overview</span><span>Purchases</span><span>Downloads</span><span>Referrals</span><span>Profile</span></aside>
    <section className="guide-dash-main"><div className="guide-dash-bar">buyer / dashboard</div>
      <div className="guide-dash-notice"><span>Account created. Your referral code is <strong>DESIGN24</strong>.</span><u>View referral details</u></div>
      <h3>Buyer overview</h3><div className="guide-dash-stats"><span><small>Purchases</small><b>0</b></span><span><small>Wishlist</small><b>0</b></span><span><small>Cart</small><b>0</b></span></div>
      <span className="guide-mock-button guide-mock-button-dark guide-dash-browse">Browse plans <b>-&gt;</b></span>
    </section>
  </div>;

  if (screen === 'buyer-market') return <div className="guide-market-screen">
    <div className="guide-mock-eyebrow">THE GUARANTEED IMPRESSIONS MARKETPLACE</div><h3>Find a plan with possibility.</h3><p>Architecture and design from independent studios.</p>
    <div className="guide-market-filters"><span>All projects</span><span>Residential</span><span>Interiors</span><span>Commercial</span></div>
    <div className="guide-market-cards"><div><i className="guide-house-art"/><b>Courtyard House</b><small>Residential / 3 bedrooms</small><strong>$48</strong></div><div><i className="guide-interior-art"/><b>Quiet Corner Studio</b><small>Interiors / Small spaces</small><strong>$32</strong></div></div>
  </div>;

  if (screen === 'buyer-wishlist') return <div className="guide-wishlist-screen">
    <div className="guide-dash-top"><b>GUARANTEED IMPRESSIONS</b><span>Marketplace / Wishlist</span><i>A</i></div>
    <div className="guide-mock-eyebrow">YOUR SAVED IDEAS</div><h3>Wishlist</h3><p>Projects you want to come back to.</p>
    <div className="guide-wishlist-cards"><div><i className="guide-house-art"/><span><b>Courtyard House</b><small>Residential / 3 bedrooms</small></span><strong>♥</strong></div><div><i className="guide-interior-art"/><span><b>Quiet Corner Studio</b><small>Interiors / Small spaces</small></span><strong>♥</strong></div></div>
    <span className="guide-mock-button guide-mock-button-dark guide-wishlist-action">Compare saved projects <b>-&gt;</b></span>
  </div>;
  if (screen === 'buyer-project') return <div className="guide-project-screen">
    <div className="guide-project-image"><span>LIGHT / SPACE / HOME</span><i/></div>
    <div className="guide-project-info"><small>RESIDENTIAL / BY NORTH STUDIO</small><h3>Courtyard House</h3><p>A calm, light-filled home organized around a small garden.</p>
      <div className="guide-project-specs"><span>3 bedrooms</span><span>2 bathrooms</span><span>1 floor</span></div>
      <div className="guide-project-buy"><b>$48</b><span className="guide-mock-button guide-mock-button-dark">Add to cart <b>-&gt;</b></span></div>
      <small>INCLUDED: Floor plan PDF / Elevations / 3D views</small>
    </div>
  </div>;

  if (screen === 'buyer-checkout') return <div className="guide-checkout-screen">
    <div className="guide-dash-top"><b>GUARANTEED IMPRESSIONS</b><span>Cart / Checkout</span><i>A</i></div>
    <div className="guide-mock-eyebrow">ORDER SUMMARY</div><h3>Your project, ready to order.</h3>
    <div className="guide-checkout-item"><i className="guide-checkout-thumbnail"/><span><b>Courtyard House</b><small>Project files / digital download</small></span><strong>$48</strong></div>
    <div className="guide-checkout-total"><span>Order total</span><b>$48</b></div>
    <div className="guide-checkout-button">Continue to payment <b>-&gt;</b></div>
    <p>Review your order details before you continue.</p>
  </div>;
  if (screen === 'buyer-downloads') return <div className="guide-download-screen">
    <div className="guide-dash-top"><b>GUARANTEED IMPRESSIONS</b><span>Overview / Shop / Downloads</span><i>A</i></div>
    <div className="guide-mock-eyebrow">YOUR LIBRARY</div><h3>Purchased files</h3><p>Files from your confirmed orders.</p>
    <div className="guide-download-row"><i>PDF</i><span><b>Courtyard House</b><small>Plan set / PDF</small></span><strong>Download</strong></div>
    <div className="guide-download-row"><i>ZIP</i><span><b>Quiet Corner Studio</b><small>Project files / ZIP</small></span><strong>Get links</strong></div>
  </div>;

  if (screen === 'seller-personal') return <div className="guide-screen-form guide-seller-form">
    <div className="guide-seller-progress"><b>01</b><span>PERSONAL　—　PROFESSIONAL　—　PORTFOLIO　—　SECURITY　—　REVIEW</span></div>
    <div className="guide-mock-eyebrow">SELLER APPLICATION · 2026</div><h3>The person behind the practice</h3><p>Let’s start with how to reach you.</p>
    <div className="guide-mock-grid"><MockField label="First name" value="Your first name" compact/><MockField label="Last name" value="Your last name" compact/><MockField label="Email address" value="you@studio.com" compact/><MockField label="Referral code (optional)" value="Enter a code if you have one" compact/><MockField label="Phone number" value="Your phone number" compact/><MockField label="Country" value="Your country" compact/><MockField label="City" value="Your city" compact/></div>
    <div className="guide-mock-actions"><span>← Back to options</span><span className="guide-mock-button guide-mock-button-dark">Continue　→</span></div>
  </div>;

  if (screen === 'seller-professional') return <div className="guide-screen-form guide-seller-form">
    <div className="guide-seller-progress"><b>02</b><span>PERSONAL　—　PROFESSIONAL　—　PORTFOLIO　—　SECURITY　—　REVIEW</span></div>
    <div className="guide-mock-eyebrow">YOUR PRACTICE, IN FOCUS</div><h3>What kind of work do you do?</h3><p>Tell us about your experience.</p>
    <div className="guide-mock-grid"><MockField label="Professional title" value="e.g. Architect" compact/><MockField label="Company / studio name" value="Your studio" compact/><MockField label="Years of experience" value="e.g. 8" compact/><MockField label="Registration body · optional" value="e.g. RIBA" compact/></div>
    <div className="guide-specialty-label">AREAS OF SPECIALIZATION <b>*</b></div><div className="guide-specialties"><span>Residential</span><span>Interiors</span><span>Commercial</span><span>Landscape</span></div>
  </div>;

  if (screen === 'seller-portfolio') return <div className="guide-screen-form guide-seller-form">
    <div className="guide-seller-progress"><b>03</b><span>PERSONAL　—　PROFESSIONAL　—　PORTFOLIO　—　SECURITY　—　REVIEW</span></div>
    <div className="guide-mock-eyebrow">SHOW US HOW YOU THINK</div><h3>A little context goes a long way.</h3>
    <div className="guide-mock-field guide-mock-textarea"><span>Professional biography *</span><i>Tell us about the projects you take on and how you approach your work...</i><small>At least 80 characters</small></div>
    <div className="guide-mock-grid"><MockField label="Portfolio website · optional" value="https://yourstudio.com" compact/><MockField label="LinkedIn · optional" value="linkedin.com/in/you" compact/></div>
    <div className="guide-mock-upload"><b>↑　Choose a portfolio PDF</b><span>Optional · PDF up to 10 MB</span></div>
  </div>;

  if (screen === 'seller-security') return <div className="guide-screen-form guide-security-form">
    <div className="guide-seller-progress"><b>04</b><span>PERSONAL　—　PROFESSIONAL　—　PORTFOLIO　—　SECURITY　—　REVIEW</span></div>
    <div className="guide-security-mark">✳</div><div className="guide-mock-eyebrow">MAKE THIS SPACE YOURS</div><h3>Choose a secure password.</h3><p>Use at least 12 characters.</p>
    <MockField label="Password" value="••••••••••••"/><MockField label="Confirm password" value="••••••••••••"/>
    <div className="guide-security-note">◇ Your password is never stored in your browser draft.</div>
  </div>;

  if (screen === 'seller-review') return <div className="guide-screen-form guide-review-form">
    <div className="guide-seller-progress"><b>05</b><span>PERSONAL　—　PROFESSIONAL　—　PORTFOLIO　—　SECURITY　—　REVIEW</span></div>
    <div className="guide-mock-eyebrow">A FINAL LOOK, THEN IT’S OURS</div><h3>Review your application.</h3>
    <div className="guide-review-row"><b>Personal information</b><span>Name, email, phone, location <u>Edit</u></span></div>
    <div className="guide-review-row"><b>Professional profile</b><span>Practice, experience, specialties <u>Edit</u></span></div>
    <div className="guide-review-row"><b>Portfolio & experience</b><span>Biography, website, PDF <u>Edit</u></span></div>
    <div className="guide-review-check">□　I confirm my details and agree to the seller terms.</div>
    <span className="guide-mock-button guide-mock-button-dark guide-mock-wide">Submit application <b>↗</b></span>
  </div>;

  if (screen === 'seller-dashboard') return <div className="guide-screen-dashboard">
    <aside className="guide-dash-sidebar"><b>GUARANTEED IMPRESSIONS</b><small>SELLER AREA</small><span className="active">Overview</span><span>My projects</span><span>Upload project</span><span>Sales</span><span>Referrals</span></aside>
    <section className="guide-dash-main"><div className="guide-dash-bar">seller / dashboard</div>
      <div className="guide-dash-notice"><span>Account created. Your referral code is <strong>STUDIO24</strong>.</span><u>View referral details</u></div>
      <div className="guide-dash-review"><b>Your application is under review</b><span>Project uploads and publishing open after approval.</span></div>
      <h3>Seller dashboard</h3><div className="guide-dash-stats"><span><small>Gross sales</small><b>$0</b></span><span><small>Net earnings</small><b>$0</b></span></div>
    </section>
  </div>;
  if (screen === 'seller-upload') return <div className="guide-upload-screen">
    <div className="guide-dash-top"><b>GUARANTEED IMPRESSIONS</b><span>Seller / New project</span><i>S</i></div>
    <div className="guide-mock-eyebrow">NEW PROJECT</div><h3>Tell buyers about your design.</h3>
    <MockField label="Project title" value="A clear, memorable name" compact/>
    <div className="guide-upload-row"><span><b>Project files</b><small>Add the files included with the project.</small></span><strong>+ Add files</strong></div>
    <div className="guide-upload-row"><span><b>Preview images</b><small>Show buyers what the project looks like.</small></span><strong>+ Add images</strong></div>
    <span className="guide-mock-button guide-mock-button-dark guide-upload-action">Save project details <b>-&gt;</b></span>
  </div>;

  if (screen === 'seller-sales') return <div className="guide-sales-screen">
    <div className="guide-dash-top"><b>GUARANTEED IMPRESSIONS</b><span>Seller / Sales and orders</span><i>S</i></div>
    <div className="guide-mock-eyebrow">YOUR STUDIO, IN MOTION</div><h3>Sales and orders</h3>
    <div className="guide-sales-summary"><span><small>Orders</small><b>12</b></span><span><small>Estimated net</small><b>$684</b></span><span><small>In progress</small><b>2</b></span></div>
    <div className="guide-sales-table"><div><b>PROJECT</b><b>STATUS</b><b>NET</b></div><div><span>Courtyard House</span><i>Completed</i><strong>$42</strong></div><div><span>Quiet Corner Studio</span><i>Processing</i><strong>$27</strong></div></div>
  </div>;
}

function GuideScreenshot({ screen, route, annotation, target }: Pick<Slide, 'screen' | 'route' | 'annotation' | 'target'>) {
  const [targetX, targetY] = target;
  const path = `M 86 13 C 86 34, ${Math.min(targetX + 20, 90)} ${targetY - 18}, ${targetX} ${targetY}`;
  return <figure className="account-guide-figure">
    <div className="account-guide-shot-label"><span>GUARANTEED IMPRESSIONS / LIGHT MODE PREVIEW</span><span>{route}</span></div>
    <div className="account-guide-stage" role="img" aria-label={`Light mode screen preview. ${annotation}`}>
      <div className={`guide-browser guide-screen-${screen}`}>
        <div className="guide-browser-bar"><span className="guide-browser-dots"><i/><i/><i/></span><span className="guide-browser-url">Guaranteed Impressions · {route.startsWith('/') ? route : '/seller/sign-up'}</span><span className="guide-browser-menu">•••</span></div>
        <div className="guide-browser-body"><ScreenContent screen={screen}/></div>
      </div>
      <svg className="guide-arrow" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><marker id="account-guide-arrow-head" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6"/></marker></defs>
        <path d={path} markerEnd="url(#account-guide-arrow-head)"/>
      </svg>
      <span className="guide-arrow-label" aria-hidden="true">LOOK HERE <b>↙</b></span>
      <span className="guide-target" style={{ left: `${targetX}%`, top: `${targetY}%` }} aria-hidden="true"/>
    </div>
    <figcaption className="account-guide-annotation"><span aria-hidden="true">↗</span><p>{annotation}</p></figcaption>
  </figure>;
}

export default function AccountGuide() {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [index, setIndex] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const slides = role === 'seller' ? sellerSlides : buyerSlides;
  const slide = role ? slides[index] : null;

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [open]);

  const close = () => { setOpen(false); };
  const restart = () => { setRole(null); setIndex(0); };
  const previous = () => index > 0 ? setIndex(index - 1) : restart();
  const next = () => setIndex(current => Math.min(current + 1, slides.length - 1));
  const onDialogKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.stopPropagation(); close(); }
    if (event.key === 'ArrowLeft' && role && index > 0) { event.preventDefault(); previous(); }
    if (event.key === 'ArrowRight' && role && index < slides.length - 1) { event.preventDefault(); next(); }
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]');
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };

  return <>
    <button ref={triggerRef} className="home-guide-launch" type="button" onClick={() => { restart(); setOpen(true); }} aria-haspopup="dialog">
      <span className="home-guide-orbit" aria-hidden="true">✳</span><span><small>NEW TO GUARANTEED IMPRESSIONS?</small> Take the account tour</span><b aria-hidden="true">↗</b>
    </button>
    {open && <div className="account-guide-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <div ref={dialogRef} className="account-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="account-guide-title" tabIndex={-1} onKeyDown={onDialogKeyDown}>
        <header className="account-guide-topbar">
          <div className="account-guide-brand"><span className="account-guide-brand-mark" aria-hidden="true">D</span><span><b>GUARANTEED IMPRESSIONS FIELD GUIDE</b><small>Find plans, buy files, share your designs</small></span></div>
          {role && <div className="account-guide-top-actions"><span className="account-guide-role-tag">{role === 'buyer' ? 'BUYER' : 'DESIGN STUDIO'}</span><button className="account-guide-change" type="button" onClick={restart}>Change path</button></div>}
          <button className="account-guide-close" type="button" onClick={close} aria-label="Close account guide">×</button>
        </header>

        {!role ? <main className="account-guide-intro" key="choose-path">
          <div className="account-guide-intro-copy"><span className="account-guide-kicker">A QUICK START / TWO WAYS IN</span><h2 id="account-guide-title">A marketplace for ideas you can build on.</h2><p>Guaranteed Impressions brings together people looking for architectural plans and independent designers who create them. Browse, save, and buy design files, or apply to share your own work.</p><div className="account-guide-marquee" aria-hidden="true"><div className="account-guide-marquee-track" aria-hidden="true"><span>Browse plans</span><i>✳</i><span>Save ideas</span><i>✳</i><span>Meet studios</span><i>✳</i><span>Share your work</span><i>✳</i><span>Browse plans</span><i>✳</i><span>Save ideas</span><i>✳</i><span>Meet studios</span><i>✳</i><span>Share your work</span><i>✳</i></div></div><div className="account-guide-intro-footer"><span>CHOOSE A PATH</span><i/><span>7 BUYER STEPS / 8 SELLER STEPS</span></div></div>
          <div className="account-guide-intro-visual"><GuideScreenshot screen="choose" route="/get-started" annotation="Choose a buyer or seller account." target={[67, 73]}/></div>
          <div className="account-guide-paths" aria-label="Choose your account type">
            <button className="account-guide-path buyer-path" type="button" onClick={() => { setRole('buyer'); setIndex(0); }}><span className="account-guide-path-no">01 / FIND A DESIGN</span><span className="account-guide-path-title">I’m looking for a plan <b aria-hidden="true">↗</b></span><span>Browse, save favorites, check the details, and get your files.</span></button>
            <button className="account-guide-path seller-path" type="button" onClick={() => { setRole('seller'); setIndex(0); }}><span className="account-guide-path-no">02 / SHARE YOUR WORK</span><span className="account-guide-path-title">I want to sell <b aria-hidden="true">↗</b></span><span>Set up your studio, apply, then list projects and follow orders.</span></button>
          </div>
        </main> : slide && <>
          <main className="account-guide-content" key={`${role}-${index}`}>
            <div className="account-guide-preview"><GuideScreenshot screen={slide.screen} route={slide.route} annotation={slide.annotation} target={slide.target}/></div>
            <article className="account-guide-copy">
              <div className="account-guide-copy-top"><span className="account-guide-kicker">{slide.kicker}</span><span className="account-guide-step-count">{String(index + 1).padStart(2, '0')} <i/> {String(slides.length).padStart(2, '0')}</span></div>
              <h2 id="account-guide-title">{slide.title}</h2><p className="account-guide-description">{slide.copy}</p>
              <div className="account-guide-tip"><span aria-hidden="true">✳</span><p>{slide.note}</p></div>
              <div className="account-guide-copy-bottom"><span>GUARANTEED IMPRESSIONS / {role === 'buyer' ? 'YOUR NEXT IDEA' : 'INDEPENDENT DESIGN'}</span><span>{String(index + 1).padStart(2, '0')} — {String(slides.length).padStart(2, '0')}</span></div>
            </article>
          </main>
          <footer className="account-guide-controls">
            <button type="button" className="account-guide-prev" onClick={previous}><span aria-hidden="true">←</span> {index === 0 ? 'Change path' : 'Previous'}</button>
            <div className="account-guide-progress" role="group" aria-label={`${role} account guide steps`}>
              {slides.map((item, itemIndex) => <button key={item.kicker} type="button" className={itemIndex === index ? 'active' : itemIndex < index ? 'complete' : ''} aria-label={`Go to ${item.kicker}`} aria-current={itemIndex === index ? 'step' : undefined} onClick={() => setIndex(itemIndex)}><span/></button>)}
            </div>
            {index < slides.length - 1 ? <button type="button" className="account-guide-next" onClick={next}>Next step <span aria-hidden="true">→</span></button> : <Link className="account-guide-next account-guide-finish" to={role === 'buyer' ? '/buyer/sign-up' : '/seller/sign-up/personal'} onClick={close}>{role === 'buyer' ? 'Create buyer account' : 'Start your application'} <span aria-hidden="true">↗</span></Link>}
          </footer>
        </>}
      </div>
    </div>}
  </>;
}
