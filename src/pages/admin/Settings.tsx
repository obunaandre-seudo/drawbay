import { useEffect, useState } from 'react';
import { Field, toast } from '../../ui';
import * as api from '../../services/api';

export default function Settings(){
  const db=api.useDb();
  const [commission,setCommission]=useState(db.settings.commissionRate*100);
  const [uploadFee,setUploadFee]=useState(db.settings.uploadFee);
  const [rate,setRate]=useState(db.settings.ngnPerUsd===null?'':String(db.settings.ngnPerUsd));
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    setCommission(db.settings.commissionRate*100);
    setUploadFee(db.settings.uploadFee);
    setRate(db.settings.ngnPerUsd===null?'':String(db.settings.ngnPerUsd));
  },[db.settings.commissionRate,db.settings.uploadFee,db.settings.ngnPerUsd]);
  const save=async(event:React.FormEvent)=>{
    event.preventDefault();setBusy(true);setError('');
    try{
      await api.saveSettings({commissionRate:commission/100,uploadFee,ngnPerUsd:rate.trim()?Number(rate):null});
      toast('Marketplace and wallet settings saved');
    }catch(reason:any){setError(reason.message||'Could not save settings.');}
    finally{setBusy(false);}
  };
  return <div><h1>Marketplace settings</h1><form className="narrow" onSubmit={save}>
    <Field type="number" min={0} max={99} label="Commission rate (%)" value={commission} onChange={(event:any)=>setCommission(+event.target.value)}/>
    <Field type="number" min={0} label="Listing fee (NGN)" value={uploadFee} onChange={(event:any)=>setUploadFee(+event.target.value)}/>
    <Field type="number" min={0.0001} step="0.0001" label="Wallet conversion (NGN per USD)" value={rate} onChange={(event:any)=>setRate(event.target.value)} placeholder="Set before wallet use is enabled"/>
    <p>New referral credits and wallet purchases use this rate. Each checkout records the rate used. Leave it blank to pause wallet conversion and spending.</p>
    {error&&<p className="err" role="alert">{error}</p>}
    <button className="btn" disabled={busy}>{busy?'Saving…':'Save settings'}</button>
  </form></div>;
}
