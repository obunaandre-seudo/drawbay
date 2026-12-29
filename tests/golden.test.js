import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import goldenRoutes from '../server/src/routes/golden.js';

async function listen(server) {
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return `http://127.0.0.1:${server.address().port}`;
}
async function close(server) { if(server?.listening) await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())); }
function makeApp(overrides={}) {
  const app=express();
  app.use(express.json());
  app.use((req,_res,next)=>{req.user={id:'member-current',email:'member@example.test'};next();});
  goldenRoutes(app,{memberGuard:(_req,_res,next)=>next(),adminGuard:(_req,_res,next)=>next(),...overrides});
  return app;
}

test('Golden member response is scoped to the authenticated account and wallet credits are USD', async t=>{
  const calls=[];
  const query=async(sql,values)=>{
    calls.push({sql,values});
    if(sql.includes('FROM golden_seats s JOIN users'))return {rows:[{seat_no:3,country:'Kenya',market:'Nairobi',phone:'',member_status:'active',guardian_name:'',guardian_contact:'',joined_at:'2026-12-29',name:'Golden Member',email:'member@example.test',referral_code:'A1BC23DE45F6',photo_object_key:null}]};
    if(sql.includes('GROUP BY entry_type,currency,status'))return {rows:[{entry_type:'base',currency:'USD',status:'available',amount:'1550'},{entry_type:'referral_5',currency:'USD',status:'available',amount:'5'}]};
    if(sql.includes('wallet_history ORDER BY'))return {rows:[]};
    if(sql.includes('FROM golden_wallet_entries e JOIN orders'))return {rows:[]};
    if(sql.includes('AS account_usd'))return {rows:[{account_usd:0,golden_usd:1555}]};
    throw new Error(`Unexpected query: ${sql}`);
  };
  const server=createServer(makeApp({query}));const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/golden/me`);
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.seat.label,'Golden 003');
  assert.equal(body.baseValue.currency,'USD');
  assert.equal(body.totals[1].currency,'USD');
  assert.equal(body.wallet.availableUsd,1555);
  assert.equal(calls[0].values[0],'member-current');
  assert.ok(calls.slice(1).every(call=>call.values?.[0]===3));
});

test('Golden member wallet endpoint requires a signed-in member',async t=>{
  const app=express();goldenRoutes(app,{query:async()=>({rows:[]})});
  const server=createServer(app);const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/golden/me`);
  assert.equal(response.status,401);
});

test('Golden seat claim refuses a full country allocation', async t=>{
  const clientCalls=[];
  const transaction=fn=>fn({query:async(sql,values)=>{
    clientCalls.push({sql,values});
    if(sql.includes('SELECT id,name,role,verified FROM users'))return {rows:[{id:'member-current',name:'Verified Member',role:'buyer',verified:true}]};
    if(sql.includes('SELECT seat_no FROM golden_seats WHERE current_user_id'))return {rows:[]};
    if(sql.includes('SELECT total FROM golden_country_allocations'))return {rows:[{total:10}]};
    if(sql.includes('SELECT count(*)::int AS count FROM golden_seats WHERE country'))return {rows:[{count:10}]};
    return {rows:[]};
  }});
  const server=createServer(makeApp({transaction}));const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/golden/claim`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({country:'Ghana',market:'Accra',status:'active'})});
  assert.equal(response.status,409);
  assert.match((await response.json()).error,/allocation is full/i);
  assert.equal(clientCalls.some(call=>call.sql.includes('INSERT INTO golden_seats')),false);
});

test('Golden seat claim stores the selected country and immediately adds a non-cash USD base wallet',async t=>{
  const calls=[];
  const transaction=fn=>fn({query:async(sql,values)=>{
    calls.push({sql,values});
    if(sql.includes('SELECT id,name,role,verified FROM users'))return {rows:[{id:'member-current',name:'Verified Member',role:'buyer',verified:true}]};
    if(sql.includes('SELECT seat_no FROM golden_seats WHERE current_user_id'))return {rows:[]};
    if(sql.includes('SELECT total FROM golden_country_allocations'))return {rows:[{total:10}]};
    if(sql.includes('SELECT count(*)::int AS count FROM golden_seats WHERE country'))return {rows:[{count:2}]};
    if(sql.includes('SELECT COALESCE(max(seat_no)'))return {rows:[{last:6}]};
    if(sql.includes('INSERT INTO golden_seats'))return {rows:[{seat_no:7,country:values[2],market:values[3]}]};
    return {rows:[]};
  }});
  const server=createServer(makeApp({transaction}));const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/golden/claim`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({country:'Ghana',market:'Accra',status:'active'})});
  assert.equal(response.status,201);
  const body=await response.json();
  assert.equal(body.seat.country,'Ghana');
  assert.equal(body.seat.market,'Accra');
  const wallet=calls.find(call=>call.sql.includes("VALUES($1,'base',$2,'USD','available'"));
  assert.deepEqual(wallet.values,[7,1550]);
});

