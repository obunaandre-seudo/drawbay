import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import adminRoutes from '../server/src/routes/admin.js';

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

test('admin dashboard stats use payment minor units and include pending seller applications', async t => {
  let executedSql = '';
  const app = express();
  adminRoutes(app, {
    adminGuard: (_req, _res, next) => next(),
    statsQuery: async sql => {
      executedSql = sql;
      return { rows: [{
        users: 4, buyers: 2, sellers: 2, published: 1, pendingReviews: 0, pending: 0,
        pendingSellerApplications: 1, sales: '0', uploadFeeRevenue: '25', uploadRevenue: '25',
        pendingPayouts: '0', commissions: '0'
      }] };
    }
  });
  const server = createServer(app);
  const origin = await listen(server);
  t.after(() => close(server));

  const response = await fetch(`${origin}/api/admin/stats`);
  assert.equal(response.status, 200);
  const stats = await response.json();
  assert.equal(stats.uploadRevenue, 25);
  assert.equal(stats.pendingSellerApplications, 1);
  assert.match(executedSql, /sum\(amount_minor\),0\)\s*\/\s*100\.0/i);
  assert.match(executedSql, /seller_profiles WHERE application_status='pending'/i);
  assert.doesNotMatch(executedSql, /sum\(amount\),0\) FROM payments/i);
});
