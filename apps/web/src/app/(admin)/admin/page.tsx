"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Box, IndianRupee, Megaphone, ShoppingBag, Store, Tag, Users } from "lucide-react";
import { SalesChart, StatusDonut } from "@/components/admin/charts";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Dashboard {
  orders: number;
  previousOrders: number;
  revenuePaise: number;
  previousRevenuePaise: number;
  customers: number;
  newCustomers: number;
  previousNewCustomers: number;
  activeSellers: number;
  pendingSellers: number;
  products: number;
  activeProducts: number;
  pendingProducts: number;
  series: { date: string; revenuePaise: number; orders: number }[];
  statuses: { key: string; label: string; count: number }[];
  categories: { id: string; name: string; revenuePaise: number }[];
  recent: { id: string; number: string; customer: string; product: string; amountPaise: number; payment: string; status: string; createdAt: string }[];
}

const ranges = ["Today", "Yesterday", "Last 7 days", "Last 30 days", "Last 90 days", "This year"] as const;

function istDay(offset = 0) {
  const now = new Date(Date.now() + offset * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

function rangeDates(label: (typeof ranges)[number]) {
  const end = istDay();
  if (label === "Today") return { from: end, to: end };
  if (label === "Yesterday") return { from: istDay(-1), to: istDay(-1) };
  if (label === "Last 7 days") return { from: istDay(-6), to: end };
  if (label === "Last 30 days") return { from: istDay(-29), to: end };
  if (label === "Last 90 days") return { from: istDay(-89), to: end };
  return { from: `${end.slice(0, 4)}-01-01`, to: end };
}

function delta(current: number, previous: number) {
  if (previous <= 0) return current > 0 ? "No earlier period to compare" : "No change";
  const percent = Math.round(((current - previous) / previous) * 1000) / 10;
  return `${percent > 0 ? "+" : ""}${percent}% vs previous period`;
}

export default function AdminHome() {
  const [label, setLabel] = useState<(typeof ranges)[number]>("Last 30 days");
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const dates = rangeDates(label);
    setError("");
    setData(null);
    api<Dashboard>(`/admin/overview?from=${dates.from}&to=${dates.to}`).then(setData).catch((caught) => setError(caught instanceof Error ? caught.message : "The overview could not be loaded."));
  }, [label]);

  const categoryTotal = data?.categories.reduce((sum, row) => sum + row.revenuePaise, 0) || 1;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Dashboard overview</h1>
          <p className="mt-1 text-sm text-[#6b6458]">Welcome back. Here is what is recorded on KRACS for this period.</p>
        </div>
        <label className="text-sm font-semibold">
          <span className="sr-only">Date range</span>
          <select value={label} onChange={(event) => setLabel(event.target.value as (typeof ranges)[number])} className="h-10 rounded-xl border border-[#ece7dc] bg-white px-3">
            {ranges.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {error ? <p className="mt-4 text-sm font-medium text-[#b42318]" role="alert">{error}</p> : null}
      {!data && !error ? <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="kracs-shimmer h-[148px] rounded-3xl" />)}</div> : null}
      {data ? (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Kpi href="/admin/orders" tint="bg-[#fff7d6]" icon={<ShoppingBag size={18} />} label="Total orders" value={data.orders.toLocaleString("en-IN")} note={delta(data.orders, data.previousOrders)} />
            <Kpi href="/admin/reports" tint="bg-[#eefbf3]" icon={<IndianRupee size={18} />} label="Total revenue" value={inr(data.revenuePaise)} note={delta(data.revenuePaise, data.previousRevenuePaise)} />
            <Kpi href="/admin/customers" tint="bg-[#eef4ff]" icon={<Users size={18} />} label="New customers" value={data.newCustomers.toLocaleString("en-IN")} note={`${data.customers.toLocaleString("en-IN")} registered · ${delta(data.newCustomers, data.previousNewCustomers)}`} />
            <Kpi href="/admin/sellers" tint="bg-[#f6efff]" icon={<Store size={18} />} label="Active sellers" value={data.activeSellers.toLocaleString("en-IN")} note={`${data.pendingSellers} waiting on approval`} />
            <Kpi href="/admin/products" tint="bg-[#fff1f2]" icon={<Box size={18} />} label="Total products" value={data.products.toLocaleString("en-IN")} note={`${data.activeProducts} live · ${data.pendingProducts} pending`} />
          </div>
          <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-12">
            <section className="flex h-full min-w-0 flex-col rounded-3xl bg-white p-4 shadow-sm xl:col-span-7">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="font-black">Sales trend</h2>
                <select value={metric} onChange={(event) => setMetric(event.target.value as "revenue" | "orders")} className="h-9 max-w-full shrink-0 rounded-lg border border-[#ece7dc] bg-white px-2 text-sm">
                  <option value="revenue">Revenue</option>
                  <option value="orders">Orders</option>
                </select>
              </div>
              <SalesChart series={data.series} metric={metric} />
            </section>
            <section className="order-overview flex h-full min-w-0 flex-col rounded-3xl bg-white p-4 shadow-sm xl:col-span-5">
              <h2 className="font-black">Order overview</h2>
              <p className="mb-3 text-xs text-[#8a8172]">Seller parts of orders in this period.</p>
              <StatusDonut rows={data.statuses} total={data.statuses.reduce((sum, row) => sum + row.count, 0)} />
            </section>
          </div>
          <section className="mt-4 rounded-3xl bg-white p-4 shadow-sm">
            <h2 className="font-black">Quick actions</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <Link prefetch={false} href="/admin/products?status=PENDING_REVIEW" className="inline-flex min-w-0 items-center gap-2 rounded-2xl bg-[#FFC107] px-4 py-3 text-sm font-bold hover:brightness-95"><ShoppingBag size={16} className="shrink-0" /> Review products</Link>
              <Link prefetch={false} href="/admin/coupons" className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-[#ece7dc] px-4 py-3 text-sm font-bold hover:bg-[#fafafa]"><Tag size={16} className="shrink-0" /> Create offer</Link>
              <Link prefetch={false} href="/admin/banners" className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-[#ece7dc] px-4 py-3 text-sm font-bold hover:bg-[#fafafa]"><Megaphone size={16} className="shrink-0" /> Banners</Link>
              <Link prefetch={false} href="/admin/sellers?status=PENDING" className="inline-flex min-w-0 items-center gap-2 rounded-2xl border border-[#ece7dc] px-4 py-3 text-sm font-bold hover:bg-[#fafafa]"><Store size={16} className="shrink-0" /> Review seller applications</Link>
            </div>
          </section>
          <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-12">
            <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm xl:col-span-6">
              <div className="flex items-center justify-between gap-3"><h2 className="font-black">Recent orders</h2><Link prefetch={false} href="/admin/orders" className="shrink-0 text-xs font-bold text-[#8a5a00]">View all</Link></div>
              <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-[#8a8172]"><tr><th className="py-2 pr-3">Order</th><th className="pr-3">Customer</th><th className="pr-3">Amount</th><th className="pr-3">Payment</th><th className="pr-3">Status</th><th>Date</th></tr></thead>
                <tbody>
                  {data.recent.map((order) => (
                    <tr key={order.id} className="border-t border-[#f3efe4] hover:bg-[#fffdf6]">
                      <td className="py-2 pr-3 align-top font-semibold">{order.number}<br /><span className="font-normal text-[#8a8172]">{order.product}</span></td>
                      <td className="pr-3 align-top">{order.customer}</td>
                      <td className="pr-3 align-top tabular-nums">{inr(order.amountPaise)}</td>
                      <td className="pr-3 align-top"><span className="inline-block whitespace-nowrap rounded-full bg-[#eefbf3] px-2 py-0.5 text-xs font-bold text-[#067647]">{order.payment}</span></td>
                      <td className="pr-3 align-top"><span className="inline-block whitespace-nowrap rounded-full bg-[#eef4ff] px-2 py-0.5 text-xs font-bold text-[#1d4ed8]">{order.status.replaceAll("_", " ")}</span></td>
                      <td className="align-top text-[#6b6458]">{new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              {data.recent.length === 0 ? <p className="py-6 text-sm text-[#6b6458]">No orders in this period.</p> : null}
            </section>
            <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm xl:col-span-3">
              <div className="flex items-center justify-between gap-3"><h2 className="min-w-0 font-black">Top categories by sales</h2><Link prefetch={false} href="/admin/categories" className="shrink-0 text-xs font-bold text-[#8a5a00]">View all</Link></div>
              <ul className="mt-3 space-y-3">
                {data.categories.map((category) => (
                  <li key={category.id} className="min-w-0">
                    <div className="flex min-w-0 items-baseline justify-between gap-3 text-sm"><Link prefetch={false} href={`/admin/categories?focus=${category.id}`} className="min-w-0 break-words font-semibold">{category.name}</Link><span className="shrink-0 tabular-nums">{inr(category.revenuePaise)}</span></div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#f3efe4]"><div className="kracs-bar h-2 max-w-full rounded-full bg-[#FFC107]" style={{ width: `${Math.round((category.revenuePaise / categoryTotal) * 100)}%` }} /></div>
                  </li>
                ))}
              </ul>
              {data.categories.length === 0 ? <p className="py-6 text-sm text-[#6b6458]">No category sales in this period.</p> : null}
            </section>
            <AnnouncementCard />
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
      <p className="mt-auto break-words pt-2 text-xs leading-5 text-[#3d3a33]">{note}</p>
    </Link>
  );
}

function AnnouncementCard() {
  const [rows, setRows] = useState<{ id: string; title: string; body: string; published: boolean }[] | null>(null);
  useEffect(() => { api<{ id: string; title: string; body: string; published: boolean }[]>("/admin/announcements").then(setRows).catch(() => setRows([])); }, []);
  const visible = (rows || []).filter((row) => row.published).slice(0, 3);
  return (
    <section className="min-w-0 rounded-3xl bg-white p-4 shadow-sm xl:col-span-3">
      <div className="flex items-center justify-between gap-3"><h2 className="font-black">Announcements</h2><Link prefetch={false} href="/admin/announcements" className="shrink-0 text-xs font-bold text-[#8a5a00]">Manage</Link></div>
      <ul className="mt-3 space-y-3">
        {visible.map((row) => <li key={row.id} className="min-w-0"><p className="break-words text-sm font-bold">{row.title}</p><p className="break-words text-xs leading-5 text-[#6b6458]">{row.body}</p></li>)}
      </ul>
      {rows && visible.length === 0 ? <p className="py-6 text-sm text-[#6b6458]">No announcements are published.</p> : null}
    </section>
  );
}
