import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import { S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import authRoutes from '../server/src/routes/auth.js';
import adminRoutes from '../server/src/routes/admin.js';

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const CHUNK_BYTES = 1024 * 1024;
const bucket = 'drawbay-test';
const objects = new Map();
const uploads = new Map();
const chunks = new Map();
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

function createDatabase() {
  const query = async (sql, values = []) => {
    if (sql.startsWith('DELETE FROM portfolio_pdf_uploads')) return { rows: [] };
    if (sql.startsWith('INSERT INTO portfolio_pdf_uploads')) {
      const [id, file_name, file_size] = values;
      uploads.set(id, { id, file_name, file_size, attached_at: null });
      return { rows: [] };
    }
    if (sql.startsWith('SELECT file_size,attached_at FROM portfolio_pdf_uploads')) {
      const upload = uploads.get(values[0]);
      return { rows: upload ? [{ file_size: upload.file_size, attached_at: upload.attached_at }] : [] };
    }
    if (sql.startsWith('SELECT id,file_size,attached_at FROM portfolio_pdf_uploads')) {
      const upload = uploads.get(values[0]);
      return { rows: upload ? [{ ...upload }] : [] };
    }
    if (sql.startsWith('INSERT INTO portfolio_pdf_chunks')) {
      const [uploadId, chunkNumber, data] = values;
      let parts = chunks.get(uploadId);
      if (!parts) { parts = new Map(); chunks.set(uploadId, parts); }
      if (parts.has(chunkNumber)) return { rows: [] };
      parts.set(chunkNumber, Buffer.from(data));
      return { rows: [{ chunk_number: chunkNumber }] };
    }
    if (sql.startsWith('SELECT data FROM portfolio_pdf_chunks WHERE upload_id=$1 AND chunk_number=$2')) {
      const data = chunks.get(values[0])?.get(values[1]);
      return { rows: data ? [{ data }] : [] };
    }
    if (sql.startsWith('SELECT chunk_number,data FROM portfolio_pdf_chunks')) {
      const parts = chunks.get(values[0]) || new Map();
      let entries = [...parts.entries()].sort((a, b) => a[0] - b[0]);
      if (sql.includes('BETWEEN')) entries = entries.filter(([number]) => number >= values[1] && number <= values[2]);
      return { rows: entries.map(([chunk_number, data]) => ({ chunk_number, data })) };
    }
    if (sql.startsWith('SELECT u.id,u.file_size FROM seller_profiles')) {
      const profile = savedProfiles.find(row => row.id === values[0]);
      const match = /^dbportfolio:([0-9a-f-]{36})$/i.exec(profile?.portfolio_object_key || '');
      const upload = match ? uploads.get(match[1]) : null;
      return { rows: upload ? [{ id: upload.id, file_size: upload.file_size }] : [] };
    }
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
    if (sql.startsWith('UPDATE portfolio_pdf_uploads SET attached_at=now()')) {
      const upload = uploads.get(values[0]);
      if (upload) upload.attached_at = new Date();
      return { rows: [] };
    }
    if (sql.startsWith('INSERT INTO notifications') || sql.startsWith('INSERT INTO audit')) return { rows: [] };
    throw new Error('Unexpected test database query: ' + sql);
  };
  return { query, transaction: callback => callback({ query }) };
}

let userIds = [];
let createdUser;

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
        const requestChunks = [];
        for await (const chunk of req) requestChunks.push(chunk);
        objects.set(key, { bytes: Buffer.concat(requestChunks), contentType: req.headers['content-type'] });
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

async function uploadPdf(origin, bytes, name = 'portfolio.pdf') {
  const response = await postJson(origin, '/api/auth/seller-application/portfolio-url', {
    name, contentType: 'application/pdf', size: bytes.length
  });
  if (!response.ok) return { response };
  const upload = await response.json();
  const firstLength = Math.min(bytes.length, upload.chunkSize);
  const firstChunk = await fetch(origin + '/api/auth/seller-application/portfolio/' + upload.uploadId + '/chunks/0', {
    method: 'PUT',
    headers: upload.headers,
    body: bytes.subarray(0, firstLength)
  });
  assert.equal(firstChunk.status, 204);
  if (bytes.length <= upload.chunkSize) return { upload, firstChunk };
  for (let offset = upload.chunkSize, index = 1; offset < bytes.length; offset += upload.chunkSize, index++) {
    const chunkResponse = await fetch(origin + '/api/auth/seller-application/portfolio/' + upload.uploadId + '/chunks/' + index, {
      method: 'PUT',
      headers: upload.headers,
      body: bytes.subarray(offset, Math.min(bytes.length, offset + upload.chunkSize))
    });
    assert.equal(chunkResponse.status, 204);
  }
  return { upload, firstChunk };
}

test('portfolio PDF uploads, database association, and private access', async t => {
  objects.clear();
  uploads.clear();
  chunks.clear();
  savedProfiles.length = 0;
  userIds = [];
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
  const database = createDatabase();
  const authApp = express();
  authApp.use(express.json({ limit: '256kb' }));
  authRoutes(authApp, {
    getBucket: () => bucket,
    getStorage: () => storage,
    signStorageUrl: getSignedUrl,
    query: database.query,
    transaction: database.transaction,
    hash: () => 'test-hash',
    sign: () => 'test-session',
    safeUser: user => ({ id: user.id, role: user.role, email: user.email }),
    log: async () => {}
  });
  adminRoutes(authApp, {
    getBucket: () => bucket,
    getStorage: () => storage,
    signStorageUrl: getSignedUrl,
    adminGuard: (_req, _res, next) => next(),
    sellerApplicationsQuery: async () => ({ rows: savedProfiles }),
    sellerPortfolioQuery: database.query
  });
  authApp.use(errorHandler);
  const apiServer = createServer(authApp);
  const apiOrigin = await listen(apiServer);

  try {
    await t.test('accepts a valid PDF, stores chunks, and associates it with the new seller', async () => {
      const bytes = pdfBytes(900);
      const { upload } = await uploadPdf(apiOrigin, bytes);
      const submitted = await postJson(apiOrigin, '/api/auth/seller-application', applicationFor(upload.key, 'valid'));
      assert.equal(submitted.status, 201);
      const saved = savedProfiles.find(profile => profile.email === 'taylor.valid@example.test');
      assert.ok(saved);
      assert.equal(saved.id, userIds[0]);
      assert.equal(saved.portfolio_object_key, upload.key);
      assert.equal(saved.application_status, 'pending');
      assert.ok(uploads.get(upload.uploadId).attached_at);
      assert.deepEqual(Buffer.concat([...chunks.get(upload.uploadId).values()]), bytes);
    });

    await t.test('accepts and stores a PDF at the 10 MiB limit', async () => {
      const bytes = pdfBytes(MAX_PDF_BYTES);
      const { upload } = await uploadPdf(apiOrigin, bytes, 'near-limit.pdf');
      const submitted = await postJson(apiOrigin, '/api/auth/seller-application', applicationFor(upload.key, 'limit'));
      assert.equal(submitted.status, 201);
      assert.equal(savedProfiles.find(profile => profile.portfolio_object_key === upload.key)?.id, userIds[1]);
      assert.equal(Buffer.concat([...chunks.get(upload.uploadId).values()]).length, MAX_PDF_BYTES);
      const applications = await fetch(apiOrigin + '/api/admin/seller-applications');
      const rows = await applications.json();
      const saved = rows.find(row => row.email === 'taylor.limit@example.test');
      assert.ok(saved?.portfolioUrl);
      const ranges = [];
      for (let start = 0; start < bytes.length; start += CHUNK_BYTES) {
        const end = Math.min(bytes.length - 1, start + CHUNK_BYTES - 1);
        const response = await fetch(apiOrigin + saved.portfolioUrl, { headers: { Range: 'bytes=' + start + '-' + end } });
        assert.equal(response.status, 206);
        assert.equal(response.headers.get('content-range'), 'bytes ' + start + '-' + end + '/' + bytes.length);
        ranges.push(Buffer.from(await response.arrayBuffer()));
      }
      assert.deepEqual(Buffer.concat(ranges), bytes);
    });

    await t.test('rejects invalid type metadata and oversized files', async () => {
      for (const metadata of [
        { name: 'portfolio.png', contentType: 'image/png', size: 100 },
        { name: 'portfolio.pdf', contentType: 'application/octet-stream', size: 100 },
        { name: 'too-large.pdf', contentType: 'application/pdf', size: MAX_PDF_BYTES + 1 }
      ]) {
        const response = await postJson(apiOrigin, '/api/auth/seller-application/portfolio-url', metadata);
        assert.equal(response.status, 400);
        assert.match((await response.json()).error, /Choose a PDF file no larger than 10 MB/);
      }
    });

    await t.test('rejects malformed bytes and incomplete chunk uploads', async () => {
      const invalidBytes = Buffer.from('not a PDF document');
      const { upload: invalidUpload } = await uploadPdf(apiOrigin, invalidBytes, 'fake.pdf');
      const countBefore = savedProfiles.length;
      const invalid = await postJson(apiOrigin, '/api/auth/seller-application', applicationFor(invalidUpload.key, 'invalid'));
      assert.equal(invalid.status, 400);
      assert.match((await invalid.json()).error, /not a valid PDF/);
      assert.equal(savedProfiles.length, countBefore);

      const incompleteBytes = pdfBytes(CHUNK_BYTES + 1);
      const started = await postJson(apiOrigin, '/api/auth/seller-application/portfolio-url', {
        name: 'incomplete.pdf', contentType: 'application/pdf', size: incompleteBytes.length
      });
      const incompleteUpload = await started.json();
      const first = await fetch(apiOrigin + '/api/auth/seller-application/portfolio/' + incompleteUpload.uploadId + '/chunks/0', {
        method: 'PUT', headers: incompleteUpload.headers, body: incompleteBytes.subarray(0, CHUNK_BYTES)
      });
      assert.equal(first.status, 204);
      const incomplete = await postJson(apiOrigin, '/api/auth/seller-application', applicationFor(incompleteUpload.key, 'incomplete'));
      assert.equal(incomplete.status, 400);
      assert.match((await incomplete.json()).error, /upload is incomplete/i);
    });

    await t.test('retries identical chunks safely and rejects changed chunks', async () => {
      const bytes = pdfBytes(700);
      const response = await postJson(apiOrigin, '/api/auth/seller-application/portfolio-url', {
        name: 'retry.pdf', contentType: 'application/pdf', size: bytes.length
      });
      const upload = await response.json();
      const url = apiOrigin + '/api/auth/seller-application/portfolio/' + upload.uploadId + '/chunks/0';
      const first = await fetch(url, { method: 'PUT', headers: upload.headers, body: bytes });
      const retry = await fetch(url, { method: 'PUT', headers: upload.headers, body: bytes });
      assert.equal(first.status, 204);
      assert.equal(retry.status, 204);
      const changed = Buffer.from(bytes);
      changed[100] ^= 1;
      const conflict = await fetch(url, { method: 'PUT', headers: upload.headers, body: changed });
      assert.equal(conflict.status, 409);
      assert.match((await conflict.json()).error, /does not match/i);
    });

    await t.test('database-backed PDFs and existing S3 records can be viewed or downloaded', async () => {
      const response = await fetch(apiOrigin + '/api/admin/seller-applications');
      assert.equal(response.status, 200);
      const rows = await response.json();
      const existing = rows.find(row => row.email === 'existing@example.test');
      const newlySaved = rows.find(row => row.email === 'taylor.valid@example.test');
      assert.ok(existing?.portfolioUrl);
      assert.ok(newlySaved?.portfolioUrl);
      assert.match(newlySaved.portfolioUrl, /\/api\/admin\/seller-applications\/.*\/portfolio$/);
      const newKey = savedProfiles.find(profile => profile.email === 'taylor.valid@example.test').portfolio_object_key;
      const uploadId = newKey.slice('dbportfolio:'.length);
      for (const [url, expected] of [
        [existing.portfolioUrl, existingBytes],
        [apiOrigin + newlySaved.portfolioUrl, Buffer.concat([...chunks.get(uploadId).values()])]
      ]) {
        const download = await fetch(url);
        assert.equal(download.status, 200);
        assert.equal(download.headers.get('content-type'), 'application/pdf');
        assert.deepEqual(Buffer.from(await download.arrayBuffer()), expected);
      }
    });

    await t.test('database failures return a clear storage error', async () => {
      const unavailableApp = express();
      unavailableApp.use(express.json());
      authRoutes(unavailableApp, {
        transaction: async () => { throw new Error('database unavailable'); }
      });
      unavailableApp.use(errorHandler);
      const unavailableServer = createServer(unavailableApp);
      const unavailableOrigin = await listen(unavailableServer);
      try {
        const response = await postJson(unavailableOrigin, '/api/auth/seller-application/portfolio-url', {
          name: 'portfolio.pdf', contentType: 'application/pdf', size: 100
        });
        assert.equal(response.status, 503);
        assert.match((await response.json()).error, /storage is temporarily unavailable/i);
      } finally {
        await close(unavailableServer);
      }
    });
  } finally {
    storage.destroy();
    await close(apiServer);
    await close(objectServer);
  }
});