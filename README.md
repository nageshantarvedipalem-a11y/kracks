# KRACS

Kitchen-only marketplace: Kitchen Hacks • Life Hacks. KRACS sells its own brand (kitchen tools, organizers, smart gadgets, premium collections) alongside third-party kitchen brands, wholesale suppliers and manufacturers. One customer payment can contain goods from many sellers. Each seller fulfils only their sub-order. The API owns prices, stock, commission and payment state.

## Run it

Node 20 or newer. From this folder:

Needs a MySQL 8 server. Create a database (`CREATE DATABASE kracs;`), then:

```powershell
corepack pnpm install
corepack pnpm dev
```

The first run writes `apps/api/.env` with `DATABASE_URL=mysql://root@127.0.0.1:3306/kracs`. Edit it if your MySQL user, password or port differ. `pnpm dev` applies the schema, seeds demo shops, and serves:

- Shop: http://localhost:3000
- API: http://localhost:4000/api/v1
- Swagger: http://localhost:4000/docs

| Who | Email | Password |
| --- | --- | --- |
| Customer | kabir@kracs.test | Kracs@12345 |
| Seller, KRACS Kitchen (own brand) | ravi@kracs.test | Kracs@12345 |
| Seller, Clay & Cast Kitchenware | mira@kracs.test | Kracs@12345 |
| Seller, Masala Box Co. | arun@kracs.test | Kracs@12345 |
| Seller awaiting approval (Steel Nest Wholesale) | leela@kracs.test | Kracs@12345 |
| Admin | admin@kracs.test | Kracs@12345 |

Coupon `WELCOME10` takes 10% off orders of ₹499 or more. Pincode `999999` is intentionally not serviceable.

If Docker is available, `docker compose -f docker/docker-compose.yml up -d` starts MySQL, Redis, Meilisearch and Mailpit. Use `DATABASE_URL=mysql://root:kracs@127.0.0.1:3306/kracs` and set `REDIS_URL` and `MEILI_HOST` (see `.env.example`) to use those instead of the embedded database.

Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to leave mock checkout. Until then, online orders use **Simulate payment**, which runs the same capture handler as a verified webhook.

## Tests

```powershell
corepack pnpm --filter @kracs/api test
```

## Deploy

The live site runs on FTP + MySQL hosting (Hostinger) with no Node.js: the shop is exported as static files and `apps/php-api` (a PHP port of the API) serves `/api/v1`. Pushes to `main` run CI/CD, which tests the PHP API against the NestJS API and uploads over FTP. See `docs/HOSTINGER.md`.

## Layout

`apps/web`, `apps/api` (NestJS, reference API), `apps/php-api` (PHP API for FTP hosting), `apps/mobile`, and shared packages under `packages/`. See `docs/ARCHITECTURE.md`.
