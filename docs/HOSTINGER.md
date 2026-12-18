# Deploying to Hostinger (FTP + MySQL, PHP)

The live site needs no Node.js on the server:

- **Shop:** the Next.js app, exported as static files (`NEXT_OUTPUT=export`).
- **API:** `apps/php-api`, a plain-PHP port of the NestJS API. It answers on the same `/api/v1` paths, with the same JSON. CI checks that on every push.
- **Database:** the Hostinger MySQL database. The PHP API creates and updates the tables itself.

## How a deploy works

```
push to main ──► GitHub Actions "CI/CD"
  test job:
    MySQL 8 + PHP 8.3 → migrate + seed → unit tests → typecheck → PHP lint
    → build the static shop → build demo.sql → package public_html (.php-site/)
    → parity test: PHP API vs NestJS API on the same data (reads, login, cart, quote, COD order)
    → fresh install test: empty database + PHP migrator + demo catalogue
    → FTP upload test against a local FTP server
  deploy job (main only):
    write api/config.php from GitHub secrets → upload over FTP (lftp) → check /api/v1/health on the live site

First API request after a deploy:
    PHP applies new migrations (recorded in _prisma_migrations, same as Prisma)
    → loads the demo catalogue once, if enabled and the shop is empty
    → adds the required roles, settings, delivery rules and categories if missing
```

What ends up in `public_html`:

| Path | What |
| --- | --- |
| `index.html`, `_next/`, `p/`, `c/`, … | The static shop |
| `.htaccess` | Routes `/api/v1/*` to PHP, serves page shells for `/p/<slug>` and similar, forces HTTPS |
| `api/index.php`, `api/src/` | The PHP API (`src/` is blocked from the web) |
| `api/migrations/` | Copies of `apps/api/prisma/migrations` (blocked from the web) |
| `api/config.php` | Settings and passwords, written by CI from GitHub secrets |
| `api/demo.sql` | Optional demo catalogue (blocked from the web) |

## One-time setup

### 1. GitHub secrets

In the repository, go to **Settings → Secrets and variables → Actions**. You can also use `gh secret set NAME` in a terminal; it prompts for the value, so nothing lands in your shell history.

| Secret | Value |
| --- | --- |
| `FTP_SERVER` | The FTP host from hPanel, for example `217.21.84.14` |
| `FTP_USERNAME` | The FTP username from hPanel |
| `FTP_PASSWORD` | The FTP password |
| `DATABASE_URL` | `mysql://DB_USER:DB_PASSWORD@localhost:3306/DB_NAME` |
| `JWT_ACCESS_SECRET` | 64 random hex characters, from `openssl rand -hex 32` |
| `BANK_ENCRYPTION_KEY` | Another 64 random hex characters (different). Changing it later makes stored bank details unreadable. |

For `DATABASE_URL`:
- Use the database name, user and host shown under **hPanel → Databases → MySQL**. The host is usually `localhost`.
- URL-encode special characters in the password: `@` → `%40`, `#` → `%23`, `:` → `%3A`, `/` → `%2F`, `%` → `%25`.

**Signing in to the admin desk.** The demo catalogue ships without a platform admin on purpose:
`scripts/build-php-demo.sh` deletes `admin@kracs.test` so a live shop never inherits an account whose
password is published in this repository. A live site therefore has no admin until you add these two
secrets:

| Secret | Value |
| --- | --- |
| `ADMIN_EMAIL` | The email you want to sign in with, e.g. `you@your-domain`. |
| `ADMIN_PASSWORD` | A password you choose. Nobody else should know it; it is never printed anywhere. |

On the next deploy the first request creates that account as SUPER_ADMIN, or updates it if it already
exists. The secret is the source of truth: the password is reapplied on every bootstrap and any lockout
from failed sign-in attempts is cleared, so changing `ADMIN_PASSWORD` and redeploying is also how you
recover if you are locked out. Sign in at `/login` → **Seller or staff sign in**. Optionally set an
`ADMIN_NAME` variable for the name shown in the desk; it defaults to "Platform admin".

Optional secrets: `MSG91_AUTH_KEY` and `MSG91_TEMPLATE_ID` (SMS login codes), plus `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`.

**Variables** (same page, Variables tab):

| Variable | Value |
| --- | --- |
| `SITE_URL` | `https://your-domain`. The deploy checks the live site with it. |
| `SEED_DEMO` | `true` to load the demo catalogue: 2 sellers, 8 products and demo customers, with the README logins. Not the demo admin. It loads only while the shop has no users or products. |
| `FTP_SERVER_DIR` | Optional. The folder to upload into. Auto-detected: `public_html` if the FTP root contains it, otherwise the FTP root. |

If you'd rather not keep database passwords in GitHub, leave `DATABASE_URL` out. Then create `public_html/api/config.php` once through **hPanel → File Manager**, from `api/config.example.php`. Deploys keep the file that's already there.

### 2. Deploy

Push to `main`, or open **Actions → CI/CD → Run workflow**. When the run is green:
- `https://your-domain/` shows the shop.
- `https://your-domain/api/v1/health` returns `{"ok":true,…,"db":true}`.

### 3. Clean up the placeholder

Hostinger's "Coming soon" page is `default.php` in `public_html`. `index.html` takes priority once it's uploaded. You can delete `default.php` in File Manager.

## What works on the PHP API

| Area | Status |
| --- | --- |
| Browsing: home, categories, search, product pages, delivery check | Ported |
| Sign-in: email and password, phone OTP, register, refresh, logout | Ported |
| Cart, save for later, coupons, wishlist, addresses, notifications | Ported |
| Checkout: cash on delivery; online payment in simulated mode (no Razorpay keys) | Ported |
| Order list and order detail for customers | Ported |
| Order cancel and returns, reviews, support tickets, rewards and referral pages, Buy Later | Phase 2: answers "not available yet" |
| Seller dashboard (products, inventory, orders, finance) | Phase 3 |
| Admin panel, payouts | Phase 4 |
| Real Razorpay payments, file uploads | Later phase |

Until a phase lands, its endpoints answer HTTP 501 with "This feature is not available yet on this server."

## Changing the database

1. Edit `apps/api/prisma/schema.prisma`.
2. Run `pnpm --filter @kracs/api exec prisma migrate dev --name <change>` against a local MySQL.
3. Run `node scripts/gen-php-schema.mjs`. CI fails if you forget.
4. Commit everything. The next deploy applies the migration on the first API request.

## Running it locally the way Hostinger does

```bash
NEXT_OUTPUT=export pnpm --filter @kracs/web build
DATABASE_URL=mysql://root@127.0.0.1:3306/kracs JWT_ACCESS_SECRET=$(openssl rand -hex 32) APP_ENV=development \
  php -S 127.0.0.1:8080 -t apps/web/out apps/php-api/dev-router.php
```

Then open http://127.0.0.1:8080. `dev-router.php` stands in for `.htaccess`.

## Notes

- Uploaded files and `api/.migrated` live only on the server. Deploys never delete them.
- `APP_ENV=development` in `config.php` shows error details and OTP codes in responses. Never use it on the live site.
- The NestJS API in `apps/api` stays the reference implementation, used for local development and CI parity tests.
