# KRACS API

Base path: `/api/v1`. Interactive docs: `http://localhost:4000/docs`.

The browser calls the API through the Next.js rewrite at the same origin, so session cookies stay first-party. Mobile clients send `Authorization: Bearer`.

| Area | Methods |
| --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/otp/request`, `/auth/otp/verify`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| Catalogue | `GET /home`, `/categories`, `/products`, `/products/:slug`, `/search`, `/search/suggest` |
| Cart | `GET /cart`, `POST /cart/items`, `PATCH /cart/items/:id`, `DELETE /cart/items/:id`, coupon routes |
| Checkout | `POST /checkout/quote`, `POST /checkout` |
| Payments | `POST /payments/verify`, `/payments/webhook`, `/payments/mock-capture` |
| Orders | `GET /orders`, `GET /orders/:id`, cancel, return, reviews |
| Seller | `/seller/overview`, products, imports, inventory, orders, finance, offline sales, bank |
| Admin | overview, sellers, customers, catalogue, orders, coupons, payments, payouts, audit, CSV |

Demo passwords and the seed accounts are printed by `pnpm db:seed`.
