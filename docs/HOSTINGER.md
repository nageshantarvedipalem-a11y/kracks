# Deploying to Hostinger (Business plan, Node.js + MySQL)

## How it works

```
push to main ──► GitHub Actions "CI/CD"
                  ├─ test:   MySQL 8 service → migrate + seed → unit tests → typecheck
                  │          → pnpm build → package .hostinger/ → npm install → boot it and smoke-test
                  └─ deploy: commit the package to the `hostinger` branch
                                   │
Hostinger Node.js app (hPanel) ◄───┘ deploys the `hostinger` branch:
   npm install   (postinstall generates the Prisma client for Hostinger's OS)
   node server.js
      ├─ applies pending migrations to MySQL
      ├─ /api/v1, /docs, /uploads, /socket.io → NestJS API
      └─ everything else                      → Next.js shop
```

The `hostinger` branch is generated. Never edit it by hand; change `main` instead.

FTP is not used for deploys: Hostinger only starts and restarts Node.js apps through hPanel. FTP is still handy for looking at the app's files and the `uploads/` folder.

## One-time setup in hPanel

Menu names can differ slightly between hPanel versions.

1. **Create the Node.js app.** Websites → your site → **Node.js** (or Add website → Node.js Apps) → **Import Git repository**.
   - Connect GitHub and pick this repository, branch **`hostinger`**.
     The branch appears after the first successful CI/CD run on `main`.
   - Node.js version: **22** (20 also works).
   - Entry file: **`server.js`**. Install command: `npm install`. Build command: leave empty.
   - Turn on automatic redeploy on push if offered. Otherwise press **Redeploy** after each CI/CD run.
2. **Environment variables** (in the Node.js app settings):

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | `mysql://DB_USER:DB_PASSWORD@localhost:3306/DB_NAME` |
   | `WEB_ORIGIN` | `https://your-domain` |
   | `SITE_URL` | `https://your-domain` |
   | `JWT_ACCESS_SECRET` | 64 random hex characters |
   | `JWT_REFRESH_SECRET` | 64 random hex characters (different) |
   | `BANK_ENCRYPTION_KEY` | 64 random hex characters (different) |

   - Use the database name, user and host shown under **Databases → MySQL**.
   - In the password, URL-encode special characters: `@` → `%40`, `#` → `%23`, `:` → `%3A`, `/` → `%2F`.
   - Generate each secret with `openssl rand -hex 32`. Keep `BANK_ENCRYPTION_KEY` safe: changing it later makes stored bank details unreadable.
   - Optional: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `REDIS_URL`, `MEILI_HOST`.
3. **Deploy.** The app runs `npm install` and `node server.js`; the first start creates all tables.
4. **Demo data (optional, once):** in the app's terminal/SSH, run `npm run seed`. It creates demo shops and the demo logins from the README. Do not run it on a live shop with real data.

## GitHub settings

- **Settings → Environments → production**: optionally add required reviewers to approve each deploy.
- **Settings → Secrets and variables → Actions → Variables**: add `SITE_URL` = `https://your-domain` so the workflow waits for the live site to answer after a deploy.
- No Hostinger passwords are stored in GitHub. Database credentials live only in hPanel.

## Operating

- **Redeploy without a code change:** Actions → CI/CD → Run workflow (on `main`).
- **Roll back:** revert the bad commit on `main` and push. Or, in hPanel, deploy an earlier commit of the `hostinger` branch.
- **Logs:** the Node.js app's log view in hPanel.
- **Uploads** are written to `uploads/` in the app folder. Check that redeploys keep it; back it up over FTP.
- **Database changes:** edit `apps/api/prisma/schema.prisma`, run `pnpm --filter @kracs/api exec prisma migrate dev --name <change>` locally, and commit the new migration. The next deploy applies it on start.

## Limits on shared hosting

- One Node process: the background worker (`dist/worker.js`) is not started. Scheduled jobs that need Redis stay off unless you set `REDIS_URL` to an external Redis.
- Support chat uses Socket.IO. If the host blocks WebSockets, Socket.IO falls back to HTTP long-polling.
- The app needs MySQL 8.0.16+ or MariaDB 10.2+ (for CHECK constraints and JSON).
