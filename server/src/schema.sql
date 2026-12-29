CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('buyer','seller','admin')),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  pass text NOT NULL,
  referral_code text NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  referred_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code text;
ALTER TABLE users ALTER COLUMN referral_code SET DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
UPDATE users SET referral_code=upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)) WHERE referral_code IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code_unique_idx ON users(referral_code);
ALTER TABLE users ALTER COLUMN referral_code SET NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by_id uuid REFERENCES users(id) ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS seller_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  studio text NOT NULL,
  bio text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  verified boolean NOT NULL DEFAULT false,
  payout_recipient_code text,
  payout_bank text,
  payout_bank_code text,
  payout_account_name text,
  payout_last4 text
);
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS payout_recipient_code text;
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS payout_bank text;
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS payout_bank_code text;
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS payout_account_name text;
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS payout_last4 text;
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS application_status text NOT NULL DEFAULT 'pending'
  CHECK (application_status IN ('pending','approved','rejected'));
ALTER TABLE seller_profiles ALTER COLUMN application_status SET DEFAULT 'pending';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT '';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT '';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS professional_title text NOT NULL DEFAULT '';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS years_experience integer NOT NULL DEFAULT 0;
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS registration_body text NOT NULL DEFAULT '';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS license_number text NOT NULL DEFAULT '';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS specializations jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS portfolio_website text NOT NULL DEFAULT '';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS linkedin_url text NOT NULL DEFAULT '';
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS portfolio_object_key text;
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS declarations jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS portfolio_pdf_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  file_size integer NOT NULL CHECK (file_size BETWEEN 1 AND 10485760),
  created_at timestamptz NOT NULL DEFAULT now(),
  attached_at timestamptz
);
CREATE TABLE IF NOT EXISTS portfolio_pdf_chunks (
  upload_id uuid NOT NULL REFERENCES portfolio_pdf_uploads(id) ON DELETE CASCADE,
  chunk_number smallint NOT NULL CHECK (chunk_number BETWEEN 0 AND 9),
  data bytea NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 1048576),
  PRIMARY KEY (upload_id, chunk_number)
);

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Other projects',
  style text NOT NULL DEFAULT 'Modern',
  price numeric(14,2) NOT NULL CHECK (price >= 1000),
  bedrooms integer NOT NULL DEFAULT 0 CHECK (bedrooms >= 0),
  bathrooms integer NOT NULL DEFAULT 0 CHECK (bathrooms >= 0),
  floors integer NOT NULL DEFAULT 1 CHECK (floors >= 1),
  seller_id uuid NOT NULL REFERENCES users(id),
  img text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'awaiting_fee' CHECK (status IN ('draft','awaiting_fee','payment_pending','in_review','changes_requested','published','rejected','archived')),
  featured boolean NOT NULL DEFAULT false,
  popularity integer NOT NULL DEFAULT 0,
  files jsonb NOT NULL DEFAULT '[]'::jsonb,
  feedback text,
  fee_paid boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz
);
CREATE INDEX IF NOT EXISTS projects_public_idx ON projects(status, created_at DESC);
CREATE INDEX IF NOT EXISTS projects_seller_idx ON projects(seller_id, created_at DESC);

CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id),
  purpose text NOT NULL CHECK (purpose IN ('checkout','upload_fee')),
  project_id uuid REFERENCES projects(id),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL DEFAULT 'NGN',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','success','failed')),
  checkout_url text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_amount_minor_check;
