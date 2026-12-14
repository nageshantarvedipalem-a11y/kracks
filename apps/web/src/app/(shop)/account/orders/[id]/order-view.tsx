"use client";

import { useRouteParam } from "@/lib/route-param";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { inr, titleCase } from "@/lib/format";

interface Order {
  id: string;
  number: string;
  status: string;
  grandTotalPaise: number;
  paymentMethod: string;
  sellerOrders: Array<{ id: string; status: string; seller: { businessName: string }; items: Array<{ id: string; title: string; quantity: number; unitPricePaise: number }>; shipments: Array<{ courier: string; trackingNumber: string }> }>;
  history: Array<{ id: string; toStatus: string; reason: string; createdAt: string }>;
}

export function OrderView() {
  const id = useRouteParam("id", 2);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  function load() {
    if (!id) return;
    api<Order>(`/orders/${encodeURIComponent(id)}`).then(setOrder).catch((caught) => setError(caught instanceof Error ? caught.message : "Order not found."));
  }
  useEffect(load, [id]);

  if (error) return <p>{error}</p>;
  if (!order) return <p>Loading order…</p>;
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-accent">{titleCase(order.status)}</p>
      <h1 className="text-[30px] font-black text-[#0b1a45] sm:text-[36px]">{order.number}</h1>
      <p className="mt-2">{inr(order.grandTotalPaise)} · {order.paymentMethod}</p>
      {order.sellerOrders.map((part) => (
        <section key={part.id} className="mt-6 rounded-[24px] border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#0b1a45]">{part.seller.businessName}</h2>
            <span className="text-sm">{titleCase(part.status)}</span>
          </div>
          {part.items.map((item) => <p key={item.id} className="mt-2 text-sm">{item.title} × {item.quantity} · {inr(item.unitPricePaise * item.quantity)}</p>)}
          {part.shipments.map((shipment) => <p key={shipment.trackingNumber} className="mt-2 text-sm">{shipment.courier} · {shipment.trackingNumber}</p>)}
          {["PLACED", "ACCEPTED", "PACKED", "PENDING_PAYMENT"].includes(part.status) ? (
            <Button className="mt-3" variant="ghost" onClick={async () => { await api(`/orders/${order.id}/cancel`, { method: "POST", body: JSON.stringify({ sellerOrderId: part.id }) }); load(); }}>Cancel this seller</Button>
          ) : null}
          {part.status === "DELIVERED" ? (
            <Button className="mt-3" variant="ghost" onClick={async () => { await api(`/orders/${order.id}/returns`, { method: "POST", body: JSON.stringify({ sellerOrderId: part.id, reason: "Changed my mind" }) }); load(); }}>Request return</Button>
          ) : null}
        </section>
      ))}
      <ol className="mt-8 space-y-2 text-sm">
        {order.history.map((event) => <li key={event.id}>{titleCase(event.toStatus)} {event.reason ? `· ${event.reason}` : ""}</li>)}
      </ol>
    </div>
  );
}
