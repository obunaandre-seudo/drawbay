import { query, hash } from './lib.js';

export async function seedAdmin({ env = process.env, execute = query, hashPassword = hash, logger = console } = {}) {
  const email = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = env.ADMIN_PASSWORD || '';
  const minimumPasswordLength = env.NODE_ENV === 'production' ? 16 : 12;
  if (!email || password.length < minimumPasswordLength) {
    logger.warn(`Admin account was not seeded. Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least ${minimumPasswordLength} characters to create one.`);
    return;
  }
  const name = env.ADMIN_NAME || 'Guaranteed Impressions Administrator';
  const { rows } = await execute(
    `INSERT INTO users (role,name,email,pass,verified)
     VALUES ('admin',$1,$2,$3,true)
     ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name, pass=EXCLUDED.pass, verified=true
     WHERE users.role='admin'
     RETURNING id`,
    [name, email, hashPassword(password)]
  );
  if (!rows[0]) throw new Error('ADMIN_EMAIL is already used by a non-admin account');
  if (env.NODE_ENV !== 'production') logger.info(`Admin account available: ${email}`);
}
