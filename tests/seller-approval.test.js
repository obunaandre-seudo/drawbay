import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import { createApprovedSellerGuard } from '../server/src/middleware.js';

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

test('seller tools remain locked until the application is approved', async t => {
  const applications = new Map([
    ['pending-id', 'pending'],
    ['approved-id', 'approved'],
    ['rejected-id', 'rejected']
  ]);
  const app = express();
  app.use((req, _res, next) => {
    req.user = { id: req.get('x-user-id') };
    next();
  });
  app.get('/seller-tools', createApprovedSellerGuard(async (_sql, [userId]) => ({
    rows: applications.has(userId) ? [{ application_status: applications.get(userId) }] : []
  })), (_req, res) => res.json({ available: true }));
  const server = createServer(app);
  const origin = await listen(server);
  t.after(() => close(server));

  for (const userId of ['pending-id', 'rejected-id', 'missing-id']) {
    const response = await fetch(`${origin}/seller-tools`, { headers: { 'x-user-id': userId } });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, 'seller_pending');
  }
  const approved = await fetch(`${origin}/seller-tools`, { headers: { 'x-user-id': 'approved-id' } });
  assert.equal(approved.status, 200);
  assert.deepEqual(await approved.json(), { available: true });
});
