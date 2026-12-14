import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import authRoutes from '../server/src/routes/auth.js';

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return `http://127.0.0.1:${server.address().port}`;
}

async function close(server) {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

test('the buyer login accepts buyers and admins, but admins cannot use another role', async t => {
  const users = [
    { id: 'admin-id', role: 'admin', name: 'Admin', email: 'admin@example.test', pass: 'hashed', verified: true, referral_code: null },
    { id: 'buyer-id', role: 'buyer', name: 'Buyer', email: 'buyer@example.test', pass: 'hashed', verified: true, referral_code: null },
    { id: 'seller-id', role: 'seller', name: 'Seller', email: 'seller@example.test', pass: 'hashed', verified: true, referral_code: null }
  ];
  const app = express();
  app.use(express.json());
  authRoutes(app, {
    query: async (_sql, [email]) => ({ rows: users.filter(user => user.email === email) }),
    check: (password, hashed) => password === 'correct-test-password' && hashed === 'hashed',
    sign: () => 'test-session',
    safeUser: user => ({ id: user.id, role: user.role, email: user.email })
  });
  const server = createServer(app);
  const origin = await listen(server);
  t.after(() => close(server));

  async function login(email, role) {
    return fetch(`${origin}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role, password: 'correct-test-password' })
    });
  }

  const adminThroughBuyerPage = await login('admin@example.test', 'buyer');
  assert.equal(adminThroughBuyerPage.status, 200);
  assert.equal((await adminThroughBuyerPage.json()).user.role, 'admin');
  assert.match(adminThroughBuyerPage.headers.get('set-cookie'), /drawbay_session=test-session/);

  assert.equal((await login('admin@example.test', 'admin')).status, 401);
  assert.equal((await login('admin@example.test', 'seller')).status, 401);
  assert.equal((await login('buyer@example.test', 'buyer')).status, 200);
  assert.equal((await login('seller@example.test', 'seller')).status, 200);
  assert.equal((await login('buyer@example.test', 'seller')).status, 401);
});
