import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import { S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import authRoutes from '../server/src/routes/auth.js';
import adminRoutes from '../server/src/routes/admin.js';
import { getObjectStorage } from '../server/src/object-storage.js';

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const bucket = 'drawbay-test';
const objects = new Map();
const savedProfiles = [];

function pdfBytes(size = 512) {
  const bytes = Buffer.alloc(size, 0x20);
  Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF').copy(bytes);
  return bytes;
}

function profileRow({ id, name, email, studio, key }) {
  return {
    id, name, email, created_at: new Date(), studio, bio: 'An architect focused on residential buildings and practical, lasting spaces.',
    location: 'Nairobi, Kenya', phone: '+254700000000', country: 'Kenya', city: 'Nairobi',
    professional_title: 'Architect', years_experience: 8, registration_body: 'Test Board',
    license_number: '', specializations: ['Residential'], portfolio_website: '', linkedin_url: '',
    portfolio_object_key: key, application_status: 'pending'
  };
}

function errorHandler(error, _req, res, _next) {
  const status = error.status || 500;
  res.status(status).json({ error: error.publicMessage || (status < 500 ? error.message : 'Server error') });
}

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return 'http://127.0.0.1:' + server.address().port;
}

async function close(server) {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

function createObjectServer() {
  return createServer(async (req, res) => {
    try {
      const segments = new URL(req.url, 'http://storage.local').pathname.split('/').filter(Boolean).map(decodeURIComponent);
      const key = segments.slice(1).join('/');
      if (req.method === 'PUT') {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        objects.set(key, { bytes: Buffer.concat(chunks), contentType: req.headers['content-type'] });
        res.writeHead(200, { ETag: '"drawbay-test-etag"' }).end();
        return;
      }
      const object = objects.get(key);
      if (!object) {
        res.writeHead(404, { 'Content-Length': '0' }).end();
        return;
      }
      if (req.method === 'HEAD') {
        res.writeHead(200, {
          'Content-Type': object.contentType,
          'Content-Length': String(object.bytes.length),
          ETag: '"drawbay-test-etag"'
        }).end();
        return;
      }
      if (req.method === 'GET') {
        const match = /^bytes=(\d+)-(\d*)$/.exec(String(req.headers.range || ''));
        let bytes = object.bytes;
        const headers = {
          'Content-Type': object.contentType,
          'Content-Length': String(bytes.length),
          ETag: '"drawbay-test-etag"'
        };
        if (match) {
          const start = Number(match[1]);
          const end = match[2] ? Math.min(Number(match[2]), bytes.length - 1) : bytes.length - 1;
          bytes = bytes.subarray(start, end + 1);
          headers['Content-Length'] = String(bytes.length);
          headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + object.bytes.length;
          res.writeHead(206, headers).end(bytes);
          return;
        }
        res.writeHead(200, headers).end(bytes);
        return;
      }
      res.writeHead(405, { 'Content-Length': '0' }).end();
    } catch {
      if (!res.headersSent) res.writeHead(500, { 'Content-Length': '0' }).end();
    }
  });
}

async function postJson(origin, path, body) {
  return fetch(origin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

function applicationFor(key, suffix) {
  return {
    firstName: 'Taylor',
    lastName: 'Architect',
    email: 'taylor.' + suffix + '@example.test',
    phone: '+254700000000',
    country: 'Kenya',
    city: 'Nairobi',
    professionalTitle: 'Architect',
    studio: 'Taylor Studio ' + suffix,
    yearsExperience: 8,
    registrationBody: 'Test Board',
    licenseNumber: '',
    specializations: ['Residential'],
    bio: 'I design thoughtful residential spaces with a focus on useful plans, natural light, and durable materials.',
    portfolioWebsite: '',
    linkedinUrl: '',
    portfolioObjectKey: key,
    password: 'safe-test-password-123',
    confirmPassword: 'safe-test-password-123',
    declarationAccuracy: true,
    declarationRights: true,
    agreedTerms: true
  };
}

test('portfolio PDF uploads, validation, database association, and existing access', async t => {
  objects.clear();
  savedProfiles.length = 0;
  const existingKey = 'seller-applications/00000000-0000-4000-8000-000000000002.pdf';
  const existingBytes = pdfBytes(2048);
  objects.set(existingKey, { bytes: existingBytes, contentType: 'application/pdf' });
  savedProfiles.push(profileRow({
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Existing Architect',
    email: 'existing@example.test',
    studio: 'Existing Studio',
    key: existingKey
  }));

  const objectServer = createObjectServer();
  const objectOrigin = await listen(objectServer);
  const storage = new S3Client({
    region: 'us-east-1',
    endpoint: objectOrigin,
    forcePathStyle: true,
    credentials: { accessKeyId: 'test-access', secretAccessKey: 'test-secret' }
  });
  const userIds = [];
  let createdUser;
  const authApp = express();
  authApp.use(express.json({ limit: '256kb' }));
  authRoutes(authApp, {
    getBucket: () => bucket,
    getStorage: () => storage,
    signStorageUrl: getSignedUrl,
    hash: () => 'test-hash',
    sign: () => 'test-session',
    safeUser: user => ({ id: user.id, role: user.role, email: user.email }),
    log: async () => {},
    transaction: async callback => callback({
      query: async (sql, values) => {
        if (sql.startsWith('SELECT id FROM users WHERE referral_code')) return { rows: [] };
        if (sql.startsWith('INSERT INTO users (role,name,email,pass,verified,referred_by_id)')) {
          const id = '10000000-0000-4000-8000-' + String(userIds.length + 1).padStart(12, '0');
          userIds.push(id);
          createdUser = { id, name: values[0], email: values[1] };
          return { rows: [{
            id, role: 'seller', name: values[0], email: values[1],
            verified: true, referral_code: 'TESTCODE1234'
          }] };
        }
        if (sql.includes('INSERT INTO seller_profiles')) {
          savedProfiles.push(profileRow({
            id: values[0],
            name: createdUser.name,
            email: createdUser.email,
            studio: values[2],
            key: values[15]
          }));
          return { rows: [] };
        }
        if (sql.includes('INSERT INTO notifications')) return { rows: [] };
        throw new Error('Unexpected test database query');
      }
    })
  });
  adminRoutes(authApp, {
    getBucket: () => bucket,
    getStorage: () => storage,
    signStorageUrl: getSignedUrl,
    adminGuard: (_req, _res, next) => next(),
    sellerApplicationsQuery: async () => ({ rows: savedProfiles })
  });
  authApp.use(errorHandler);
  const apiServer = createServer(authApp);
  const apiOrigin = await listen(apiServer);

  try {
    await t.test('accepts and saves a valid PDF against its seller profile', async () => {
      const bytes = pdfBytes(900);
      const response = await postJson(apiOrigin, '/api/auth/seller-application/portfolio-url', {
        name: 'portfolio.pdf', contentType: 'application/pdf', size: bytes.length
      });
      assert.equal(response.status, 200);
      const signed = await response.json();
      const put = await fetch(signed.url, { method: signed.method, headers: signed.headers, body: bytes });
      assert.equal(put.status, 200);
      const submitted = await postJson(apiOrigin, '/api/auth/seller-application', applicationFor(signed.key, 'valid'));
      assert.equal(submitted.status, 201);
      const saved = savedProfiles.find(profile => profile.email === 'taylor.valid@example.test');
      assert.ok(saved);
      assert.equal(saved.id, userIds[0]);
      assert.equal(saved.portfolio_object_key, signed.key);
      assert.equal(saved.application_status, 'pending');
      assert.deepEqual(objects.get(signed.key).bytes, bytes);
    });

    await t.test('accepts a PDF at the 10 MiB limit', async () => {
      const bytes = pdfBytes(MAX_PDF_BYTES);
      const response = await postJson(apiOrigin, '/api/auth/seller-application/portfolio-url', {
        name: 'near-limit.pdf', contentType: 'application/pdf', size: bytes.length
      });
      assert.equal(response.status, 200);
      const signed = await response.json();
      const put = await fetch(signed.url, { method: signed.method, headers: signed.headers, body: bytes });
      assert.equal(put.status, 200);
      const submitted = await postJson(apiOrigin, '/api/auth/seller-application', applicationFor(signed.key, 'limit'));
      assert.equal(submitted.status, 201);
      assert.equal(savedProfiles.find(profile => profile.portfolio_object_key === signed.key)?.id, userIds[1]);
      assert.equal(objects.get(signed.key).bytes.length, MAX_PDF_BYTES);
    });

    await t.test('rejects invalid file types with a clear message', async () => {
      for (const metadata of [
        { name: 'portfolio.png', contentType: 'image/png', size: 100 },
        { name: 'portfolio.pdf', contentType: 'application/octet-stream', size: 100 }
      ]) {
        const response = await postJson(apiOrigin, '/api/auth/seller-application/portfolio-url', metadata);
        assert.equal(response.status, 400);
        assert.match((await response.json()).error, /Choose a PDF file/);
      }
    });

    await t.test('rejects a PDF extension when the uploaded bytes are not PDF data', async () => {
      const bytes = Buffer.from('not a PDF document');
      const response = await postJson(apiOrigin, '/api/auth/seller-application/portfolio-url', {
        name: 'fake.pdf', contentType: 'application/pdf', size: bytes.length
      });
      assert.equal(response.status, 200);
      const signed = await response.json();
      const put = await fetch(signed.url, { method: signed.method, headers: signed.headers, body: bytes });
      assert.equal(put.status, 200);
      const countBefore = savedProfiles.length;
      const submitted = await postJson(apiOrigin, '/api/auth/seller-application', applicationFor(signed.key, 'invalid'));
      assert.equal(submitted.status, 400);
      assert.match((await submitted.json()).error, /not a valid PDF/);
      assert.equal(savedProfiles.length, countBefore);
    });

    await t.test('rejects files larger than 10 MiB', async () => {
      const response = await postJson(apiOrigin, '/api/auth/seller-application/portfolio-url', {
        name: 'too-large.pdf', contentType: 'application/pdf', size: MAX_PDF_BYTES + 1
      });
      assert.equal(response.status, 400);
      assert.match((await response.json()).error, /no larger than 10 MB/);
    });

    await t.test('signed admin links can view and download new and existing PDFs', async () => {
      const response = await fetch(apiOrigin + '/api/admin/seller-applications');
      assert.equal(response.status, 200);
      const rows = await response.json();
      const existing = rows.find(row => row.email === 'existing@example.test');
      const newlySaved = rows.find(row => row.email === 'taylor.valid@example.test');
      assert.ok(existing?.portfolioUrl);
      assert.ok(newlySaved?.portfolioUrl);
      const newKey = savedProfiles.find(profile => profile.email === 'taylor.valid@example.test').portfolio_object_key;
      for (const [url, expected] of [[existing.portfolioUrl, existingBytes], [newlySaved.portfolioUrl, objects.get(newKey).bytes]]) {
        const download = await fetch(url);
        assert.equal(download.status, 200);
        assert.equal(download.headers.get('content-type'), 'application/pdf');
        assert.deepEqual(Buffer.from(await download.arrayBuffer()), expected);
      }
    });

    await t.test('reports missing S3 configuration instead of a generic server error', async () => {
      const previousBucket = process.env.S3_BUCKET;
      delete process.env.S3_BUCKET;
      const missingApp = express();
      missingApp.use(express.json());
      authRoutes(missingApp, { getBucket: () => undefined, getStorage: getObjectStorage });
      missingApp.use(errorHandler);
      const missingServer = createServer(missingApp);
      const missingOrigin = await listen(missingServer);
      try {
        const response = await postJson(missingOrigin, '/api/auth/seller-application/portfolio-url', {
          name: 'portfolio.pdf', contentType: 'application/pdf', size: 100
        });
        assert.equal(response.status, 503);
        assert.match((await response.json()).error, /storage is not configured/i);
      } finally {
        if (previousBucket === undefined) delete process.env.S3_BUCKET;
        else process.env.S3_BUCKET = previousBucket;
        await close(missingServer);
      }
    });
  } finally {
    storage.destroy();
    await close(apiServer);
    await close(objectServer);
  }
});

function rowEmail(email) {
  return email;
}