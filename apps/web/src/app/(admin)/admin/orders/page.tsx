"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Order {
  id: string;
  number: string;
  status: string;
  grandTotalPaise: number;
  createdAt: string;
  paymentMethod: string;
  customer: { user: { name: string } };
  payments: { status: string }[];
  sellerOrders: { id: string; status: string; subtotalPaise: number; allowedNext: string[]; seller: { businessName: string }; items: { title: string; quantity: number }[] }[];
}

const buckets: Record<string, string[]> = {
  processing: ["PLACED", "ACCEPTED", "PACKED", "PENDING_PAYMENT"],
  shipped: ["SHIPPED", "OUT_FOR_DELIVERY"],
  delivered: ["DELIVERED"],
  cancelled: ["CANCELLED", "REJECTED_BY_SELLER"],
  returned: ["RETURN_REQUESTED", "RETURN_APPROVED", "RETURNED", "REFUNDED"],
};

function OrdersScreen() {
  const bucket = useSearchParams().get("bucket") || "";
  const [rows, setRows] = useState<Order[] | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "amount">("newest");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [ship, setShip] = useState<{ id: string; courier: string; tracking: string } | null>(null);
  useEffect(() => {
    api<Order[]>("/admin/orders").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Orders could not be loaded."));
  }, []);

  async function move(partId: string, to: string, courier?: string, trackingNumber?: string) {
    setError("");
    try {
      await api(`/admin/orders/${partId}/transition`, { method: "POST", body: JSON.stringify({ to, courier, trackingNumber, reason: `Admin moved the order to ${to}` }) });
      setNotice(`Moved to ${to.replaceAll("_", " ")}.`);
      setShip(null);
      setRows(await api<Order[]>("/admin/orders"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That status change was rejected.");
    }
  }
  const visible = useMemo(() => {
    const filtered = (rows || []).filter((order) => {
      const text = `${order.number} ${order.customer.user.name}`.toLowerCase();
      if (query && !text.includes(query.trim().toLowerCase())) return false;
      if (!bucket) return true;
      const allowed = buckets[bucket] || [];
      return order.sellerOrders.some((part) => allowed.includes(part.status));
    });
    return filtered.sort((left, right) => {
      if (sort === "amount") return right.grandTotalPaise - left.grandTotalPaise;
      const diff = new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
      return sort === "oldest" ? -diff : diff;
    });
  }, [rows, query, bucket, sort]);
  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const slice = visible.slice(safePage * pageSize, safePage * pageSize + pageSize);

  return (
    <div>
      <h1 className="text-2xl font-black">Orders</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Each customer order can contain a part for every seller. Status changes stay on those seller parts through the existing rules.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Search order number or customer" className="h-11 min-w-0 flex-1 rounded-xl border border-[#ece7dc] px-3" />
        <select value={sort} onChange={(event) => { setSort(event.target.value as "newest" | "oldest" | "amount"); setPage(0); }} className="h-11 rounded-xl border border-[#ece7dc] bg-white px-3 text-sm">
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="amount">Highest amount</option>
        </select>
      </div>
      <p className="mt-2 text-xs text-[#8a8172]">The list is the latest 50 recorded orders. Search, sort, and pages apply to that set.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-[#067647]">{notice}</p> : null}
      {!rows && !error ? <p className="mt-6 text-sm">Loading orders…</p> : null}
      <div className="mt-4 space-y-2">
        {slice.map((order) => (
          <article key={order.id} className="rounded-3xl bg-white p-4 shadow-sm">
            <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setOpen(open === order.id ? null : order.id)}>
              <span><span className="font-black">{order.number}</span><span className="mt-1 block text-sm text-[#6b6458]">{order.customer.user.name} · {order.sellerOrders[0]?.items[0]?.title || "Items"}</span></span>
              <span className="text-sm">{inr(order.grandTotalPaise)} · {order.payments[0]?.status || order.paymentMethod} · {order.status.replaceAll("_", " ")}</span>
            </button>
            {open === order.id ? (
              <ul className="mt-3 space-y-2 border-t border-[#f3efe4] pt-3 text-sm">
                {order.sellerOrders.map((part) => (
                  <li key={part.id} className="rounded-2xl bg-[#fafafa] p-3">
                    <p className="font-bold">{part.seller.businessName} · {part.status.replaceAll("_", " ")}</p>
                    <p className="text-[#6b6458]">{part.items.map((item) => `${item.title} × ${item.quantity}`).join(", ")} · {inr(part.subtotalPaise)}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(part.allowedNext || []).map((next) => (
                        <button key={next} type="button" className="rounded-full border border-[#ece7dc] bg-white px-3 py-1 text-xs font-bold" onClick={() => next === "SHIPPED" ? setShip({ id: part.id, courier: "", tracking: "" }) : void move(part.id, next)}>{next.replaceAll("_", " ")}</button>
                      ))}
                    </div>
                    {ship?.id === part.id ? (
                      <form className="mt-2 grid gap-2 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); void move(part.id, "SHIPPED", ship.courier, ship.tracking); }}>
                        <input required value={ship.courier} onChange={(event) => setShip({ ...ship, courier: event.target.value })} placeholder="Courier" className="h-10 rounded-xl border px-3" />
                        <input required value={ship.tracking} onChange={(event) => setShip({ ...ship, tracking: event.target.value })} placeholder="Tracking number" className="h-10 rounded-xl border px-3" />
                        <button className="h-10 rounded-full bg-[#1a1a1a] text-xs font-bold text-white">Mark shipped</button>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}
        {rows && visible.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm">No orders match this view.</p> : null}
      </div>
      {visible.length > pageSize ? (
        <div className="mt-3 flex items-center justify-between text-sm">
          <button type="button" className="rounded-full border border-[#ece7dc] px-3 py-1.5 font-bold disabled:opacity-40" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</button>
          <span>Page {safePage + 1} of {pages}</span>
          <button type="button" className="rounded-full border border-[#ece7dc] px-3 py-1.5 font-bold disabled:opacity-40" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)}>Next</button>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminOrders() {
  return <Suspense><OrdersScreen /></Suspense>;
}
