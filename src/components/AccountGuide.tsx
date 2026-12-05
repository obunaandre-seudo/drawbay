import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './account-guide.css';

type Role = 'buyer' | 'seller';
type Screen = 'choose' | 'buyer-form' | 'buyer-ready' | 'seller-personal' | 'seller-professional' | 'seller-portfolio' | 'seller-security' | 'seller-review' | 'seller-pending';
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
    kicker: '01 / YOUR BUYER ACCOUNT',
    title: 'Four little fields. A world of possibility.',
    copy: 'Enter your name and email, then create a password with at least 12 characters and confirm it.',
    note: 'Your buyer account is ready as soon as you submit the form.',
    screen: 'buyer-form', route: '/buyer/sign-up', annotation: 'Complete the fields, then create your account.', target: [50, 78]
  },
  {
    kicker: '02 / YOU’RE IN',
    title: 'Your next idea is just around the corner.',
    copy: 'Once your account is created, sign in and browse homes, interiors, and plans from independent studios.',
    note: 'There’s no email verification step for buyer accounts.',
    screen: 'buyer-ready', route: '/buyer/sign-in', annotation: 'Sign in and start exploring.', target: [74, 72]
  }
];

const sellerSlides: Slide[] = [
  {
    kicker: '01 / A WARM INTRODUCTION',
    title: 'First, the person behind the practice.',
    copy: 'Add your name, contact details, country, and city so the DrawBay team knows who to reach.',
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
    copy: 'Write a short professional biography of at least 80 characters. You can add your website, LinkedIn, or a PDF portfolio too.',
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
    kicker: '06 / UNDER REVIEW',
    title: 'Your application is on its way.',
    copy: 'The DrawBay team will review your seller application. You’ll see an update in your account when there’s a decision.',
    note: 'Project uploads become available after approval.',
    screen: 'seller-pending', route: 'APPLICATION RECEIVED', annotation: 'Your application is safely under review.', target: [52, 52]
  }
];

function MockField({ label, value = 'Your details', compact = false }: { label: string; value?: string; compact?: boolean }) {
  return <div className={`guide-mock-field ${compact ? 'is-compact' : ''}`}><span>{label}</span><i>{value}</i></div>;
}

function ScreenContent({ screen }: { screen: Screen }) {
  if (screen === 'choose') return <div className="guide-screen-choice">
    <div className="guide-mock-eyebrow">YOUR NEXT CHAPTER STARTS HERE</div>
    <h3>What brings you to DrawBay?</h3>
    <p>Choose the path that feels like you.</p>
    <div className="guide-choice-cards">
      <div className="guide-choice-card"><span className="guide-choice-art guide-choice-home"><i/><i/><i/></span><b>I’m a buyer</b><small>Find a plan for your next project</small><span className="guide-mock-button">Explore as a buyer <b>↗</b></span></div>
      <div className="guide-choice-card"><span className="guide-choice-art guide-choice-studio"><i/><i/><i/></span><b>I’m a seller</b><small>Share your design work</small><span className="guide-mock-button guide-mock-button-dark">Start selling <b>↗</b></span></div>
    </div>
  </div>;

  if (screen === 'buyer-form') return <div className="guide-screen-form guide-buyer-form">
    <div className="guide-mock-eyebrow">BUYER ACCOUNT</div><h3>Create account</h3><p>A lovely place to begin.</p>
    <MockField label="Full name" value="Your name" compact/><MockField label="Email" value="you@example.com" compact/>
    <MockField label="Password" value="At least 12 characters" compact/><MockField label="Confirm password" value="Enter it once more" compact/>
    <span className="guide-mock-button guide-mock-button-dark guide-mock-wide">Create account <b>↗</b></span>
  </div>;

  if (screen === 'buyer-ready') return <div className="guide-screen-welcome">
    <div className="guide-mini-nav"><b><i/> DRAWBAY</b><span>Shop　 Residential　 Interiors</span><i className="guide-avatar">A</i></div>
    <div className="guide-welcome-art"><div className="guide-plan-lines"><i/><i/><i/><i/></div><span>ROOM TO MAKE<br/><em>your own.</em></span></div>
    <div className="guide-welcome-bottom"><span><small>GOOD IDEAS START HERE</small><b>Find your starting point.</b></span><span className="guide-mock-button">Browse plans <b>↗</b></span></div>
  </div>;

  if (screen === 'seller-personal') return <div className="guide-screen-form guide-seller-form">
    <div className="guide-seller-progress"><b>01</b><span>PERSONAL　—　PROFESSIONAL　—　PORTFOLIO　—　SECURITY　—　REVIEW</span></div>
    <div className="guide-mock-eyebrow">SELLER APPLICATION · 2026</div><h3>The person behind the practice</h3><p>Let’s start with how to reach you.</p>
    <div className="guide-mock-grid"><MockField label="First name" value="Your first name" compact/><MockField label="Last name" value="Your last name" compact/><MockField label="Email address" value="you@studio.com" compact/><MockField label="Phone number" value="Your phone number" compact/><MockField label="Country" value="Your country" compact/><MockField label="City" value="Your city" compact/></div>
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

  return <div className="guide-screen-pending">
    <span className="guide-pending-stamp">✓</span><div className="guide-mock-eyebrow">APPLICATION RECEIVED</div><h3>Your next chapter starts here.</h3>
    <p>Our team will review your practice and portfolio. You’ll see an update in your DrawBay account when a decision is made.</p>
    <div className="guide-pending-status"><b><i/> Under review</b><span>Seller uploads become available after approval.</span></div>
  </div>;
}

