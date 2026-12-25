import { useState, type FormEvent } from 'react';

const COUNTRY_CODES = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK'.split(' ');
const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
const COUNTRIES = COUNTRY_CODES.map(code => ({ code, name: code === 'XK' ? 'Kosovo' : displayNames.of(code) || code }))
  .sort((a, b) => a.name.localeCompare(b.name));

const REGION_SUGGESTIONS: Record<string, string[]> = {
  US: 'Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming,District of Columbia'.split(','),
  CA: 'Alberta,British Columbia,Manitoba,New Brunswick,Newfoundland and Labrador,Northwest Territories,Nova Scotia,Nunavut,Ontario,Prince Edward Island,Quebec,Saskatchewan,Yukon'.split(','),
  AU: 'Australian Capital Territory,New South Wales,Northern Territory,Queensland,South Australia,Tasmania,Victoria,Western Australia'.split(','),
  NZ: 'Auckland,Bay of Plenty,Canterbury,Gisborne,Hawke’s Bay,Manawatū-Whanganui,Marlborough,Nelson,Northland,Otago,Southland,Taranaki,Tasman,Waikato,Wellington,West Coast'.split(','),
  GB: 'East Midlands,East of England,London,North East,North West,Northern Ireland,Scotland,South East,South West,Wales,West Midlands,Yorkshire and the Humber'.split(',')
};

export type FirstRunPhase = 'welcome' | 'loading' | 'region';

function BrandMark() {
  return <div className="first-run-brand"><img src="/ves.png" alt=""/><span>GUARANTEED<br/>IMPRESSIONS</span></div>;
}

function MovingText({ text }: { text: string }) {
  return <span className="first-run-letters" aria-hidden="true">{Array.from(text).map((letter, index) =>
    <span key={`${letter}-${index}`} style={{ animationDelay: `${index * 42}ms` }}>{letter === ' ' ? '\u00a0' : letter}</span>
  )}</span>;
}

export default function FirstRun({ phase, onComplete }: { phase: FirstRunPhase; onComplete: (country: string, region: string) => void }) {
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [error, setError] = useState('');
  const regions = country ? REGION_SUGGESTIONS[country] || [] : [];

  if (phase === 'welcome') return <main className="first-run-shell first-run-welcome">
    <div className="first-run-glow first-run-glow-one" aria-hidden="true"/><div className="first-run-glow first-run-glow-two" aria-hidden="true"/>
    <div className="first-run-orbit first-run-orbit-one" aria-hidden="true"/><div className="first-run-orbit first-run-orbit-two" aria-hidden="true"/>
    <section className="first-run-welcome-card" aria-live="polite">
      <BrandMark/>
      <p className="first-run-eyebrow">A brighter place for your next idea</p>
      <h1 aria-label="Welcome to Guaranteed Impressions"><span className="first-run-title-line"><MovingText text="Welcome to"/></span><span className="first-run-title-line first-run-title-accent"><MovingText text="Guaranteed"/></span><span className="first-run-title-line first-run-title-accent"><MovingText text="Impressions"/></span></h1>
      <p className="first-run-subtitle">Discover thoughtful plans and people who bring good ideas to life.</p>
      <div className="first-run-sparkle" aria-hidden="true"><i/><i/><i/><i/><i/></div>
      <div className="first-run-welcome-progress" aria-hidden="true"><span/></div>
    </section>
    <footer className="first-run-welcome-footer"><span>DESIGN WITH INTENTION</span><span>YOUR NEXT CHAPTER STARTS HERE</span></footer>
  </main>;

  if (phase === 'loading') return <main className="first-run-shell first-run-loading" role="status" aria-live="polite" aria-busy="true">
    <div className="first-run-glow first-run-glow-one" aria-hidden="true"/><div className="first-run-glow first-run-glow-two" aria-hidden="true"/>
    <div className="first-run-loader-card"><BrandMark/><div className="first-run-spinner" aria-hidden="true"/><p className="first-run-eyebrow">Making room for what’s next</p><h1>Preparing your<br/><em>experience.</em></h1><span className="first-run-loading-dots" aria-hidden="true"><i/><i/><i/></span></div>
    <footer className="first-run-welcome-footer"><span>DESIGN WITH INTENTION</span><span>GUARANTEED IMPRESSIONS</span></footer>
  </main>;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!country || region.trim().length < 2) { setError('Choose a country and enter your region to continue.'); return; }
    onComplete(country, region.trim());
  };

  return <main className="first-run-shell first-run-region-page">
    <div className="first-run-region-ambient" aria-hidden="true"/>
    <header className="first-run-region-top"><BrandMark/><span>PERSONALIZE YOUR EXPERIENCE</span></header>
    <div className="first-run-region-layout">
      <section className="first-run-region-intro">
        <p className="first-run-eyebrow">One last detail</p>
        <h1>Make it feel<br/><em>closer to home.</em></h1>
        <p>Choose your country and region so we can tailor your marketplace experience and show you the right details.</p>
        <div className="first-run-globe" aria-hidden="true"><span/><i/><b/><small/></div>
        <div className="first-run-region-note"><span className="first-run-note-icon" aria-hidden="true">✦</span><span><b>Your details stay yours.</b><small>Your location choice is saved on this device.</small></span></div>
      </section>
      <section className="first-run-region-card">
        <div className="first-run-step-indicator"><span>01</span><i/><span>YOUR REGION</span></div>
        <h2>Where are you based?</h2>
        <p className="first-run-card-copy">Pick your country, then add your state, province, or area.</p>
        <form onSubmit={submit}>
          <label className="first-run-field"><span>Country or region</span><span className="first-run-select-wrap"><select value={country} onChange={event => { setCountry(event.target.value); setRegion(''); setError(''); }} required>
            <option value="" disabled>Select your country</option>{COUNTRIES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5"/></svg></span></label>
          <label className="first-run-field"><span>State, province, or region</span><input list="first-run-region-options" value={region} onChange={event => { setRegion(event.target.value); setError(''); }} placeholder={country ? 'Choose or type your region' : 'Select a country first'} required minLength={2} maxLength={100} disabled={!country}/>
            <datalist id="first-run-region-options">{regions.map(item => <option key={item} value={item}/>)}</datalist>
          </label>
          {error && <p className="first-run-form-error" role="alert">{error}</p>}
          <button className="first-run-submit" type="submit" disabled={!country}>Continue <span aria-hidden="true">↗</span></button>
        </form>
        <p className="first-run-secure-note"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 9V6a5 5 0 0 1 10 0v3M4 9h12v9H4z"/></svg> Your selection is saved on this device.</p>
      </section>
    </div>
    <footer className="first-run-region-footer"><span>GUARANTEED IMPRESSIONS</span><span>MADE FOR THE WAY YOU BUILD</span></footer>
  </main>;
}
