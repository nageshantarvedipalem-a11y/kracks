"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Box, Check, IndianRupee, RotateCcw, ShoppingBag, Star, Tag, Truck, Wallet } from "lucide-react";
import { SalesChart, StatusDonut } from "@/components/admin/charts";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Dashboard {
  businessName: string;
  vendorName: string;
  status: string;
  orders: number;
  previousOrders: number;
  salesPaise: number;
  previousSalesPaise: number;
  netEarningsPaise: number;
  previousNetEarningsPaise: number;
  pendingEarningsPaise: number;
  availableEarningsPaise: number;
  products: number;
  activeProducts: number;
  pendingProducts: number;
  rating: { average: number | null; count: number };
  series: { date: string; revenuePaise: number; orders: number; earningsPaise: number }[];
  statuses: { key: string; label: string; count: number }[];
  recent: { id: string; number: string; customer: string; product: string; quantity: number; amountPaise: number; payment: string; status: string; createdAt: string }[];
  topProducts: { id: string; title: string; imageUrl: string | null; units: number; revenuePaise: number; pricePaise: number; available: number }[];
  performance: { fulfilmentRate: number | null; returnRate: number | null; onTimeRate: null; onTimeDetail: string };
}

const ranges = ["Today", "Yesterday", "Last 7 days", "Last 30 days", "Last 90 days", "This year", "Custom"] as const;

