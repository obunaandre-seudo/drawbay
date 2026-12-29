# Guaranteed Impressions server

`index.js` starts the Express API, applies `src/schema.sql` to PostgreSQL, seeds the configured administrator, and serves the built frontend from `dist/`.

## Main files

- `src/app.js`: security headers, CORS, rate limits, health endpoint, API routes, and static frontend hosting.
- `src/db.js`: PostgreSQL connection pool and schema migration runner.
- `src/schema.sql`: PostgreSQL schema. Startup applies it with `CREATE TABLE IF NOT EXISTS` and additive column migrations.
- `src/bootstrap.js`: creates the first administrator when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are configured.
- `src/routes/`: auth, catalogue, seller, buyer, admin, payments, file storage, state, and contact endpoints.

Use the root `.env.example` as a template. Never commit `.env` or production credentials. The `/api/health` endpoint checks database connectivity and returns HTTP 503 if PostgreSQL is unavailable.

## Golden 100

Golden 100 is served only from authenticated Harmony workspaces (`/buyer/golden-100`, `/seller/golden-100`, and the private admin workspace). Member wallet and roster data are not included in public state or public pages.

Existing `role=admin` accounts can access the private Golden 100 view. Set `GOLDEN_FOUNDER_EMAIL` to the Founder account; only that account can move unused country allocation into a full country, and the change is audited. Member photos use the private S3-compatible storage configured by `S3_BUCKET` and related storage settings.

Each claimed seat receives a `$1,550 USD` base wallet entry immediately. Wallet credit is spend-only and can be used at checkout for designs; it cannot be withdrawn. Ordinary 5% referrals and Golden 2.5% rewards are credited in USD after Paystack payment verification. Checkout converts USD wallet credit to NGN using the `ngn_per_usd` setting maintained in Admin Settings; each checkout keeps its exchange-rate snapshot. Configure this rate before purchases can be completed, since referral rewards also need the conversion. The current app uses verified Paystack payment confirmation as the release event.
