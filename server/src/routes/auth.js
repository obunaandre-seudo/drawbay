import crypto from 'node:crypto';
import express from 'express';
import { GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { query, transaction, hash, check, sign, safeUser, log } from '../lib.js';
import { wrap, need, bad } from '../middleware.js';
import { issueToken } from '../mail.js';
import { isReferralCode, normalizeReferralCode } from '../referrals.js';
import { GOLDEN_COUNTRY_ALLOCATIONS, claimGoldenSeat } from '../golden.js';
import { getObjectStorage, getStorageBucket, portfolioStorageUnavailable } from '../object-storage.js';

const emailPattern = /^\S+@\S+\.\S+$/;
const baseUrl = () => process.env.APP_URL || 'http://localhost:5173';
const sessionCookie = token => `drawbay_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
const sendToken = async (user, purpose) => issueToken({ query }, user.id, purpose, baseUrl(), user.email, user.role);
const MAX_PORTFOLIO_PDF_BYTES = 10 * 1024 * 1024;
const PORTFOLIO_CHUNK_BYTES = 1024 * 1024;
const clean = (value, max = 500) => String(value || '').trim().slice(0, max);
const databasePortfolioId = value => /^dbportfolio:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(String(value || ''))?.[1] || null;
const portfolioDatabaseUnavailable = error => Object.assign(new Error('Portfolio PDF database storage is unavailable', { cause: error }), {
  status: 503,
  publicMessage: 'Portfolio PDF storage is temporarily unavailable. Please try again later.'
});
const validUrl = value => {
  if (!value) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password; }
  catch { return false; }
};

export default function authRoutes(app, overrides = {}) {
  const getBucket = overrides.getBucket || getStorageBucket;
  const getStorage = overrides.getStorage || getObjectStorage;
  const signStorageUrl = overrides.signStorageUrl || getSignedUrl;
  const runQuery = overrides.query || query;
  const runTransaction = overrides.transaction || transaction;
  const hashPassword = overrides.hash || hash;
  const checkPassword = overrides.check || check;
  const signSession = overrides.sign || sign;
  const toSafeUser = overrides.safeUser || safeUser;
  const writeLog = overrides.log || log;
  app.post('/api/auth/seller-application/portfolio-url', wrap(async (req, res) => {
    const name = clean(req.body?.name, 255);
    const contentType = String(req.body?.contentType || '');
    const size = Number(req.body?.size);
    if (!name.toLowerCase().endsWith('.pdf') || contentType !== 'application/pdf' || !Number.isSafeInteger(size) || size < 1 || size > MAX_PORTFOLIO_PDF_BYTES) {
      return bad(res, 'Choose a PDF file no larger than 10 MB');
    }
    const uploadId = crypto.randomUUID();
    try {
      await runTransaction(async client => {
        await client.query("DELETE FROM portfolio_pdf_uploads WHERE attached_at IS NULL AND created_at < now() - INTERVAL '24 hours'");
        await client.query('INSERT INTO portfolio_pdf_uploads (id,file_name,file_size) VALUES ($1,$2,$3)', [uploadId, name, size]);
      });
    } catch (error) { throw portfolioDatabaseUnavailable(error); }
    res.json({
      key: 'dbportfolio:' + uploadId,
      uploadId,
      method: 'PUT',
      chunkSize: PORTFOLIO_CHUNK_BYTES,
      headers: { 'Content-Type': 'application/octet-stream' }
    });
  }));

  app.put('/api/auth/seller-application/portfolio/:uploadId/chunks/:chunkIndex',
    express.raw({ type: 'application/octet-stream', limit: PORTFOLIO_CHUNK_BYTES }),
    wrap(async (req, res) => {
      const uploadId = String(req.params.uploadId || '');
      const chunkIndex = Number(req.params.chunkIndex);
      if (!/^[0-9a-f-]{36}$/i.test(uploadId) || !Number.isInteger(chunkIndex) || chunkIndex < 0) {
        return bad(res, 'Portfolio PDF upload is invalid');
      }
      const data = req.body;
      if (!Buffer.isBuffer(data) || !data.length || data.length > PORTFOLIO_CHUNK_BYTES) {
        return bad(res, 'Portfolio PDF upload chunk is invalid');
      }
      let result;
      try {
        result = await runTransaction(async client => {
          const { rows } = await client.query('SELECT file_size,attached_at FROM portfolio_pdf_uploads WHERE id=$1 FOR UPDATE', [uploadId]);
          const upload = rows[0];
          if (!upload) return { status: 404, message: 'Portfolio PDF upload was not found. Please choose the file again.' };
          if (upload.attached_at) return { status: 409, message: 'Portfolio PDF upload has already been submitted.' };
          const chunkCount = Math.ceil(Number(upload.file_size) / PORTFOLIO_CHUNK_BYTES);
          if (chunkIndex >= chunkCount) return { status: 400, message: 'Portfolio PDF upload chunk is invalid' };
          const expectedLength = Math.min(PORTFOLIO_CHUNK_BYTES, Number(upload.file_size) - chunkIndex * PORTFOLIO_CHUNK_BYTES);
          if (data.length !== expectedLength) return { status: 400, message: 'Portfolio PDF upload chunk has an invalid size' };
          const inserted = await client.query(
            'INSERT INTO portfolio_pdf_chunks (upload_id,chunk_number,data) VALUES ($1,$2,$3) ON CONFLICT (upload_id,chunk_number) DO NOTHING RETURNING chunk_number',
            [uploadId, chunkIndex, data]
          );
          if (!inserted.rows[0]) {
            const existing = await client.query('SELECT data FROM portfolio_pdf_chunks WHERE upload_id=$1 AND chunk_number=$2', [uploadId, chunkIndex]);
            if (!existing.rows[0]?.data || !Buffer.from(existing.rows[0].data).equals(data)) {
              return { status: 409, message: 'Portfolio PDF upload chunk does not match the saved data' };
            }
          }
          return { status: 204 };
        });
      } catch (error) { throw portfolioDatabaseUnavailable(error); }
      if (result.status !== 204) return res.status(result.status).json({ error: result.message });
      return res.status(204).end();
    })
  );
  app.post('/api/auth/seller-application', wrap(async (req, res) => {
    const body = req.body || {};
    const firstName = clean(body.firstName, 60), lastName = clean(body.lastName, 60);
    const name = `${firstName} ${lastName}`.trim();
    const email = clean(body.email, 500).toLowerCase();
    const password = String(body.password || '');
    const referralCode = normalizeReferralCode(body.referralCode);
    const phone = clean(body.phone, 40), country = clean(body.country, 100), city = clean(body.city, 100);
    const professionalTitle = clean(body.professionalTitle, 120), studio = clean(body.studio, 150);
    const yearsExperience = Number(body.yearsExperience);
    const registrationBody = clean(body.registrationBody, 150), licenseNumber = clean(body.licenseNumber, 100);
    const specializations = Array.isArray(body.specializations)
      ? [...new Set(body.specializations.map(value => clean(value, 80)).filter(Boolean))].slice(0, 12) : [];
    const bio = clean(body.bio, 5000), portfolioWebsite = clean(body.portfolioWebsite, 500), linkedinUrl = clean(body.linkedinUrl, 500);
    const portfolioObjectKey = clean(body.portfolioObjectKey, 200);
    if (referralCode && !isReferralCode(referralCode)) return bad(res, 'Referral code is invalid');
    if (!firstName || firstName.length > 60 || !lastName || lastName.length > 60 || !emailPattern.test(email) || email.length > 254 || !phone || !country || !city) {
      return bad(res, 'Complete your name, a valid email, phone number, country, and city');
    }
    if (!professionalTitle || !studio || !Number.isInteger(yearsExperience) || yearsExperience < 0 || yearsExperience > 80 || !specializations.length) {
      return bad(res, 'Complete your professional title, studio, experience, and specialization');
    }
    if (bio.length < 80 || !validUrl(portfolioWebsite) || !validUrl(linkedinUrl)) {
      return bad(res, 'Add a biography of at least 80 characters and valid HTTPS portfolio links');
    }
    if (password.length < 12 || password.length > 256) return bad(res, 'Use a password with at least 12 characters');
    if (body.confirmPassword !== password) return bad(res, 'Passwords do not match');
    if (body.declarationAccuracy !== true || body.declarationRights !== true || body.agreedTerms !== true) {
      return bad(res, 'Accept each professional declaration and the terms to submit your application');
    }
    const databaseUploadId = databasePortfolioId(portfolioObjectKey);
    const legacyS3Key = /^seller-applications\/[0-9a-f-]{36}\.pdf$/i.test(portfolioObjectKey);
    if (portfolioObjectKey && !databaseUploadId && !legacyS3Key) {
      return bad(res, 'Portfolio PDF upload is invalid');
    }
    if (legacyS3Key) {
      const bucket = getBucket();
      const client = getStorage();
      let file;
      try { file = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: portfolioObjectKey })); }
      catch (error) {
        if (error?.$metadata?.httpStatusCode === 404 || error?.name === 'NotFound') return bad(res, 'Portfolio PDF upload could not be found');
        throw portfolioStorageUnavailable(error, bucket);
      }
      if (file.ContentType !== 'application/pdf' || !file.ContentLength || file.ContentLength > MAX_PORTFOLIO_PDF_BYTES) {
        return bad(res, 'Portfolio PDF did not pass validation');
      }
      let signature;
      try {
        const stored = await client.send(new GetObjectCommand({ Bucket: bucket, Key: portfolioObjectKey, Range: 'bytes=0-1023' }));
        signature = Buffer.from(await stored.Body.transformToByteArray()).subarray(0, 1024).toString('latin1');
      } catch (error) { throw portfolioStorageUnavailable(error, bucket); }
      if (!signature.includes('%PDF-')) return bad(res, 'Portfolio file is not a valid PDF. Choose a valid PDF file.');
    }
    let user;
    try {
      user = await runTransaction(async client => {
      if (databaseUploadId) {
        const { rows: uploads } = await client.query('SELECT id,file_size,attached_at FROM portfolio_pdf_uploads WHERE id=$1 FOR UPDATE', [databaseUploadId]);
        const upload = uploads[0];
        if (!upload) return { invalidPortfolio: 'Portfolio PDF upload could not be found. Please choose the file again.' };
        if (upload.attached_at) return { invalidPortfolio: 'Portfolio PDF upload has already been submitted.' };
        const { rows: chunks } = await client.query('SELECT chunk_number,data FROM portfolio_pdf_chunks WHERE upload_id=$1 ORDER BY chunk_number', [databaseUploadId]);
        const expectedChunks = Math.ceil(Number(upload.file_size) / PORTFOLIO_CHUNK_BYTES);
        if (chunks.length !== expectedChunks) return { invalidPortfolio: 'Portfolio PDF upload is incomplete. Upload it again.' };
        let totalBytes = 0;
        for (let index = 0; index < chunks.length; index++) {
          const data = Buffer.from(chunks[index].data);
          const expectedLength = Math.min(PORTFOLIO_CHUNK_BYTES, Number(upload.file_size) - index * PORTFOLIO_CHUNK_BYTES);
          if (Number(chunks[index].chunk_number) !== index || data.length !== expectedLength) {
            return { invalidPortfolio: 'Portfolio PDF upload is incomplete. Upload it again.' };
          }
          totalBytes += data.length;
        }
        if (totalBytes !== Number(upload.file_size)) return { invalidPortfolio: 'Portfolio PDF upload is incomplete. Upload it again.' };
        const signature = Buffer.concat(chunks.map(chunk => Buffer.from(chunk.data))).subarray(0, 1024).toString('latin1');
        if (!signature.includes('%PDF-')) return { invalidPortfolio: 'Portfolio file is not a valid PDF. Choose a valid PDF file.' };
      }
      let referredById = null;
      if (referralCode) {
        const referrer = await client.query('SELECT id FROM users WHERE referral_code=$1', [referralCode]);
        if (!referrer.rows[0]) return { invalidReferral: true };
        referredById = referrer.rows[0].id;
      }
      const { rows } = await client.query(
        'INSERT INTO users (role,name,email,pass,verified,referred_by_id) VALUES (\'seller\',$1,$2,$3,true,$4) ON CONFLICT (email) DO NOTHING RETURNING id,role,name,email,verified,referral_code',
        [name, email, hashPassword(password), referredById]
      );
      const created = rows[0];
      if (!created) return null;
      const slug = `${studio.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60) || 'studio'}-${created.id.slice(0,8)}`;
      await client.query(`INSERT INTO seller_profiles
        (user_id,slug,studio,bio,location,application_status,phone,country,city,professional_title,years_experience,
         registration_body,license_number,specializations,portfolio_website,linkedin_url,portfolio_object_key,declarations)
        VALUES ($1,$2,$3,$4,$5,'pending',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [created.id,slug,studio,bio,`${city}, ${country}`,phone,country,city,professionalTitle,yearsExperience,
        registrationBody,licenseNumber,JSON.stringify(specializations),portfolioWebsite,linkedinUrl,portfolioObjectKey || null,
        JSON.stringify({ accuracy: true, rights: true, terms: true })]);
      if (databaseUploadId) await client.query('UPDATE portfolio_pdf_uploads SET attached_at=now() WHERE id=$1', [databaseUploadId]);
      await client.query('INSERT INTO notifications (user_id,message) SELECT id,$1 FROM users WHERE role=\'admin\'',
        [`New seller application submitted: ${name}`]);
      await writeLog(email, 'Submitted seller application', client);
      return created;
      });
    } catch (error) {
      if (databaseUploadId) throw portfolioDatabaseUnavailable(error);
      throw error;
    }
    if (user?.invalidPortfolio) return bad(res, user.invalidPortfolio);
    if (user?.invalidReferral) return bad(res, 'Referral code is not valid');
    if (!user) return res.status(409).json({ error: 'An account with that email already exists' });
    res.setHeader('Set-Cookie', sessionCookie(signSession(user)));
    res.status(201).json({ message: 'Your application has been submitted for review.', referralCode: user.referral_code, user: toSafeUser(user) });
  }));

  app.get('/api/health', wrap(async (_, res) => {
    await query('SELECT 1');
    res.json({ ok: true, service: 'drawbay' });
  }));

  app.post('/api/auth/register', wrap(async (req, res) => {
    const role = req.body?.role;
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (role === 'seller') return bad(res, 'Complete the seller application to create a seller account');
    if (role !== 'buyer') return bad(res, 'Choose a buyer account');
    if (name.length < 2 || name.length > 120 || !emailPattern.test(email) || email.length > 254) return bad(res, 'Enter your name and a valid email');
    if (password.length < 12 || password.length > 256) return bad(res, 'Use a password with at least 12 characters');
    const referralCode = normalizeReferralCode(req.body?.referralCode);
    if (referralCode && !isReferralCode(referralCode)) return bad(res, 'Referral code is invalid');
    const goldenInput = req.body?.goldenSeat;
    let goldenRequest = null;
    if (goldenInput !== undefined && goldenInput !== null) {
      if (!goldenInput || typeof goldenInput !== 'object' || Array.isArray(goldenInput)) return bad(res, 'Golden seat details are invalid');
      const country = clean(goldenInput.country, 80);
      const market = clean(goldenInput.market, 120);
      if (!GOLDEN_COUNTRY_ALLOCATIONS.some(item => item.country === country)) return bad(res, 'Choose a supported Golden 100 country');
      if (market.length < 2) return bad(res, 'Enter your country market, city, or region for the Golden seat');
      goldenRequest = { country, market };
    }
    const result = await runTransaction(async client => {
      let referredById = null;
      if (referralCode) {
        const referrer = await client.query('SELECT id FROM users WHERE referral_code=$1', [referralCode]);
        if (!referrer.rows[0]) return { invalidReferral: true };
        referredById = referrer.rows[0].id;
      }
      const { rows } = await client.query(
        'INSERT INTO users (role,name,email,pass,verified,referred_by_id) VALUES ($1,$2,$3,$4,true,$5) ON CONFLICT (email) DO NOTHING RETURNING id,role,name,email,verified,referral_code',
        [role, name, email, hashPassword(password), referredById]
      );
      const user = rows[0];
      if (!user) return null;
      let goldenSeat = { status: 'not_requested' };
      if (goldenRequest) {
        const assigned = await claimGoldenSeat(client, { userId: user.id, ...goldenRequest });
        if (assigned.seat) {
          goldenSeat = {
            status: 'assigned',
            number: Number(assigned.seat.seat_no),
            label: `Golden ${String(assigned.seat.seat_no).padStart(3, '0')}`,
            country: assigned.seat.country,
            market: assigned.seat.market
          };
          await writeLog(email, `Claimed ${goldenSeat.label} during account creation in ${goldenSeat.country} / ${goldenSeat.market}`, client);
        } else if (assigned.full) {
          goldenSeat = { status: 'full', country: goldenRequest.country, message: assigned.error };
        } else {
          throw new Error(assigned.error || 'Golden seat assignment failed');
        }
      }
      await writeLog(email, `Registered ${role} account`, client);
      return { user, goldenSeat };
    });
    if (result?.invalidReferral) return bad(res, 'Referral code is not valid');
    if (!result) return res.status(409).json({ error: 'An account with that email already exists' });
    res.setHeader('Set-Cookie', sessionCookie(sign(result.user)));
    res.status(201).json({ message: 'Account created.', referralCode: result.user.referral_code, user: safeUser(result.user), goldenSeat: result.goldenSeat });
  }));

  app.post('/api/auth/verify-email', wrap(async (req, res) => {
    const raw = String(req.body?.token || '');
    if (raw.length < 30 || raw.length > 100) return bad(res, 'Verification link is invalid or expired');
    const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    const result = await transaction(async client => {
      const token = await client.query("SELECT user_id FROM email_tokens WHERE token_hash=$1 AND purpose='verify' AND expires_at>now() FOR UPDATE", [tokenHash]);
      if (!token.rows[0]) return false;
      await client.query('UPDATE users SET verified=true WHERE id=$1', [token.rows[0].user_id]);
      await client.query('DELETE FROM email_tokens WHERE token_hash=$1', [tokenHash]);
      return true;
    });
    result ? res.json({ message: 'Email verified. You can now sign in.' }) : res.status(400).json({ error: 'Verification link is invalid or expired' });
  }));

  app.post('/api/auth/resend-verification', wrap(async (req, res) => {
    res.json({ message: 'Email verification is not required. You can sign in.' });
  }));

  app.post('/api/auth/login', wrap(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const role = req.body?.role;
    const { rows } = await runQuery('SELECT id,role,name,email,pass,verified,referral_code FROM users WHERE email=$1', [email]);
    const user = rows[0];
    const roleAllowed = role === 'buyer' && (user?.role === 'buyer' || user?.role === 'admin')
      || role === 'seller' && user?.role === 'seller';
    if (!user || !checkPassword(password, user.pass) || !roleAllowed) return res.status(401).json({ error: 'Email or password is incorrect' });
    res.setHeader('Set-Cookie', sessionCookie(signSession(user)));
    res.json({ user: toSafeUser(user) });
  }));

  app.post('/api/auth/logout', (_req,res) => { res.setHeader('Set-Cookie',`drawbay_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`); res.json({ok:true}); });

  app.post('/api/auth/forgot-password', wrap(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (emailPattern.test(email)) {
      const { rows } = await query("SELECT id,role,email FROM users WHERE email=$1 AND role IN ('buyer','seller')", [email]);
      if (rows[0]) await sendToken(rows[0], 'reset');
    }
    res.json({ message: 'If an account exists, a password reset link has been sent.' });
  }));

  app.post('/api/auth/reset-password', wrap(async (req, res) => {
    const raw = String(req.body?.token || '');
    const password = String(req.body?.password || '');
    if (password.length < 12 || password.length > 256) return bad(res, 'Use a password with at least 12 characters');
    if (raw.length < 30 || raw.length > 100) return bad(res, 'Reset link is invalid or expired');
    const tokenHash = crypto.createHash('sha256').update(raw).digest('hex');
    const changed = await transaction(async client => {
      const token = await client.query("SELECT user_id FROM email_tokens WHERE token_hash=$1 AND purpose='reset' AND expires_at>now() FOR UPDATE", [tokenHash]);
      if (!token.rows[0]) return false;
      await client.query('UPDATE users SET pass=$1 WHERE id=$2', [hash(password), token.rows[0].user_id]);
      await client.query('DELETE FROM email_tokens WHERE user_id=$1', [token.rows[0].user_id]);
      return true;
    });
    changed ? res.json({ message: 'Password updated. You can now sign in.' }) : res.status(400).json({ error: 'Reset link is invalid or expired' });
  }));

  app.get('/api/me', need(), (req, res) => res.json(safeUser(req.user)));
  app.post('/api/auth/change-password', need('buyer','seller','admin'), wrap(async (req,res) => {
    const current=String(req.body?.currentPassword||''), next=String(req.body?.password||'');
    if(next.length<12||next.length>256)return bad(res,'Use a new password with at least 12 characters');
    const {rows}=await query('SELECT pass FROM users WHERE id=$1',[req.user.id]);
    if(!rows[0]||!check(current,rows[0].pass))return res.status(403).json({error:'Current password is incorrect'});
    await query('UPDATE users SET pass=$1 WHERE id=$2',[hash(next),req.user.id]);
    await query('INSERT INTO audit (who,what) VALUES ($1,$2)',[req.user.email,'Changed account password']);
    res.json({message:'Password updated.'});
  }));
}