function istDay(offset = 0) {
  const now = new Date(Date.now() + offset * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

function rangeDates(label: (typeof ranges)[number], customFrom: string, customTo: string) {
  const end = istDay();
  if (label === "Today") return { from: end, to: end };
  if (label === "Yesterday") return { from: istDay(-1), to: istDay(-1) };
  if (label === "Last 7 days") return { from: istDay(-6), to: end };
  if (label === "Last 30 days") return { from: istDay(-29), to: end };
  if (label === "Last 90 days") return { from: istDay(-89), to: end };
  if (label === "This year") return { from: `${end.slice(0, 4)}-01-01`, to: end };
  return { from: customFrom || istDay(-29), to: customTo || end };
}

function delta(current: number, previous: number) {
  if (previous <= 0) return "No earlier period to compare";
  const percent = Math.round(((current - previous) / previous) * 1000) / 10;
  return `${percent > 0 ? "+" : ""}${percent}% vs previous period`;
}

export default function SellerHome() {
  const [label, setLabel] = useState<(typeof ranges)[number]>("Last 30 days");
  const [customFrom, setCustomFrom] = useState(istDay(-29));
  const [customTo, setCustomTo] = useState(istDay());
  const [metric, setMetric] = useState<"revenue" | "orders" | "earnings">("revenue");
  const [bucket, setBucket] = useState<"day" | "week" | "month">("day");
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const dates = rangeDates(label, customFrom, customTo);
    setError("");
    setData(null);
    api<Dashboard>(`/seller/overview?from=${dates.from}&to=${dates.to}`).then(setData).catch((caught) => setError(caught instanceof Error ? caught.message : "The overview could not be loaded."));
  }, [label, customFrom, customTo]);

  const series = useMemo(() => {
    if (!data) return [];
    if (bucket === "day") return data.series;
    const groups = new Map<string, { date: string; revenuePaise: number; orders: number; earningsPaise: number }>();
    for (const point of data.series) {
      const date = new Date(`${point.date}T00:00:00+05:30`);
      const key = bucket === "month" ? point.date.slice(0, 7) : `${date.getFullYear()}-W${Math.ceil((((date.getTime() - new Date(date.getFullYear(), 0, 1).getTime()) / 86400000) + 1) / 7)}`;
      const current = groups.get(key) ?? { date: key, revenuePaise: 0, orders: 0, earningsPaise: 0 };
      current.revenuePaise += point.revenuePaise;
      current.orders += point.orders;
      current.earningsPaise += point.earningsPaise;
      groups.set(key, current);
    }
    return [...groups.values()];
  }, [data, bucket]);

  const topTotal = data?.topProducts.reduce((sum, row) => sum + row.units, 0) || 1;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-black">Welcome back, {data?.vendorName || "there"}!</h1>
          <p className="mt-1 text-sm text-[#6b6458]">Here&apos;s an overview of your store performance on KRACS.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-semibold">
            <span className="sr-only">Date range</span>
            <select value={label} onChange={(event) => setLabel(event.target.value as (typeof ranges)[number])} className="h-10 rounded-xl border border-[#ece7dc] bg-white px-3">
              {ranges.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          {label === "Custom" ? (
            <>
              <input type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} className="h-10 rounded-xl border border-[#ece7dc] bg-white px-3 text-sm" aria-label="From" />
              <input type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} className="h-10 rounded-xl border border-[#ece7dc] bg-white px-3 text-sm" aria-label="To" />
            </>
          ) : null}
        </div>
      </div>
      {error ? <p className="mt-4 text-sm font-medium text-[#b42318]" role="alert">{error}</p> : null}
      {!data && !error ? <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="kracs-shimmer h-[148px] rounded-3xl" />)}</div> : null}
      {data ? (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Kpi href="/seller/orders" tint="bg-[#fff7d6]" icon={<ShoppingBag size={18} />} label="Total orders" value={data.orders.toLocaleString("en-IN")} note={delta(data.orders, data.previousOrders)} />
            <Kpi href="/seller/reports" tint="bg-[#eefbf3]" icon={<IndianRupee size={18} />} label="Total sales" value={inr(data.salesPaise)} note={delta(data.salesPaise, data.previousSalesPaise)} />
            <Kpi href="/seller/finance" tint="bg-[#eef4ff]" icon={<Wallet size={18} />} label="Net earnings" value={inr(data.netEarningsPaise)} note={`${inr(data.availableEarningsPaise)} available · ${inr(data.pendingEarningsPaise)} pending`} />
            <Kpi href="/seller/products" tint="bg-[#f6efff]" icon={<Box size={18} />} label="Total products" value={data.products.toLocaleString("en-IN")} note={`${data.activeProducts} live · ${data.pendingProducts} pending`} />
            <Kpi href="/seller/reviews" tint="bg-[#fff1f2]" icon={<Star size={18} />} label="Store rating" value={data.rating.average === null ? "—" : data.rating.average.toFixed(1)} note={data.rating.count ? `${data.rating.count} review${data.rating.count === 1 ? "" : "s"}` : "No reviews yet"} />
          </div>
          <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-12">
            <section className="order-overview flex h-full min-w-0 flex-col rounded-3xl bg-white p-4 shadow-sm xl:col-span-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-black">Sales trend</h2>
                <div className="flex gap-2">
                  <select value={bucket} onChange={(event) => setBucket(event.target.value as "day" | "week" | "month")} className="h-9 rounded-lg border border-[#ece7dc] bg-white px-2 text-sm" aria-label="Chart period">
                    <option value="day">Daily</option>
                    <option value="week">Weekly</option>
                    <option value="month">Monthly</option>
                  </select>
                  <select value={metric} onChange={(event) => setMetric(event.target.value as "revenue" | "orders" | "earnings")} className="h-9 rounded-lg border border-[#ece7dc] bg-white px-2 text-sm" aria-label="Chart metric">
                    <option value="revenue">Sales</option>
                    <option value="orders">Orders</option>
                    <option value="earnings">Earnings</option>
                  </select>
                </div>
              </div>
              <SalesChart series={series} metric={metric} />
            </section>
            <section className="order-overview flex h-full min-w-0 flex-col rounded-3xl bg-white p-4 shadow-sm xl:col-span-3">
              <h2 className="font-black">Order status</h2>
              <p className="mb-3 text-xs text-[#8a8172]">Only your part of each marketplace order.</p>
              <StatusDonut rows={data.statuses} total={data.statuses.reduce((sum, row) => sum + row.count, 0)} centerLabel="Orders" hrefFor={(key) => `/seller/orders?bucket=${key}`} />
            </section>
            <section className="flex h-full min-w-0 flex-col rounded-3xl bg-white p-4 shadow-sm xl:col-span-3">
              <h2 className="font-black">Quick actions</h2>
              <div className="mt-3 grid gap-2">
                <Link prefetch={false} href="/seller/products/new" className="inline-flex items-center gap-2 rounded-2xl bg-[#FFC107] px-4 py-3 text-sm font-bold hover:brightness-95"><ShoppingBag size={16} /> Add new product</Link>
                <Link prefetch={false} href="/seller/inventory" className="inline-flex items-center gap-2 rounded-2xl border border-[#ece7dc] px-4 py-3 text-sm font-bold hover:bg-[#fafafa]"><Box size={16} /> Manage inventory</Link>
                <Link prefetch={false} href="/seller/offers" className="inline-flex items-center gap-2 rounded-2xl border border-[#ece7dc] px-4 py-3 text-sm font-bold hover:bg-[#fafafa]"><Tag size={16} /> Create offer</Link>
                <Link prefetch={false} href="/seller/finance" className="inline-flex items-center gap-2 rounded-2xl border border-[#ece7dc] px-4 py-3 text-sm font-bold hover:bg-[#fafafa]"><Wallet size={16} /> View earnings</Link>
              </div>
            </section>
          </div>
          <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-12">
            <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm xl:col-span-6">
              <div className="flex items-center justify-between gap-3"><h2 className="font-black">Recent orders</h2><Link prefetch={false} href="/seller/orders" className="shrink-0 text-xs font-bold text-[#8a5a00]">View all</Link></div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[36rem] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-[#8a8172]"><tr><th className="py-2 pr-3">Order</th><th className="pr-3">Customer</th><th className="pr-3">Amount</th><th className="pr-3">Status</th><th>Date</th></tr></thead>
                  <tbody>
                    {data.recent.map((order) => (
                      <tr key={order.id} className="border-t border-[#f3efe4]">
                        <td className="py-2 pr-3 align-top font-semibold">{order.number}<br /><span className="font-normal text-[#8a8172]">{order.product}</span></td>
                        <td className="pr-3 align-top">{order.customer}</td>
                        <td className="pr-3 align-top tabular-nums">{inr(order.amountPaise)}</td>
                        <td className="pr-3 align-top"><span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${statusTone(order.status)}`}>{order.status.replaceAll("_", " ")}</span></td>
                        <td className="align-top text-[#6b6458]">{new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.recent.length === 0 ? <p className="py-6 text-sm text-[#6b6458]">No orders in this period.</p> : null}
            </section>
            <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm xl:col-span-3">
              <div className="flex items-center justify-between gap-3"><h2 className="font-black">Top selling products</h2><Link prefetch={false} href="/seller/products" className="shrink-0 text-xs font-bold text-[#8a5a00]">View all</Link></div>
              <ul className="mt-3 space-y-3">
                {data.topProducts.map((product) => (
                  <li key={product.id} className="min-w-0">
                    <div className="flex min-w-0 items-center gap-3">
                      {product.imageUrl ? <img src={product.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#fff7d6] text-xs font-bold">KR</span>}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{product.title}</p>
                        <p className="text-xs text-[#6b6458]">{product.units} sold · {inr(product.pricePaise)} · {product.available} in stock</p>
                        <div className="mt-1 h-1.5 rounded-full bg-[#f3efe4]"><div className="h-1.5 max-w-full rounded-full bg-[#FFC107]" style={{ width: `${Math.round((product.units / topTotal) * 100)}%` }} /></div>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{inr(product.revenuePaise)}</span>
                    </div>
                  </li>
                ))}
              </ul>
              {data.topProducts.length === 0 ? <p className="py-6 text-sm text-[#6b6458]">No product sales in this period.</p> : null}
            </section>
            <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm xl:col-span-3">
              <h2 className="font-black">Store performance</h2>
              <ul className="mt-3 space-y-4 text-sm">
                <Performance icon={<Check size={14} />} label="Order fulfilment" value={data.performance.fulfilmentRate} empty="Not enough orders" />
                <li>
                  <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><span className="grid h-6 w-6 place-items-center rounded-full bg-[#eef4ff] text-[#1d4ed8]"><Truck size={14} /></span>On-time delivery</span><span className="text-[#8a8172]">Not recorded</span></div>
                  <p className="mt-1 text-xs leading-5 text-[#6b6458]">{data.performance.onTimeDetail}</p>
                </li>
                <Performance icon={<RotateCcw size={14} />} label="Return rate" value={data.performance.returnRate} empty="Not enough orders" />
                <li>
                  <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><span className="grid h-6 w-6 place-items-center rounded-full bg-[#fff7d6]"><Star size={14} /></span>Customer rating</span><span className="font-semibold">{data.rating.average === null ? "No reviews yet" : data.rating.average.toFixed(1)}</span></div>
                </li>
              </ul>
              {data.status !== "APPROVED" ? <p className="mt-4 text-xs leading-5 text-[#8a5a00]">This store is {data.status.replaceAll("_", " ").toLowerCase()}. New products and offers stay closed until KRACS approves the account.</p> : null}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}

function Kpi({ href, tint, icon, label, value, note }: { href: string; tint: string; icon: React.ReactNode; label: string; value: string; note: string }) {
  return (
    <Link prefetch={false} href={href} className={`flex h-full min-h-[148px] min-w-0 flex-col rounded-3xl p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${tint}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white">{icon}</span>
      <p className="mt-3 text-xs font-semibold text-[#6b6458]">{label}</p>
      <p className="break-words text-2xl font-black tabular-nums tracking-tight">{value}</p>
      <p className={`mt-auto break-words pt-2 text-xs font-semibold leading-5 ${note.startsWith("+") ? "text-[#067647]" : note.startsWith("-") ? "text-[#b42318]" : "text-[#3d3a33]"}`}>{note}</p>
    </Link>
  );
}

function statusTone(status: string) {
  if (status === "DELIVERED") return "bg-[#eefbf3] text-[#067647]";
  if (status.includes("RETURN") || status === "REFUNDED" || status === "CANCELLED" || status === "REJECTED_BY_SELLER") return "bg-[#fff1f2] text-[#b42318]";
  if (status === "SHIPPED" || status === "OUT_FOR_DELIVERY") return "bg-[#eef4ff] text-[#1d4ed8]";
  return "bg-[#fff7d6] text-[#8a5a00]";
}

function Performance({ icon, label, value, empty }: { icon: React.ReactNode; label: string; value: number | null; empty: string }) {
  return (
    <li>
      <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><span className="grid h-6 w-6 place-items-center rounded-full bg-[#eefbf3] text-[#067647]">{icon}</span>{label}</span><span className="font-semibold tabular-nums">{value === null ? empty : `${value}%`}</span></div>
      <div className="mt-1 h-1.5 rounded-full bg-[#f3efe4]"><div className="h-1.5 max-w-full rounded-full bg-[#FFC107]" style={{ width: `${value ?? 0}%` }} /></div>
    </li>
  );
}
