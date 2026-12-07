import test from 'node:test';
import assert from 'node:assert/strict';
import { seedAdmin } from '../server/src/bootstrap.js';

test('seeds an admin and refreshes its password from deployment configuration', async () => {
  let call;
  const messages = [];
  await seedAdmin({
    env: { ADMIN_EMAIL: '  ADMIN@example.test ', ADMIN_PASSWORD: 'a-secure-test-password', ADMIN_NAME: 'Admin', NODE_ENV: 'production' },
    execute: async (...args) => { call = args; return { rows: [{ id: 'admin-id' }] }; },
    hashPassword: password => `hashed:${password}`,
    logger: { info: message => messages.push(message), warn: message => messages.push(message) }
  });

  assert.match(call[0], /ON CONFLICT \(email\) DO UPDATE/);
  assert.match(call[0], /WHERE users\.role='admin'/);
  assert.deepEqual(call[1], ['Admin', 'admin@example.test', 'hashed:a-secure-test-password']);
  assert.deepEqual(messages, []);
});

test('does not overwrite a non-admin account that uses the configured email', async () => {
  await assert.rejects(seedAdmin({
    env: { ADMIN_EMAIL: 'buyer@example.test', ADMIN_PASSWORD: 'a-secure-test-password' },
    execute: async () => ({ rows: [] }),
    hashPassword: password => `hashed:${password}`,
    logger: { info() {}, warn() {} }
  }), /already used by a non-admin account/);
});

test('does not attempt to seed when the password is too short', async () => {
  let called = false;
  let warning = '';
  await seedAdmin({
    env: { ADMIN_EMAIL: 'admin@example.test', ADMIN_PASSWORD: 'short' },
    execute: async () => { called = true; return { rows: [] }; },
    logger: { info() {}, warn: message => { warning = message; } }
  });
  assert.equal(called, false);
  assert.match(warning, /at least 12 characters/);
});
