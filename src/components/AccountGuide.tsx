import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './account-guide.css';

type Role = 'buyer' | 'seller';
type Screen = 'choose' | 'buyer-form' | 'buyer-ready' | 'buyer-market' | 'buyer-project' | 'buyer-downloads' | 'seller-personal' | 'seller-professional' | 'seller-portfolio' | 'seller-security' | 'seller-review' | 'seller-dashboard';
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
    copy: 'After signup, DrawBay takes you straight to your dashboard. Your referral code appears in a welcome notice. Open referral details to copy and share it.',
    note: 'Come back to your dashboard any time to find your account tools.',
    screen: 'buyer-ready', route: '/buyer/dashboard', annotation: 'Your new referral code is waiting in your dashboard.', target: [77, 57]
  },
  {
    kicker: '03 / FIND YOUR PLAN',
    title: 'Browse work from independent studios.',
    copy: 'Explore architectural plans and professional design files. Use project categories and details to find a good fit.',
    note: 'Open a project to see its description, specifications, seller, price, and included files.',
    screen: 'buyer-market', route: '/marketplace', annotation: 'Browse plans and open a project that interests you.', target: [66, 56]
  },
  {
    kicker: '04 / CHECK THE DETAILS',
    title: 'Know what is included before checkout.',
    copy: 'Review project specifications and deliverables, then add the plan to your cart when you are ready.',
    note: 'Free concept samples are labeled. They are not permit or construction documents.',
    screen: 'buyer-project', route: '/projects/sample-home', annotation: 'Review the project before adding it to your cart.', target: [78, 81]
  },
  {
    kicker: '05 / YOUR PURCHASES',
    title: 'Pay securely, then get your files.',
    copy: 'Continue from your cart to secure checkout. Once payment is confirmed, your purchased files appear in your account downloads.',
    note: 'Return to your downloads page whenever you need your files.',
    screen: 'buyer-downloads', route: '/buyer/downloads', annotation: 'Open purchased files from Downloads.', target: [67, 67]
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
    title: 'You are in. Your review is underway.',
    copy: 'After you submit, you are signed in and taken to your seller dashboard. Your referral code appears in the dashboard welcome notice while the team reviews your studio.',
    note: 'Project uploads unlock after seller approval. You will see an update in your account when there is a decision.',
    screen: 'seller-dashboard', route: '/seller/dashboard', annotation: 'Your referral code is ready while your application is reviewed.', target: [74, 66]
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
    <div className="guide-mock-eyebrow">BUYER ACCOUNT</div><h3>Create account</h3><p>Start finding a plan for your next project.</p>
    <MockField label="Full name" value="Your name" compact/><MockField label="Referral code (optional)" value="Enter a code if you have one" compact/>
    <MockField label="Email" value="you@example.com" compact/><MockField label="Password" value="At least 12 characters" compact/><MockField label="Confirm password" value="Enter it once more" compact/>
    <span className="guide-mock-button guide-mock-button-dark guide-mock-wide">Create account <b>-&gt;</b></span>
  </div>;

  if (screen === 'buyer-ready') return <div className="guide-screen-dashboard">
    <aside className="guide-dash-sidebar"><b>DRAWBAY</b><small>BUYER AREA</small><span className="active">Overview</span><span>Purchases</span><span>Downloads</span><span>Referrals</span><span>Profile</span></aside>
    <section className="guide-dash-main"><div className="guide-dash-bar">buyer / dashboard</div>
      <div className="guide-dash-notice"><span>Account created. Your referral code is <strong>DESIGN24</strong>.</span><u>View referral details</u></div>
      <h3>Buyer overview</h3><div className="guide-dash-stats"><span><small>Purchases</small><b>0</b></span><span><small>Wishlist</small><b>0</b></span><span><small>Cart</small><b>0</b></span></div>
      <span className="guide-mock-button guide-mock-button-dark guide-dash-browse">Browse plans <b>-&gt;</b></span>
    </section>
  </div>;

  if (screen === 'buyer-market') return <div className="guide-market-screen">
    <div className="guide-mock-eyebrow">THE DRAWBAY MARKETPLACE</div><h3>Find a plan with possibility.</h3><p>Architecture and design from independent studios.</p>
    <div className="guide-market-filters"><span>All projects</span><span>Residential</span><span>Interiors</span><span>Commercial</span></div>
    <div className="guide-market-cards"><div><i className="guide-house-art"/><b>Courtyard House</b><small>Residential / 3 bedrooms</small><strong>$48</strong></div><div><i className="guide-interior-art"/><b>Quiet Corner Studio</b><small>Interiors / Small spaces</small><strong>$32</strong></div></div>
  </div>;

  if (screen === 'buyer-project') return <div className="guide-project-screen">
    <div className="guide-project-image"><span>LIGHT / SPACE / HOME</span><i/></div>
    <div className="guide-project-info"><small>RESIDENTIAL / BY NORTH STUDIO</small><h3>Courtyard House</h3><p>A calm, light-filled home organized around a small garden.</p>
      <div className="guide-project-specs"><span>3 bedrooms</span><span>2 bathrooms</span><span>1 floor</span></div>
      <div className="guide-project-buy"><b>$48</b><span className="guide-mock-button guide-mock-button-dark">Add to cart <b>-&gt;</b></span></div>
      <small>INCLUDED: Floor plan PDF / Elevations / 3D views</small>
    </div>
  </div>;

  if (screen === 'buyer-downloads') return <div className="guide-download-screen">
    <div className="guide-dash-top"><b>DRAWBAY</b><span>Overview / Shop / Downloads</span><i>A</i></div>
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
    <aside className="guide-dash-sidebar"><b>DRAWBAY</b><small>SELLER AREA</small><span className="active">Overview</span><span>My projects</span><span>Upload project</span><span>Sales</span><span>Referrals</span></aside>
    <section className="guide-dash-main"><div className="guide-dash-bar">seller / dashboard</div>
      <div className="guide-dash-notice"><span>Account created. Your referral code is <strong>STUDIO24</strong>.</span><u>View referral details</u></div>
      <div className="guide-dash-review"><b>Your application is under review</b><span>Project uploads and publishing open after approval.</span></div>
      <h3>Seller dashboard</h3><div className="guide-dash-stats"><span><small>Gross sales</small><b>$0</b></span><span><small>Net earnings</small><b>$0</b></span></div>
    </section>
  </div>;
}

