# KRACS architecture

KRACS is a multi-vendor marketplace. A customer can pay once for goods from several sellers. The platform keeps one parent order and one sub-order per seller. Money, stock, commission and order state are decided only by the API.

## Shape

- `apps/web` is the Next.js storefront plus the `/seller` and `/admin` dashboards.
- `apps/api` is one NestJS process. Modules stay separate so a hot path can be split out later.
- `apps/mobile` is an Expo client of the same API.
- `packages/types`, `packages/validation` and `packages/api-client` are shared contracts.
- `packages/design-tokens` holds the temporary brand. Swapping that preset reskins every surface.

## Money and stock

Prices are integers in paise. An order item snapshots the title, SKU, unit price, tax and commission rate used at purchase. Checkout reserves stock with a single conditional update (`available >= quantity`). Online orders stay `PENDING_PAYMENT` until a Razorpay signature or webhook is verified. Both paths call the same capture handler, keyed so a duplicate delivery does not deduct stock twice. Cash on delivery confirms the order immediately and captures payment when the seller marks it delivered.

## Access

Access tokens last 15 minutes. Refresh tokens rotate, and reuse of an old token revokes the family. Seller queries are scoped by the seller id on the caller. A forged id returns 404. Bank account numbers are encrypted with AES-256-GCM.

## Background work

`apps/api/src/worker.ts` expires unpaid reservations, matures earnings after the return window, completes delivered orders, and syncs the search outbox. When `REDIS_URL` is reachable it uses a BullMQ queue. Otherwise the same jobs run on a timer. Meilisearch is used for search when it is up; the database is the fallback.

## Defaults until the client decides

Hindi is the second language. Commission is per seller, then category, then 10%. The return window is 7 days. Payouts are an admin action. Delivery is a pincode rule, with seller-entered tracking. Razorpay runs in mock mode until keys are set. KYC is manual: PAN, GST and bank proof.
