"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { inr, titleCase } from "@/lib/format";

interface Row {
  id: string;
  status: string;
  subtotalPaise: number;
  items: { title: string; quantity: number }[];
  order: { number: string; addressSnapshot: { line1?: string; city?: string; pincode?: string }; customer?: { user?: { name?: string } }; payments?: { status: string }[] };
}

const buckets: Record<string, string[]> = {
  new: ["PLACED"],
  processing: ["PLACED", "ACCEPTED", "PACKED", "PENDING_PAYMENT"],
  packed: ["PACKED"],
  shipped: ["SHIPPED", "OUT_FOR_DELIVERY"],
  delivered: ["DELIVERED"],
  cancelled: ["CANCELLED", "REJECTED_BY_SELLER"],
  returned: ["RETURN_REQUESTED", "RETURN_APPROVED", "RETURNED", "REFUNDED"],
};

const next: Record<string, string> = {
  PLACED: "ACCEPTED",
  ACCEPTED: "PACKED",
  PACKED: "SHIPPED",
  SHIPPED: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};

function OrdersScreen() {
  const params = useSearchParams();
  const bucket = params.get("bucket") || "";
  const q = (params.get("q") || "").toLowerCase();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const [error, setError] = useState("");

  function load() { api<Row[]>("/seller/orders").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Orders could not be loaded.")); }
  useEffect(load, []);

  const visible = useMemo(() => (rows || []).filter((row) => {
    const allowed = buckets[bucket];
    if (allowed && !allowed.includes(row.status)) return false;
    const text = `${row.order.number} ${row.order.customer?.user?.name || ""} ${row.items.map((item) => item.title).join(" ")}`.toLowerCase();
    return !q || text.includes(q);
  }), [rows, bucket, q]);

  async function move(row: Row, to: string) {
    setError("");
    try {
      await api(`/seller/orders/${row.id}/transition`, { method: "POST", body: JSON.stringify({ to, reason: `Vendor moved the order to ${to}`, courier: to === "SHIPPED" ? courier : undefined, trackingNumber: to === "SHIPPED" ? tracking : undefined }) });
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That status change was rejected.");
    }
  }

  if (!rows && !error) return <p>Loading orders…</p>;
  return (
    <div className="min-w-0">
      <h1 className="text-2xl font-black">Orders</h1>
      <p className="mt-1 text-sm text-[#6b6458]">These are your items inside marketplace orders. Another vendor’s products are not included.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]" role="alert">{error}</p> : null}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <input className="h-11 rounded-xl border border-[#ece7dc] px-3 text-sm" placeholder="Courier, required before shipping" value={courier} onChange={(event) => setCourier(event.target.value)} />
        <input className="h-11 rounded-xl border border-[#ece7dc] px-3 text-sm" placeholder="Tracking number" value={tracking} onChange={(event) => setTracking(event.target.value)} />
      </div>
      <div className="mt-4 space-y-3">
        {visible.map((row) => (
          <article key={row.id} className="rounded-3xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-black">{row.order.number}</h2>
                <p className="text-sm text-[#6b6458]">{row.order.customer?.user?.name || "Customer"} · {row.items.map((item) => `${item.title} × ${item.quantity}`).join(", ")}</p>
                <p className="text-sm text-[#8a8172]">{[row.order.addressSnapshot?.line1, row.order.addressSnapshot?.city, row.order.addressSnapshot?.pincode].filter(Boolean).join(", ")}</p>
              </div>
              <p className="text-sm font-semibold">{titleCase(row.status)} · {inr(row.subtotalPaise)}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {next[row.status] ? <Button onClick={() => move(row, next[row.status])}>Mark {titleCase(next[row.status])}</Button> : null}
              {row.status === "PLACED" ? <Button variant="ghost" onClick={() => move(row, "REJECTED_BY_SELLER")}>Reject</Button> : null}
              {row.status === "RETURN_REQUESTED" ? <Button variant="ghost" onClick={() => move(row, "RETURN_APPROVED")}>Approve return</Button> : null}
            </div>
          </article>
        ))}
        {rows && visible.length === 0 ? <p className="text-sm text-[#6b6458]">No orders in this view.</p> : null}
      </div>
    </div>
  );
}

export default function SellerOrders() {
  return <Suspense><OrdersScreen /></Suspense>;
}
