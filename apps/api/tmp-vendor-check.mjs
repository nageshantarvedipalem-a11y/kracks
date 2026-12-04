const base = "http://127.0.0.1:4000/api/v1";

async function login(email) {
  const response = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "Kracs@12345" }),
  });
  const setCookie = response.headers.getSetCookie?.() || [];
  const cookie = setCookie.map((row) => row.split(";")[0]).join("; ");
  const body = await response.json();
  return { cookie, body, status: response.status };
}

async function get(cookie, path) {
  const response = await fetch(`${base}${path}`, { headers: { cookie } });
  const text = await response.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text.slice(0, 180); }
  return { status: response.status, json };
}

const mira = await login("mira@kracs.test");
const arun = await login("arun@kracs.test");
const kabir = await login("kabir@kracs.test");
const miraOverview = await get(mira.cookie, "/seller/overview?from=2026-10-14&to=2026-11-13");
const arunOverview = await get(arun.cookie, "/seller/overview?from=2026-10-14&to=2026-11-13");
const kabirSeller = await get(kabir.cookie, "/seller/overview");
const miraOrders = await get(mira.cookie, "/seller/orders");
const arunOrders = await get(arun.cookie, "/seller/orders");
const foreign = miraOrders.json?.[0] ? await get(arun.cookie, `/seller/orders/${miraOrders.json[0].id}`) : { status: "no-mira-order" };
const miraProducts = await get(mira.cookie, "/seller/products");
const arunProducts = await get(arun.cookie, "/seller/products");
console.log(JSON.stringify({
  miraLogin: mira.status,
  miraStore: miraOverview.json.businessName,
  miraOrders: miraOverview.json.orders,
  miraSales: miraOverview.json.salesPaise,
  miraProducts: miraOverview.json.products,
  miraRating: miraOverview.json.rating,
  miraOnTime: miraOverview.json.performance,
  arunStore: arunOverview.json.businessName,
  arunOrders: arunOverview.json.orders,
  arunSales: arunOverview.json.salesPaise,
  arunProducts: arunOverview.json.products,
  kabir: kabirSeller.status,
  crossOrder: foreign.status,
  miraProductCount: Array.isArray(miraProducts.json) ? miraProducts.json.length : miraProducts.json,
  arunProductCount: Array.isArray(arunProducts.json) ? arunProducts.json.length : arunProducts.json,
  sameStore: miraOverview.json.businessName === arunOverview.json.businessName,
}, null, 2));