function GuideScreenshot({ screen, route, annotation, target }: Pick<Slide, 'screen' | 'route' | 'annotation' | 'target'>) {
  const [targetX, targetY] = target;
  const path = `M 86 13 C 86 34, ${Math.min(targetX + 20, 90)} ${targetY - 18}, ${targetX} ${targetY}`;
  return <figure className="account-guide-figure">
    <div className="account-guide-shot-label"><span>DRAWBAY / LIGHT MODE PREVIEW</span><span>{route}</span></div>
    <div className="account-guide-stage" role="img" aria-label={`Light mode screen preview. ${annotation}`}>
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
  const [musicOn, setMusicOn] = useState(false);
  const musicRef = useRef<{ context: AudioContext; timer: number; master: GainNode } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const slides = role === 'seller' ? sellerSlides : buyerSlides;
  const slide = role ? slides[index] : null;

  const stopMusic = () => {
    const track = musicRef.current;
    if (!track) { setMusicOn(false); return; }
    window.clearInterval(track.timer);
    const now = track.context.currentTime;
    track.master.gain.cancelScheduledValues(now);
    track.master.gain.setTargetAtTime(0.0001, now, 0.08);
    musicRef.current = null;
    setMusicOn(false);
    window.setTimeout(() => { void track.context.close(); }, 300);
  };

  const startMusic = async () => {
    if (musicRef.current || !window.AudioContext) return;
    let context: AudioContext | null = null;
    try {
      context = new window.AudioContext();
      await context.resume();
      const master = context.createGain();
      master.gain.value = 0.58;
      master.connect(context.destination);
      const chords = [[130.81, 164.81, 196, 261.63], [110, 146.83, 174.61, 220], [87.31, 130.81, 174.61, 220], [98, 146.83, 196, 246.94]];
      const melody = [[523.25, 587.33, 698.46, 587.33, 523.25, 440], [493.88, 587.33, 659.25, 587.33, 493.88, 392], [440, 523.25, 587.33, 523.25, 440, 349.23], [392, 493.88, 587.33, 493.88, 392, 329.63]];
      let bar = 0;
      const playBar = () => {
        const start = context.currentTime + 0.04;
        chords[bar % chords.length].forEach((frequency, voice) => {
          const oscillator = context.createOscillator(); const gain = context.createGain();
          oscillator.type = voice === 0 ? 'sine' : 'triangle'; oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.0001, start); gain.gain.exponentialRampToValueAtTime(0.018, start + 0.9); gain.gain.exponentialRampToValueAtTime(0.0001, start + 5.7);
          oscillator.connect(gain); gain.connect(master); oscillator.start(start); oscillator.stop(start + 5.85);
        });
        melody[bar % melody.length].forEach((frequency, note) => {
          const at = start + 0.2 + note * 0.86; const oscillator = context.createOscillator(); const gain = context.createGain();
          oscillator.type = 'sine'; oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(0.032, at + 0.035); gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.78);
          oscillator.connect(gain); gain.connect(master); oscillator.start(at); oscillator.stop(at + 0.82);
        });
        bar += 1;
      };
      playBar();
      const timer = window.setInterval(playBar, 6000);
      musicRef.current = { context, timer, master }; setMusicOn(true);
    } catch { if (context) void context.close(); setMusicOn(false); }
  };

  const toggleMusic = () => { if (musicRef.current) stopMusic(); else void startMusic(); };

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

  useEffect(() => () => {
    const track = musicRef.current;
    if (track) { window.clearInterval(track.timer); void track.context.close(); }
  }, []);

  const close = () => { stopMusic(); setOpen(false); };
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
    <button ref={triggerRef} className="home-guide-launch" type="button" onClick={() => { restart(); setOpen(true); void startMusic(); }} aria-haspopup="dialog">
      <span className="home-guide-orbit" aria-hidden="true">✳</span><span><small>NEW TO DRAWBAY?</small> Take the account tour</span><b aria-hidden="true">↗</b>
    </button>
    {open && <div className="account-guide-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <div ref={dialogRef} className="account-guide-dialog" role="dialog" aria-modal="true" aria-labelledby="account-guide-title" tabIndex={-1} onKeyDown={onDialogKeyDown}>
        <header className="account-guide-topbar">
          <div className="account-guide-brand"><span className="account-guide-brand-mark" aria-hidden="true">D</span><span><b>DRAWBAY FIELD GUIDE</b><small>A few clear steps to get you started</small></span></div>
          {role && <div className="account-guide-top-actions"><span className="account-guide-role-tag">{role === 'buyer' ? 'BUYER' : 'DESIGN STUDIO'}</span><button className="account-guide-change" type="button" onClick={restart}>Change path</button></div>}
          <button className="account-guide-music" type="button" onClick={toggleMusic} aria-pressed={musicOn} aria-label={musicOn ? 'Turn soundtrack off' : 'Turn soundtrack on'}><span aria-hidden="true">{musicOn ? '\u266b' : '\u266a'}</span><span className="account-guide-music-label">{musicOn ? 'Sound on' : 'Sound off'}</span></button>
          <button className="account-guide-close" type="button" onClick={close} aria-label="Close account guide">×</button>
        </header>

        {!role ? <main className="account-guide-intro" key="choose-path">
          <div className="account-guide-intro-copy"><span className="account-guide-kicker">A QUICK START / TWO WAYS IN</span><h2 id="account-guide-title">How will you make DrawBay yours?</h2><p>DrawBay is a marketplace for architectural plans and design files. Browse and buy work from independent studios, or apply to share your own designs.</p><div className="account-guide-intro-footer"><span>SCREEN-BY-SCREEN</span><i/><span>ABOUT 2 MINUTES</span></div></div>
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
