# KRACS

Multi-vendor marketplace. One customer payment can contain goods from many sellers. Each seller fulfils only their sub-order. The API owns prices, stock, commission and payment state.

## Run it

Node 20 or newer. From this folder:

```powershell
corepack pnpm install
corepack pnpm dev
```

That starts a local PostgreSQL on port 5433 (no Docker required), applies the schema, seeds demo shops, and serves:

- Shop: http://localhost:3000
- API: http://localhost:4000/api/v1
- Swagger: http://localhost:4000/docs

| Who | Email | Password |
| --- | --- | --- |
| Customer | kabir@kracs.test | Kracs@12345 |
| Seller, Loom & Clay | mira@kracs.test | Kracs@12345 |
| Seller, Spice Route | arun@kracs.test | Kracs@12345 |
| Seller awaiting approval | leela@kracs.test | Kracs@12345 |
| Admin | admin@kracs.test | Kracs@12345 |

Coupon `WELCOME10` takes 10% off orders of ₹499 or more. Pincode `999999` is intentionally not serviceable.

If Docker is available, `docker compose -f docker/docker-compose.yml up -d` starts PostgreSQL, Redis, Meilisearch and Mailpit. Point `DATABASE_URL` at port 5432 and set `REDIS_URL` and `MEILI_HOST` (see `.env.example`) to use those instead of the embedded database.

Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to leave mock checkout. Until then, online orders use **Simulate payment**, which runs the same capture handler as a verified webhook.

## Tests

```powershell
corepack pnpm --filter @kracs/api test
```

## Layout

`apps/web`, `apps/api`, `apps/mobile`, and shared packages under `packages/`. See `docs/ARCHITECTURE.md`.