ALTER TABLE payments ADD CONSTRAINT payments_amount_minor_check CHECK (amount_minor >= 0);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id),
  buyer_id uuid NOT NULL REFERENCES users(id),
  project_id uuid NOT NULL REFERENCES projects(id),
  seller_id uuid NOT NULL REFERENCES users(id),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  commission numeric(14,2) NOT NULL DEFAULT 0,
  wallet_spend_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (wallet_spend_usd >= 0),
  golden_wallet_spend_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (golden_wallet_spend_usd >= 0),
  account_wallet_spend_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (account_wallet_spend_usd >= 0),
  wallet_spend_seat_no smallint,
  cash_amount_minor bigint NOT NULL DEFAULT 0 CHECK (cash_amount_minor >= 0),
  status text NOT NULL DEFAULT 'paid' CHECK (status IN ('paid','refunded','disputed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(payment_id, project_id)
);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS wallet_spend_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (wallet_spend_usd >= 0);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS golden_wallet_spend_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (golden_wallet_spend_usd >= 0);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS account_wallet_spend_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (account_wallet_spend_usd >= 0);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS wallet_spend_seat_no smallint;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cash_amount_minor bigint NOT NULL DEFAULT 0 CHECK (cash_amount_minor >= 0);
UPDATE orders SET cash_amount_minor=round(amount*100)::bigint WHERE cash_amount_minor=0 AND wallet_spend_usd=0;
CREATE TABLE IF NOT EXISTS referral_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  referrer_id uuid NOT NULL REFERENCES users(id),
  referred_user_id uuid NOT NULL REFERENCES users(id),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  rate numeric(6,5) NOT NULL DEFAULT 0.02000 CHECK (rate >= 0 AND rate < 1),
  currency text NOT NULL DEFAULT 'NGN' CHECK (currency IN ('USD','NGN')),
  wallet_amount_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (wallet_amount_usd >= 0),
  status text NOT NULL DEFAULT 'earned' CHECK (status IN ('earned','reversed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE referral_commissions ADD COLUMN IF NOT EXISTS rate numeric(6,5) NOT NULL DEFAULT 0.02000;
ALTER TABLE referral_commissions ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'NGN' CHECK (currency IN ('USD','NGN'));
ALTER TABLE referral_commissions ADD COLUMN IF NOT EXISTS wallet_amount_usd numeric(14,2) NOT NULL DEFAULT 0 CHECK (wallet_amount_usd >= 0);
CREATE INDEX IF NOT EXISTS referral_commissions_referrer_idx ON referral_commissions(referrer_id, created_at DESC);

-- Golden 100 seats and their private, auditable wallet ledger. A seat persists
-- through reassignment so the unlocked balance follows the seat without reset.
CREATE TABLE IF NOT EXISTS golden_country_allocations (
  country text PRIMARY KEY,
  total integer NOT NULL CHECK (total > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO golden_country_allocations (country,total) VALUES
  ('Nigeria',25),('Ghana',10),('Kenya',10),('South Africa',8),('USA',10),('UK',7),
  ('Canada',5),('India',8),('Philippines',5),('Cameroon',4),('Uganda',3),('Brazil',5)
ON CONFLICT (country) DO NOTHING;

CREATE TABLE IF NOT EXISTS golden_seats (
  seat_no smallint PRIMARY KEY CHECK (seat_no BETWEEN 1 AND 100),
  current_user_id uuid UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  country text NOT NULL REFERENCES golden_country_allocations(country),
  market text NOT NULL CHECK (length(market) BETWEEN 2 AND 120),
  photo_object_key text,
  phone text NOT NULL DEFAULT '',
  member_status text NOT NULL DEFAULT 'active' CHECK (member_status IN ('young','learning','active')),
  guardian_name text NOT NULL DEFAULT '',
  guardian_contact text NOT NULL DEFAULT '',
  joined_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE golden_seats ADD COLUMN IF NOT EXISTS photo_object_key text;
CREATE INDEX IF NOT EXISTS golden_seats_country_idx ON golden_seats(country,seat_no);
DO $$ BEGIN
  ALTER TABLE orders ADD CONSTRAINT orders_wallet_spend_seat_fk FOREIGN KEY (wallet_spend_seat_no) REFERENCES golden_seats(seat_no);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS golden_wallet_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seat_no smallint NOT NULL REFERENCES golden_seats(seat_no),
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  payment_id uuid REFERENCES payments(id) ON DELETE SET NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('base','referral_5','golden_2_5','adjustment','spend','refund')),
  amount numeric(14,2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL CHECK (currency IN ('USD','NGN')),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('pending','available','reversed')),
  memo text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  unlocked_at timestamptz
);
ALTER TABLE golden_wallet_entries ADD COLUMN IF NOT EXISTS payment_id uuid REFERENCES payments(id) ON DELETE SET NULL;
ALTER TABLE golden_wallet_entries DROP CONSTRAINT IF EXISTS golden_wallet_entries_entry_type_check;
ALTER TABLE golden_wallet_entries ADD CONSTRAINT golden_wallet_entries_entry_type_check CHECK (entry_type IN ('base','referral_5','golden_2_5','adjustment','spend','refund'));
CREATE UNIQUE INDEX IF NOT EXISTS golden_wallet_order_type_unique_idx
  ON golden_wallet_entries(order_id,entry_type) WHERE order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS golden_wallet_base_unique_idx
  ON golden_wallet_entries(seat_no,entry_type) WHERE entry_type='base';
CREATE INDEX IF NOT EXISTS golden_wallet_seat_history_idx ON golden_wallet_entries(seat_no,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS golden_wallet_payment_spend_unique_idx ON golden_wallet_entries(payment_id) WHERE entry_type='spend' AND payment_id IS NOT NULL;

-- Non-Golden account wallet. All credits and design purchases are denominated
-- in USD; balances are spend-only and never eligible for cash withdrawal.
CREATE TABLE IF NOT EXISTS member_wallet_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  payment_id uuid REFERENCES payments(id) ON DELETE SET NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('referral_5','spend','refund','adjustment')),
  amount numeric(14,2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency='USD'),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('pending','available','reversed')),
  memo text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  unlocked_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS member_wallet_order_type_unique_idx
  ON member_wallet_entries(order_id,entry_type) WHERE order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS member_wallet_payment_spend_unique_idx
  ON member_wallet_entries(payment_id) WHERE entry_type='spend' AND payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS member_wallet_user_history_idx ON member_wallet_entries(user_id,created_at DESC);

CREATE TABLE IF NOT EXISTS refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES orders(id),
  payment_id uuid NOT NULL REFERENCES payments(id),
  provider_id text,
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','needs-attention','processed','failed')),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE refunds DROP CONSTRAINT IF EXISTS refunds_amount_minor_check;
ALTER TABLE refunds ADD CONSTRAINT refunds_amount_minor_check CHECK (amount_minor >= 0);
CREATE INDEX IF NOT EXISTS orders_buyer_idx ON orders(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_seller_idx ON orders(seller_id, created_at DESC);

CREATE TABLE IF NOT EXISTS payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES users(id),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','completed','failed')),
  transfer_reference text UNIQUE,
  transfer_code text,
  failure_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE payouts ADD COLUMN IF NOT EXISTS transfer_reference text UNIQUE;
ALTER TABLE payouts ADD COLUMN IF NOT EXISTS transfer_code text;
ALTER TABLE payouts ADD COLUMN IF NOT EXISTS failure_reason text;
ALTER TABLE payouts DROP CONSTRAINT IF EXISTS payouts_status_check;
ALTER TABLE payouts ADD CONSTRAINT payouts_status_check CHECK (status IN ('pending','processing','completed','failed'));

CREATE TABLE IF NOT EXISTS audit (
  id bigserial PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  who text NOT NULL,
  what text NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  commission_rate numeric(6,5) NOT NULL DEFAULT 0.15 CHECK (commission_rate >= 0 AND commission_rate < 1),
  processing_rate numeric(6,5) NOT NULL DEFAULT 0.015 CHECK (processing_rate >= 0 AND processing_rate < 1),
  upload_fee numeric(14,2) NOT NULL DEFAULT 10000 CHECK (upload_fee >= 0),
  ngn_per_usd numeric(14,4) CHECK (ngn_per_usd IS NULL OR ngn_per_usd > 0)
);
ALTER TABLE settings ADD COLUMN IF NOT EXISTS ngn_per_usd numeric(14,4) CHECK (ngn_per_usd IS NULL OR ngn_per_usd > 0);
INSERT INTO settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS categories (
  name text PRIMARY KEY CHECK (length(name) BETWEEN 2 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO categories (name) VALUES
  ('Residential houses'),('Duplexes & luxury homes'),('Apartments'),('Commercial buildings'),
  ('Office buildings'),('Interior designs'),('Renovation projects'),('Landscape designs'),('Other projects')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS cart_items (
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  qty integer NOT NULL DEFAULT 1 CHECK (qty BETWEEN 1 AND 99),
  PRIMARY KEY (buyer_id, project_id)
);

CREATE TABLE IF NOT EXISTS wishlist_items (
  buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (buyer_id, project_id)
);

CREATE TABLE IF NOT EXISTS files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  object_key text NOT NULL UNIQUE,
  display_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  kind text NOT NULL CHECK (kind IN ('preview','deliverable')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  purpose text NOT NULL CHECK (purpose IN ('verify','reset')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
