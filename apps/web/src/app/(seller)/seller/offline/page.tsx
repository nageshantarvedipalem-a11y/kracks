"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

interface Stock { variant: { id: string; sku: string; product: { title: string } } }

export default function OfflinePage() {
  const [stock, setStock] = useState<Stock[]>([]);
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { api<Stock[]>("/seller/inventory").then((rows) => { setStock(rows); setVariantId(rows[0]?.variant.id || ""); }); }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/seller/offline-sales", { method: "POST", body: JSON.stringify({ variantId, quantity, pricePaise: Math.round(Number(price) * 100), note: "Counter sale" }) });
      setMessage("Offline sale recorded and stock reduced.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not record the sale.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-3">
      <h1 className="font-display text-4xl">Offline sale</h1>
      <select className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={variantId} onChange={(event) => setVariantId(event.target.value)}>
        {stock.map((row) => <option key={row.variant.id} value={row.variant.id}>{row.variant.product.title} · {row.variant.sku}</option>)}
      </select>
      <input type="number" min={1} className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
      <input required placeholder="Price in rupees" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={price} onChange={(event) => setPrice(event.target.value)} />
      <Button type="submit">Record sale</Button>
      {message ? <p className="text-sm">{message}</p> : null}
    </form>
  );
}
