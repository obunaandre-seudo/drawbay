import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import authRoutes from '../server/src/routes/auth.js';

async function listen(server) {
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return `http://127.0.0.1:${server.address().port}`;
}
async function close(server) { if(server?.listening) await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())); }

function makeApp({filled=0}={}) {
  const calls=[];
  const transaction=fn=>fn({query:async(sql,values)=>{
    calls.push({sql,values});
    if(sql.includes('INSERT INTO users'))return {rows:[{id:'new-member',role:'buyer',name:'New Member',email:'new@example.test',verified:true,referral_code:'NEWCODE12345'}]};
    if(sql.includes('SELECT total FROM golden_country_allocations'))return {rows:[{total:25}]};
    if(sql.includes('SELECT count(*)::int AS count FROM golden_seats WHERE country'))return {rows:[{count:filled}]};
    if(sql.includes('SELECT COALESCE(max(seat_no)'))return {rows:[{last:filled}]};
    if(sql.includes('INSERT INTO golden_seats'))return {rows:[{seat_no:filled+1,country:values[2],market:values[3]}]};
    return {rows:[]};
  }});
  const app=express();app.use(express.json());
  authRoutes(app,{transaction,hash:()=> 'hashed',sign:()=> 'session-token',safeUser:user=>user,log:async()=>{}});
  return {app,calls};
}

test('buyer signup atomically assigns a Golden seat and credits the USD base wallet',async t=>{
  const {app,calls}=makeApp({filled:4});
  const server=createServer(app);const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
    role:'buyer',name:'New Member',email:'new@example.test',password:'long-secure-password',goldenSeat:{country:'Nigeria',market:'Lagos'}
  })});
  assert.equal(response.status,201);
  const body=await response.json();
  assert.equal(body.goldenSeat.status,'assigned');
  assert.equal(body.goldenSeat.label,'Golden 005');
  assert.equal(body.goldenSeat.country,'Nigeria');
  const wallet=calls.find(call=>call.sql.includes("VALUES($1,'base',$2,'USD','available'"));
  assert.deepEqual(wallet.values,[5,1550]);
  assert.equal(calls.some(call=>call.sql.includes('INSERT INTO golden_seats')),true);
});

test('buyer account still registers when the selected Golden country allocation is full',async t=>{
  const {app,calls}=makeApp({filled:25});
  const server=createServer(app);const origin=await listen(server);t.after(()=>close(server));
  const response=await fetch(`${origin}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
    role:'buyer',name:'New Member',email:'new@example.test',password:'long-secure-password',goldenSeat:{country:'Nigeria',market:'Lagos'}
  })});
  assert.equal(response.status,201);
  const body=await response.json();
  assert.equal(body.user.id,'new-member');
  assert.equal(body.goldenSeat.status,'full');
  assert.equal(calls.some(call=>call.sql.includes('INSERT INTO golden_seats')),false);
  assert.equal(calls.some(call=>call.sql.includes("VALUES($1,'base',$2,'USD','available'")),false);
});