function GuideScreenshot({ screen, route, annotation, target }: Pick<Slide, 'screen' | 'route' | 'annotation' | 'target'>) {
  const [targetX, targetY] = target;
  const path = `M 86 13 C 86 34, ${Math.min(targetX + 20, 90)} ${targetY - 18}, ${targetX} ${targetY}`;
  return <figure className="account-guide-figure">
    <div className="account-guide-shot-label"><span>DRAWBAY / SCREEN PREVIEW</span><span>{route}</span></div>
    <div className="account-guide-stage" role="img" aria-label={`Illustrated screen preview. ${annotation}`}>
      <div className={`guide-browser guide-screen-${screen}`}>
        <div className="guide-browser-bar"><span className="guide-browser-dots"><i/><i/><i/></span><span className="guide-browser-url">drawbay.com{route.startsWith('/') ? route : '/seller/sign-up'}</span><span className="guide-browser-menu">•••</span></div>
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

  const close = () => setOpen(false);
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
      <span className="home-guide-orbit" aria-hidden="true">✳</span><span><small>NEW TO DRAWBAY?</small> Take the account tour</span><b aria-hidden="true">↗</b>
    </button>
    {open && <div className="account-guide-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <div ref={dialogRef} className="account-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="account-guide-title" tabIndex={-1} onKeyDown={onDialogKeyDown}>
        <header className="account-guide-topbar">
          <div className="account-guide-brand"><span className="account-guide-brand-mark" aria-hidden="true">D</span><span><b>DRAWBAY FIELD GUIDE</b><small>A few clear steps to get you started</small></span></div>
          {role && <div className="account-guide-top-actions"><span className="account-guide-role-tag">{role === 'buyer' ? 'BUYER' : 'DESIGN STUDIO'}</span><button className="account-guide-change" type="button" onClick={restart}>Change path</button></div>}
          <button className="account-guide-close" type="button" onClick={close} aria-label="Close account guide">×</button>
        </header>

        {!role ? <main className="account-guide-intro" key="choose-path">
          <div className="account-guide-intro-copy"><span className="account-guide-kicker">A QUICK START / TWO WAYS IN</span><h2 id="account-guide-title">How will you make DrawBay yours?</h2><p>Find a thoughtful plan for your next project, or share the work you’ve already imagined. Choose a path to see every step.</p><div className="account-guide-intro-footer"><span>SCREEN-BY-SCREEN</span><i/><span>ABOUT 2 MINUTES</span></div></div>
          <div className="account-guide-intro-visual"><GuideScreenshot screen="choose" route="/get-started" annotation="Choose a buyer or seller account." target={[67, 73]}/></div>
          <div className="account-guide-paths" aria-label="Choose your account type">
            <button className="account-guide-path buyer-path" type="button" onClick={() => { setRole('buyer'); setIndex(0); }}><span className="account-guide-path-no">01 / FOR HOME SEEKERS</span><span className="account-guide-path-title">I’m a buyer <b aria-hidden="true">↗</b></span><span>Browse thoughtful plans and find your next starting point.</span></button>
            <button className="account-guide-path seller-path" type="button" onClick={() => { setRole('seller'); setIndex(0); }}><span className="account-guide-path-no">02 / FOR DESIGNERS</span><span className="account-guide-path-title">I’m a seller <b aria-hidden="true">↗</b></span><span>Introduce your practice and share your work with the community.</span></button>
          </div>
        </main> : slide && <>
          <main className="account-guide-content" key={`${role}-${index}`}>
            <div className="account-guide-preview"><GuideScreenshot screen={slide.screen} route={slide.route} annotation={slide.annotation} target={slide.target}/></div>
            <article className="account-guide-copy">
              <div className="account-guide-copy-top"><span className="account-guide-kicker">{slide.kicker}</span><span className="account-guide-step-count">{String(index + 1).padStart(2, '0')} <i/> {String(slides.length).padStart(2, '0')}</span></div>
              <h2 id="account-guide-title">{slide.title}</h2><p className="account-guide-description">{slide.copy}</p>
              <div className="account-guide-tip"><span aria-hidden="true">✳</span><p>{slide.note}</p></div>
              <div className="account-guide-copy-bottom"><span>DRAWBAY / {role === 'buyer' ? 'YOUR NEXT IDEA' : 'INDEPENDENT DESIGN'}</span><span>{String(index + 1).padStart(2, '0')} — {String(slides.length).padStart(2, '0')}</span></div>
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
