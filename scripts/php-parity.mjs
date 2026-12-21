// Parity test: the PHP API must answer like the NestJS API it replaces.
// Runs the same requests against both on the same (seeded) database and diffs the JSON.
// Usage: node scripts/php-parity.mjs <node base url> <php base url>
//   e.g. node scripts/php-parity.mjs http://127.0.0.1:4100/api/v1 http://127.0.0.1:8080/api/v1
const [node, php] = process.argv.slice(2);
if (!node || !php) {
  console.error("Usage: node scripts/php-parity.mjs <node api base> <php api base>");
  process.exit(2);
}

function diff(a, b, path = "") {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b) || (a === null) !== (b === null)) {
    return [`${path}: node=${JSON.stringify(a)?.slice(0, 100)} php=${JSON.stringify(b)?.slice(0, 100)}`];
  }
  if (a && typeof a === "object") {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) => diff(a[key], b[key], `${path}.${key}`));
  }
  return a === b ? [] : [`${path}: node=${JSON.stringify(a)?.slice(0, 100)} php=${JSON.stringify(b)?.slice(0, 100)}`];
}

async function call(base, path, { token, method = "GET", body } = {}) {
  const headers = { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => null) };
}

// Permission relations are unordered; the PHP audit response also omits sensitive actor fields.
function normalize(path, body, source) {
  if (path === "/admin/roles" && Array.isArray(body)) {
    return body.map((role) => ({
      ...role,
      permissions: [...role.permissions].sort((a, b) => a.permission.key.localeCompare(b.permission.key)),
    }));
  }
  if (path === "/admin/audit" && source === "node" && Array.isArray(body)) {
    return body.map((entry) => ({
      ...entry,
      actor: entry.actor && {
        id: entry.actor.id,
        name: entry.actor.name,
        email: entry.actor.email,
        phone: entry.actor.phone,
        status: entry.actor.status,
      },
    }));
  }
  return body;
}

let failures = 0;
async function compare(label, path, options) {
  const [a, b] = [await call(node, path, options), await call(php, path, options)];
  const problems = a.status !== b.status
    ? [`status node=${a.status} php=${b.status}`]
    : diff(normalize(path, a.body, "node"), normalize(path, b.body, "php"));
  console.log(`${problems.length ? "DIFF" : "same"}  ${label}`);
  for (const problem of problems.slice(0, 10)) console.log(`      ${problem}`);
  if (problems.length) failures += 1;
}

const slug = (await call(node, "/products")).body.items[0].slug;
for (const path of [
  "/home", "/categories", "/products", "/products?sort=popular", "/products?page=2",
  "/products?category=cooking-tools", "/products?min=50000&max=200000", "/search?q=CHOPPER", "/search?q=knife",
  "/search/suggest?q=org", `/products/${slug}`, "/products/does-not-exist",
  "/delivery?pincode=560001", "/delivery?pincode=999999", "/delivery?pincode=12",
]) {
  await compare(`GET ${path}`, path);
}

// Sign in through PHP; both APIs must accept the token (same JWT secret).
await compare("POST /auth/login (bad password)", "/auth/login", { method: "POST", body: { email: "kabir@kracs.test", password: "wrong" } });
await compare("POST /auth/login (invalid body)", "/auth/login", { method: "POST", body: { email: "nope" } });
const login = await call(php, "/auth/login", { method: "POST", body: { email: "kabir@kracs.test", password: "Kracs@12345" } });
if (login.status !== 201) {
  console.log(`FAIL  PHP login returned ${login.status}: ${JSON.stringify(login.body)}`);
  process.exit(1);
}
const token = login.body.accessToken;
for (const path of ["/auth/me", "/cart", "/account", "/orders", "/wishlist", "/notifications"]) {
  await compare(`GET ${path} (signed in)`, path, { token });
}

// The admin desk. Every page of it reads one of these, so a difference here is a broken page.
// Checked before the cart is touched below, so both APIs see the same orders.
const adminLogin = await call(php, "/auth/login", { method: "POST", body: { email: "admin@kracs.test", password: "Kracs@12345" } });
if (adminLogin.status !== 201) {
  console.log(`FAIL  PHP admin login returned ${adminLogin.status}: ${JSON.stringify(adminLogin.body)}`);
  process.exit(1);
}
const adminToken = adminLogin.body.accessToken;
for (const path of [
  "/admin/overview", "/admin/overview?from=2020-01-01&to=2020-01-31",
  "/admin/sellers", "/admin/customers", "/admin/products", "/admin/inventory", "/admin/orders",
  "/admin/categories", "/admin/tickets", "/admin/delivery-rules", "/admin/coupons",
  "/admin/rewards", "/admin/buy-later", "/admin/payments", "/admin/announcements",
  "/admin/reviews", "/admin/referrals", "/admin/referral-codes", "/admin/roles", "/admin/audit",
  "/admin/search?q=kn", "/admin/search?q=a",
]) {
  await compare(`GET ${path} (admin)`, path, { token: adminToken });
}
// The desk is staff-only: a customer token must be refused the same way by both.
await compare("GET /admin/overview (as customer)", "/admin/overview", { token });

// Put something in the cart through PHP, then both must price it identically.
const variantId = (await call(node, `/products/${slug}`)).body.variants[0].id;
const added = await call(php, "/cart/items", { token, method: "POST", body: { variantId, quantity: 1 } });
if (added.status !== 201) {
  console.log(`FAIL  PHP add to cart returned ${added.status}: ${JSON.stringify(added.body)}`);
  process.exit(1);
}
await compare("GET /cart (after add)", "/cart", { token });
const address = { line1: "12 MG Road", city: "Bengaluru", state: "Karnataka", pincode: "560001", phone: "9876543210" };
const quote = (base) => call(base, "/checkout/quote", { token, method: "POST", body: { paymentMethod: "COD", address } });
const [qa, qb] = [await quote(node), await quote(php)];
const quoteDiff = diff(qa.body.cart, qb.body.cart);
console.log(`${quoteDiff.length || qa.status !== qb.status ? "DIFF" : "same"}  POST /checkout/quote (cart totals)`);
for (const problem of quoteDiff.slice(0, 10)) console.log(`      ${problem}`);
if (quoteDiff.length || qa.status !== qb.status) failures += 1;

const placed = await call(php, "/checkout", { token, method: "POST", body: { paymentMethod: "COD", address } });
console.log(`${placed.status === 201 ? "ok  " : "FAIL"}  POST /checkout (COD through PHP) -> ${placed.status}`);
if (placed.status !== 201) failures += 1;
else await compare("GET /orders/:id (placed by PHP)", `/orders/${placed.body.orderId}`, { token });

console.log(failures ? `\n${failures} difference(s) between the PHP and Node APIs.` : "\nPHP API matches the Node API.");
process.exit(failures ? 1 : 0);