test('Golden seat reassignment changes the holder without changing wallet entries', async t=>{
  const clientCalls=[];
  const transaction=fn=>fn({query:async(sql,values)=>{
    clientCalls.push({sql,values});
    if(sql.includes('SELECT * FROM golden_seats'))return {rows:[{seat_no:7,current_user_id:'prior-holder',country:'Nigeria',market:'Lagos'}]};
    if(sql.includes('SELECT id,name,email,role,verified FROM users'))return {rows:[{id:'new-holder',name:'New Holder',email:'new@example.test',role:'buyer',verified:true}]};
    if(sql.includes('SELECT seat_no FROM golden_seats WHERE current_user_id'))return {rows:[]};
    if(sql.includes('UPDATE golden_seats SET current_user_id'))return {rows:[{seat_no:7,country:'Nigeria',market:'Lagos'}]};
    return {rows:[]};
  }});
  const server=createServer(makeApp({transaction}));const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/admin/golden-100/7/reassign`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({email:'new@example.test',reason:'Approved member transfer'})});
  assert.equal(response.status,200);
  assert.equal((await response.json()).seat.label,'Golden 007');
  assert.equal(clientCalls.some(call=>/INSERT INTO golden_wallet_entries|UPDATE golden_wallet_entries/i.test(call.sql)),false);
  assert.ok(clientCalls.some(call=>call.sql.includes('INSERT INTO audit')));
});

test('Golden admin endpoints use the existing admin role and do not need a separate allowlist',async t=>{
  const app=express();app.use(express.json());goldenRoutes(app,{query:async()=>({rows:[]})});
  const server=createServer(app);const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/admin/golden-100`);
  assert.equal(response.status,401);
  assert.match((await response.json()).error,/Sign in required/);
});

test('Golden admin counts member accounts, seat assignments, and base wallet ledger entries separately',async t=>{
  const query=async sql=>{
    if(sql.includes('FROM golden_country_allocations'))return {rows:[{country:'Nigeria',total:25,filled:1}]};
    if(sql.includes('FROM golden_seats s JOIN users'))return {rows:[{seat_no:1,name:'Nigerian Member',email:'member@example.test',country:'Nigeria',market:'Lagos',referral_5:0,golden_2_5:0}]};
    if(sql.includes('AS referral_5_paid'))return {rows:[{referral_5_paid:0,golden_2_5_unlocked:0,escrow_pending:0}]};
    if(sql.includes('AS member_accounts'))return {rows:[{member_accounts:42,wallets_created:1,wallet_value_issued:1550}]};
    if(sql.includes('SELECT ngn_per_usd'))return {rows:[{ngn_per_usd:1500}]};
    throw new Error(`Unexpected query: ${sql}`);
  };
  const app=express();app.use(express.json());app.use((req,_res,next)=>{req.user={id:'admin',email:'admin@example.test'};next();});
  goldenRoutes(app,{query,adminGuard:(_req,_res,next)=>next()});
  const server=createServer(app);const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/admin/golden-100`);
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.filled,1);
  assert.equal(body.totalMemberAccounts,42);
  assert.equal(body.totalWalletsCreated,1);
  assert.equal(body.walletValueIssuedUsd,1550);
  assert.equal(body.totalValueUsd,155000);
});

test('Founder can move unfilled country allocation only into a full market and the total stays fixed',async t=>{
  const before=process.env.GOLDEN_FOUNDER_EMAIL;process.env.GOLDEN_FOUNDER_EMAIL='member@example.test';
  t.after(()=>{if(before===undefined)delete process.env.GOLDEN_FOUNDER_EMAIL;else process.env.GOLDEN_FOUNDER_EMAIL=before;});
  const clientCalls=[];
  const transaction=fn=>fn({query:async(sql,values)=>{
    clientCalls.push({sql,values});
    if(sql.includes('SELECT country,total FROM golden_country_allocations'))return {rows:[{country:'Canada',total:5},{country:'Nigeria',total:25}]};
    if(sql.includes('SELECT country,count(*)::int AS filled FROM golden_seats'))return {rows:[{country:'Canada',filled:2},{country:'Nigeria',filled:25}]};
    return {rows:[]};
  }});
  const server=createServer(makeApp({transaction}));const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/admin/golden-100/allocation`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({fromCountry:'Canada',toCountry:'Nigeria',slots:1,reason:'Founder approved Nigeria market demand'})});
  assert.equal(response.status,200);
  assert.equal((await response.json()).slots,1);
  const update=clientCalls.find(call=>call.sql.includes('UPDATE golden_country_allocations'));
  assert.ok(update);
  assert.equal(update.values[2],1);
  assert.ok(clientCalls.some(call=>call.sql.includes('INSERT INTO audit')));
});
