"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

interface Row { id: string; onHand: number; reserved: number; lowStockThreshold: number; variant: { id: string; sku: string; label: string; product: { title: string } } }
interface Movement { id: string; type: string; onHandDelta: number; reason: string; createdAt: string }

function InventoryScreen() {
  const view = useSearchParams().get("view") || "";
  const [rows, setRows] = useState<Row[] | null>(null);
  const [history, setHistory] = useState<Movement[] | null>(null);
  const [delta, setDelta] = useState("1");
  const [reason, setReason] = useState("Restock");
  function load() { api<Row[]>("/seller/inventory").then(setRows); }
  useEffect(load, []);
  useEffect(() => { if (view === "history") api<Movement[]>("/seller/inventory/movements").then(setHistory); }, [view]);
  const visible = (rows || []).filter((row) => {
    const available = row.onHand - row.reserved;
    if (view === "out") return available <= 0;
    if (view === "low") return available > 0 && available <= row.lowStockThreshold;
    return true;
  });
  if (view === "history") {
    return (
      <div>
        <h1 className="text-2xl font-black">Inventory history</h1>
        {(history || []).map((row) => <p key={row.id} className="mt-2 text-sm">{new Date(row.createdAt).toLocaleString("en-IN")} · {row.type} · {row.onHandDelta} · {row.reason}</p>)}
        {history && history.length === 0 ? <p className="mt-3 text-sm">No stock movements yet.</p> : null}
      </div>
    );
  }
  if (!rows) return <p>Loading stock…</p>;
  return (
    <div className="min-w-0">
      <h1 className="text-2xl font-black">Inventory</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <input value={delta} onChange={(event) => setDelta(event.target.value)} className="h-11 w-24 rounded-xl border border-[#ece7dc] px-3" aria-label="Stock change" />
        <input value={reason} onChange={(event) => setReason(event.target.value)} className="h-11 min-w-0 flex-1 rounded-xl border border-[#ece7dc] px-3" aria-label="Reason" />
      </div>
      <div className="mt-4 space-y-2">
        {visible.map((row) => (
          <div key={row.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-3xl bg-white px-4 py-3 text-sm shadow-sm">
            <span className="min-w-0 break-words">{row.variant.product.title} · {row.variant.label} · {row.variant.sku}</span>
            <span>available {row.onHand - row.reserved}</span>
            <button className="rounded-full bg-[#FFC107] px-3 py-1 text-xs font-bold" type="button" onClick={async () => { await api("/seller/inventory/adjust", { method: "POST", body: JSON.stringify({ variantId: row.variant.id, onHandDelta: Number(delta), reason, type: Number(delta) < 0 ? "ADJUSTMENT" : "RESTOCK" }) }); load(); }}>Apply</button>
          </div>
        ))}
        {visible.length === 0 ? <p className="text-sm text-[#6b6458]">Nothing in this stock view.</p> : null}
      </div>
    </div>
  );
}

export default function InventoryPage() {
  return <Suspense><InventoryScreen /></Suspense>;
}
