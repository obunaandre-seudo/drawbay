import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Field, Logo } from '../ui';
import * as api from '../services/api';
import type { Role } from '../types';

const GOLDEN_COUNTRIES=['Nigeria','Ghana','Kenya','South Africa','USA','UK','Canada','India','Philippines','Cameroon','Uganda','Brazil'];
const FIRST_RUN_COUNTRY_TO_GOLDEN:Record<string,string>={NG:'Nigeria',GH:'Ghana',KE:'Kenya',ZA:'South Africa',US:'USA',GB:'UK',CA:'Canada',IN:'India',PH:'Philippines',CM:'Cameroon',UG:'Uganda',BR:'Brazil'};
function firstRunGoldenLocation(){
  try{
    const saved=JSON.parse(localStorage.getItem('gi:country-region')||'null');
    return {goldenCountry:FIRST_RUN_COUNTRY_TO_GOLDEN[String(saved?.country||'').toUpperCase()]||'',market:String(saved?.region||'').trim()};
  }catch{return {goldenCountry:'',market:''};}
}

export function AuthForm({role,mode}:{role:Role;mode:'sign-in'|'sign-up'|'forgot-password'|'reset-password'|'verify-email'}) {
  const nav=useNavigate(); const [params]=useSearchParams();
  const [v,setV]=useState<any>(()=>({email:params.get('email')||'',password:'',name:'',confirm:'',referralCode:params.get('ref')||'',joinGolden:true,...firstRunGoldenLocation()}));
  const [err,setErr]=useState<any>({}); const [busy,setBusy]=useState(false); const [done,setDone]=useState('');
  const set=(k:string)=>(e:any)=>setV({...v,[k]:e.target.value});
  const token=params.get('token')||'';
  useEffect(()=>{ if(mode==='verify-email'&&token){setBusy(true);api.verifyEmail(token).then((r:any)=>setDone(r.message)).catch((e:any)=>setErr({form:e.message})).finally(()=>setBusy(false));} },[mode,token]);
  const submit=async(e:any)=>{
    e.preventDefault(); const x:any={};
    if(mode!=='reset-password'&&!/^\S+@\S+\.\S+$/.test(v.email||''))x.email='Enter a valid email address';
    if(['sign-in','sign-up','reset-password'].includes(mode)&&(v.password||'').length<(mode==='sign-in'?1:12))x.password=mode==='sign-in'?'Enter your password':'Use at least 12 characters';
    if(['sign-up','reset-password'].includes(mode)&&v.password!==v.confirm)x.confirm='Passwords do not match';
    if(mode==='sign-up'&&(v.name||'').trim().length<2)x.name='Enter your full name';
    if(mode==='sign-up'&&role==='buyer'&&v.joinGolden){if(!v.goldenCountry)x.goldenCountry='Choose a Golden 100 country';if((v.market||'').trim().length<2)x.market='Enter your city, state, or market';}
    if(mode==='reset-password'&&!token)x.form='This reset link is missing or invalid';
    setErr(x);if(Object.keys(x).length)return;
    setBusy(true);
    try{
      if(mode==='sign-in'){const user=await api.signIn(role,v.email,v.password);const target=user.role==='admin'?'/admin/dashboard':params.get('returnTo')||`/${user.role}/dashboard`;nav(target.startsWith('/')&&!target.startsWith('//')?target:`/${user.role}/dashboard`,{replace:true});return;}
      if(mode==='sign-up'){
        const seat=v.joinGolden?{country:v.goldenCountry,market:v.market.trim()}:null;
        const r:any=await api.signUp(role as Exclude<Role,'admin'>,v.name,v.email,v.password,v.referralCode,seat);
        const target=role==='buyer'&&v.joinGolden?'/buyer/golden-100':`/${role}/dashboard`;
        nav(target,{replace:true,state:{accountCreated:true,referralCode:r.referralCode,goldenSeat:r.goldenSeat}});return;
      }
      if(mode==='forgot-password'){const r:any=await api.requestPasswordReset(v.email);setDone(r.message);return;}
      if(mode==='reset-password'){const r:any=await api.resetPassword(token,v.password);setDone(r.message);return;}
    }catch(error:any){setErr({form:error.message});}
    finally{setBusy(false);}
  };
  const title={ 'sign-in':'Sign in','sign-up':'Create account','forgot-password':'Reset your password','reset-password':'Choose a new password','verify-email':'Verify your email' }[mode];
  return <main className={`authbox ${mode==='sign-in'?'authbox-signin':''} ${role==='seller'&&mode==='sign-in'?'authbox-seller-signin':''}`}>
    {mode==='sign-in'&&<section className="auth-visual" aria-label="Guaranteed Impressions architectural design marketplace">
      <span className="auth-visual-kicker"><i/> GUARANTEED IMPRESSIONS / DESIGN MARKETPLACE</span>
      <div className="auth-plan" aria-hidden="true"><span/><span/><span/><span/><span/><i/><i/><i/><b/></div>
      <div className="auth-visual-copy"><small>GOOD IDEAS START HERE</small><h2>Give your next idea<br/><em>a place to begin.</em></h2><p>Thoughtful architectural plans from independent designers, ready for what comes next.</p></div>
      <div className="auth-visual-footer"><span>DESIGN WITH INTENTION</span><span>01 — 03</span></div>
    </section>}
    <div className="auth-content"><Link to="/"><Logo/></Link><span className="auth-eyebrow">{role==='buyer'&&mode==='sign-in'?'BUYER / ADMIN ACCOUNT':`${role.toUpperCase()} ACCOUNT`}</span><h1>{mode==='sign-in'?'Welcome back':`${role[0].toUpperCase()+role.slice(1)} · ${title}`}</h1>
    {mode==='sign-in'&&<p className="auth-intro">Sign in to continue to your Guaranteed Impressions account.</p>}
    {mode==='verify-email'?<div>{err.form&&<p className="err" role="alert">{err.form}</p>}{done?<><p className="ok" role="status">{done}</p><Link className="btn" to={`/${role}/sign-in`}>Continue to sign in</Link></>:busy?<p role="status">Verifying your link…</p>:<><p>Use the verification link we sent to your email address.</p><form onSubmit={async e=>{e.preventDefault();setBusy(true);try{const r:any=await api.resendVerification(v.email);setDone(r.message)}catch(ex:any){setErr({form:ex.message})}finally{setBusy(false)}}}><Field label="Email" type="email" value={v.email} onChange={set('email')}/><button className="btn" disabled={busy}>Resend verification email</button></form></>}</div>:
    <>{done?<p className="ok" role="status">{done}</p>:<form onSubmit={submit} noValidate>
      {mode==='sign-up'&&<Field label="Full name" autoComplete="name" value={v.name} onChange={set('name')} error={err.name}/>}
      {mode==='sign-up'&&role==='buyer'&&<section className="auth-golden-enrollment">
        <label className="auth-golden-toggle"><input type="checkbox" checked={!!v.joinGolden} onChange={e=>setV({...v,joinGolden:e.target.checked})}/><span><strong>Join the free Golden 100</strong><small>Get one allocated seat and a $1,550 USD design wallet when your account is created.</small></span></label>
        {v.joinGolden&&<div className="auth-golden-fields">
          <Field as="select" label="Golden seat country" value={v.goldenCountry} onChange={set('goldenCountry')} error={err.goldenCountry}><option value="">Choose your country</option>{GOLDEN_COUNTRIES.map(country=><option key={country} value={country}>{country}</option>)}</Field>
          <Field label="City, state, or market" autoComplete="address-level2" value={v.market} onChange={set('market')} error={err.market} placeholder="e.g. Lagos" maxLength={120}/>
          <small>Seats are free and allocated first come, first served. A full country’s allocation cannot accept another seat without Founder approval.</small>
        </div>}
      </section>}
      {mode==='sign-up'&&<Field label="Referral code (optional)" autoComplete="off" value={v.referralCode} onChange={set('referralCode')} maxLength={12}/>}
      {mode!=='reset-password'&&<Field label="Email" type="email" autoComplete="email" value={v.email} onChange={set('email')} error={err.email}/>}
      {['sign-in','sign-up','reset-password'].includes(mode)&&<Field label="Password" type="password" autoComplete={mode==='sign-in'?'current-password':'new-password'} value={v.password} onChange={set('password')} error={err.password}/>}
      {['sign-up','reset-password'].includes(mode)&&<Field label="Confirm password" type="password" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} error={err.confirm}/>}
      {err.form&&<p className="err" role="alert">{err.form}</p>}
      <button className="btn" disabled={busy}>{busy?'Please wait…':title}</button>
    </form>}</>}
    <p className="links">{mode!=='sign-in'&&mode!=='verify-email'&&<Link to={`/${role}/sign-in`}>Sign in</Link>} {role!=='admin'&&mode!=='sign-up'&&<Link to={`/${role}/sign-up`}>Create account</Link>} {role!=='admin'&&mode==='sign-in'&&<Link to={`/${role}/forgot-password`}>Forgot password?</Link>} {mode==='forgot-password'&&<Link to={`/${role}/reset-password`}>I have a reset link</Link>}</p></div>
  </main>;
}
